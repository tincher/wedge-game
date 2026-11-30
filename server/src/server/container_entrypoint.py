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

VALID_ENVS = ("development", "production")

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
        "WEDGE_DB_PATH": _string(
            "WEDGE_DB_PATH", environ.get("WEDGE_DB_PATH"), DEFAULT_DB_PATH
        ),
        "WEDGE_HOST": _string("WEDGE_HOST", environ.get("WEDGE_HOST"), DEFAULT_HOST),
        "WEDGE_PORT": _port(environ.get("WEDGE_PORT")),
        "WEDGE_ENV": _runtime_env(environ.get("WEDGE_ENV")),
    }

    secret = environ.get("WEDGE_SYNC_SECRET")
    if secret:
        values["WEDGE_SYNC_SECRET"] = secret

    return {"config": {key: {"value": value} for key, value in values.items()}}


def build_command(environ: Mapping[str, str]) -> list[str]:
    """Build the uvicorn command line from the host and port variables."""

    host = _string("WEDGE_HOST", environ.get("WEDGE_HOST"), DEFAULT_HOST)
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


if __name__ == "__main__":
    main()
