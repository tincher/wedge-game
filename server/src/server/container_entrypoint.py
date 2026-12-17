"""Container launcher for the plain-env mode.

By default the container is configured through plain environment variables
(self-hosters without varlock). The application itself reads its typed
configuration through the generated :mod:`server.env` module, which expects the
``__VARLOCK_ENV`` blob injected by ``varlock run``. Without the optional varlock
override this module plays the adapter: it validates the plain variables by the
same rules as ``.env.schema`` and provides the blob before uvicorn starts.

In varlock mode (``docker-compose.varlock.yml``) the launcher detects the
already set blob, validates nothing twice and starts uvicorn with the values
resolved by varlock. The application code stays identical in both modes.
"""

from __future__ import annotations

import json
import os
import sys
from collections.abc import Mapping
from typing import Any

# Defaults only apply inside the container. The dev workflow still starts
# uvicorn explicitly through command-line flags (see README/AGENTS.md).
DEFAULT_HOST = "0.0.0.0"
DEFAULT_PORT = 8000
DEFAULT_DB_PATH = "/data/wedge.db"
DEFAULT_ENV = "production"
DEFAULT_AUTH_MODE = "single"
DEFAULT_VERIFY_RATE_LIMIT = 10
DEFAULT_TOKEN_TTL_DAYS = 30
DEFAULT_SMTP_PORT = 587

VALID_ENVS = ("development", "production")
VALID_AUTH_MODES = ("single", "multi")
LOOPBACK_HOSTS = ("localhost", "::1", "[::1]")

_PORT_ERROR = "WEDGE_PORT must be an integer between 1 and 65535"


class ConfigError(RuntimeError):
    """A plain-env value violates the rules from ``.env.schema``."""


def plain_env(environ: Mapping[str, str]) -> dict[str, Any]:
    """Validate the plain container environment and coerce it like the schema.

    Returns the ``__VARLOCK_ENV`` blob shape the generated module parses:
    ``{"config": {KEY: {"value": <typed value>}}}``. Unset optional keys are
    omitted, matching the module's ``NotRequired`` contract.
    """

    values: dict[str, Any] = {
        "WEDGE_DB_PATH": _container_db_path(environ.get("WEDGE_DB_PATH")),
        "WEDGE_HOST": _container_host(environ.get("WEDGE_HOST")),
        "WEDGE_PORT": _port(environ.get("WEDGE_PORT")),
        "WEDGE_ENV": _runtime_env(environ.get("WEDGE_ENV")),
        "WEDGE_AUTH_MODE": _auth_mode(environ.get("WEDGE_AUTH_MODE")),
        "WEDGE_AUTH_VERIFY_RATE_LIMIT": _int_in_range(
            "WEDGE_AUTH_VERIFY_RATE_LIMIT",
            environ.get("WEDGE_AUTH_VERIFY_RATE_LIMIT"),
            DEFAULT_VERIFY_RATE_LIMIT,
            minimum=1,
        ),
        "WEDGE_AUTH_TOKEN_TTL": _int_in_range(
            "WEDGE_AUTH_TOKEN_TTL",
            environ.get("WEDGE_AUTH_TOKEN_TTL"),
            DEFAULT_TOKEN_TTL_DAYS,
            minimum=1,
        ),
        "WEDGE_AUTH_ALLOW_REGISTRATION": _boolean(
            "WEDGE_AUTH_ALLOW_REGISTRATION",
            environ.get("WEDGE_AUTH_ALLOW_REGISTRATION"),
            default=True,
        ),
    }

    for key in (
        "WEDGE_SYNC_SECRET",
        # Sensitive auth values: passed through only when set.
        "WEDGE_AUTH_RP_ID",
        "WEDGE_AUTH_ORIGIN",
        "WEDGE_AUTH_MAGIC_LINK_URL",
        "WEDGE_AUTH_LEGACY_USER_EMAIL",
        "WEDGE_SMTP_HOST",
        "WEDGE_SMTP_USERNAME",
        "WEDGE_SMTP_PASSWORD",
        "WEDGE_SMTP_FROM",
        # Privacy notice identity: published at /api/legal-config; the
        # server startup guard checks completeness before uvicorn starts.
        "WEDGE_LEGAL_NAME",
        "WEDGE_LEGAL_STREET",
        "WEDGE_LEGAL_POSTAL_CODE",
        "WEDGE_LEGAL_CITY",
        "WEDGE_LEGAL_COUNTRY",
        "WEDGE_LEGAL_EMAIL",
        "WEDGE_LEGAL_UPDATED",
    ):
        value = environ.get(key)
        if value:
            values[key] = value

    smtp_port = _int_in_range(
        "WEDGE_SMTP_PORT", environ.get("WEDGE_SMTP_PORT"), DEFAULT_SMTP_PORT,
        minimum=1, maximum=65535,
    )
    if "WEDGE_SMTP_HOST" in values:
        values["WEDGE_SMTP_PORT"] = smtp_port

    return {"config": {key: {"value": value} for key, value in values.items()}}


def build_command(environ: Mapping[str, str]) -> list[str]:
    """Build the uvicorn command line from the host and port variables."""

    host = _container_host(environ.get("WEDGE_HOST"))
    port = _port(environ.get("WEDGE_PORT"))
    return [
        "uvicorn",
        "server.api:create_app",
        "--factory",
        "--host",
        host,
        "--port",
        str(port),
    ]


def main(environ: Mapping[str, str] | None = None) -> None:
    """Prepare the environment and replace this process with uvicorn."""

    env = os.environ if environ is None else environ

    # In varlock mode varlock already injected the blob and validated the
    # values; in plain mode we build it from the environment variables.
    if "__VARLOCK_ENV" not in env:
        try:
            blob = plain_env(env)
            command = build_command(env)
        except ConfigError as error:
            print(f"Wedge Game container configuration error: {error}", file=sys.stderr)
            raise SystemExit(2) from None
        os.environ["__VARLOCK_ENV"] = json.dumps(blob, separators=(",", ":"))
    else:
        command = build_command(env)

    os.execvp(command[0], command)


def _string(name: str, raw: str | None, default: str) -> str:
    """Return ``raw`` or the default, rejecting an empty result."""

    value = default if raw is None or raw == "" else raw
    if not value:
        raise ConfigError(f"{name} must not be empty")
    return value


def _container_host(raw: str | None) -> str:
    """Return the bind host, refusing loopback binds inside the container.

    The container is reached from the compose network (Caddy proxies
    ``/api/*`` to ``server:8000``). A loopback bind is therefore never
    correct here, yet it once happened: host-oriented ``WEDGE_HOST`` values
    leaked through compose interpolation, uvicorn listened on ``127.0.0.1``
    and Caddy answered 502 while the in-container healthcheck stayed green.
    Failing loudly beats that silent failure mode.
    """

    value = _string("WEDGE_HOST", raw, DEFAULT_HOST)
    if value.startswith("127.") or value in LOOPBACK_HOSTS:
        raise ConfigError(
            "WEDGE_HOST must not be a loopback address inside the container "
            f"(got {value!r}): Caddy reaches the API over the compose network "
            f"(server:8000), so a loopback bind makes it answer 502. The "
            f"container value is {DEFAULT_HOST!r}; a host-workflow default "
            "(e.g. 127.0.0.1 from .env.schema) must not be interpolated into "
            "the container."
        )
    return value


def _container_db_path(raw: str | None) -> str:
    """Return the database path, refusing relative paths inside the container.

    A relative path resolves against the image workdir (``/app``) and puts the
    SQLite file into the container layer, so a ``--force-recreate`` or a new
    image loses the data. The volume mount lives at ``/data``.
    """

    value = _string("WEDGE_DB_PATH", raw, DEFAULT_DB_PATH)
    if not value.startswith("/"):
        raise ConfigError(
            f"WEDGE_DB_PATH must be an absolute path inside the container "
            f"(got {value!r}): a relative path resolves against /app and lands "
            f"in the container layer instead of the volume. The container "
            f"value is {DEFAULT_DB_PATH!r} (the /data volume)."
        )
    return value


def _port(raw: str | None) -> int:
    """Parse ``WEDGE_PORT``; empty means the container default."""

    if raw is None or raw == "":
        return DEFAULT_PORT
    try:
        value = int(raw)
    except ValueError:
        raise ConfigError(f"{_PORT_ERROR} (got {raw!r})") from None
    if not 1 <= value <= 65535:
        raise ConfigError(f"{_PORT_ERROR} (got {raw!r})")
    return value


def _runtime_env(raw: str | None) -> str:
    """Parse ``WEDGE_ENV`` and accept only the schema's literals."""

    value = DEFAULT_ENV if raw is None or raw == "" else raw
    if value not in VALID_ENVS:
        allowed = " | ".join(VALID_ENVS)
        raise ConfigError(f"WEDGE_ENV must be one of {allowed} (got {raw!r})")
    return value


def _auth_mode(raw: str | None) -> str:
    """Parse ``WEDGE_AUTH_MODE``; empty means the schema default ``single``."""

    value = DEFAULT_AUTH_MODE if raw is None or raw == "" else raw
    if value not in VALID_AUTH_MODES:
        allowed = " | ".join(VALID_AUTH_MODES)
        raise ConfigError(f"WEDGE_AUTH_MODE must be one of {allowed} (got {raw!r})")
    return value


def _int_in_range(
    name: str,
    raw: str | None,
    default: int,
    *,
    minimum: int,
    maximum: int | None = None,
) -> int:
    """Parse an integer option; empty means the schema default."""

    if raw is None or raw == "":
        return default
    try:
        value = int(raw)
    except ValueError:
        raise ConfigError(f"{name} must be an integer (got {raw!r})") from None
    if value < minimum or (maximum is not None and value > maximum):
        bounds = f"between {minimum} and {maximum}" if maximum else f"at least {minimum}"
        raise ConfigError(f"{name} must be {bounds} (got {raw!r})")
    return value


def _boolean(name: str, raw: str | None, *, default: bool) -> bool:
    """Parse a boolean option; empty means the schema default."""

    if raw is None or raw == "":
        return default
    candidate = raw.strip().lower()
    if candidate in {"1", "true", "yes", "on"}:
        return True
    if candidate in {"0", "false", "no", "off"}:
        return False
    raise ConfigError(f"{name} must be true or false (got {raw!r})")


if __name__ == "__main__":
    main()
