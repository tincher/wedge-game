"""Container-Launcher für den Plain-Env-Betrieb.

Der Container ist per Default über plain Umgebungsvariablen konfiguriert
(Self-Hoster ohne varlock). Die Anwendung selbst liest ihre typisierte
Konfiguration über das generierte :mod:`server.env`-Modul, das den von
``varlock run`` injizierten ``__VARLOCK_ENV``-Blob erwartet. Ohne den
optionalen varlock-Override spielt dieses Modul den Adapter: Es validiert die
plain Variablen nach denselben Regeln wie ``.env.schema`` und stellt den Blob
bereit, bevor uvicorn startet.

Im varlock-Modus (``docker-compose.varlock.yml``) erkennt der Launcher den
bereits gesetzten Blob, validiert nichts doppelt und startet uvicorn nur mit
den von varlock aufgelösten Werten. Der App-Code bleibt in beiden Modi
identisch.
"""

from __future__ import annotations

import json
import os
import sys
from collections.abc import Mapping
from typing import Any

# Defaults gelten nur im Container. Der Dev-Workflow startet uvicorn weiterhin
# explizit über Kommandozeilen-Flags (siehe README/AGENTS.md).
DEFAULT_HOST = "0.0.0.0"
DEFAULT_PORT = 8000
DEFAULT_DB_PATH = "/data/wedge.db"
DEFAULT_ENV = "production"

VALID_ENVS = ("development", "production")


class ConfigError(RuntimeError):
    """Ein plain-env-Wert verletzt die Regeln aus ``.env.schema``."""


def _string(name: str, raw: str | None, default: str) -> str:
    value = default if raw is None or raw == "" else raw
    if not value:
        raise ConfigError(f"{name} must not be empty")
    return value


def _port(raw: str | None) -> int:
    if raw is None or raw == "":
        return DEFAULT_PORT
    try:
        value = int(raw)
    except ValueError:
        raise ConfigError(
            f"WEDGE_PORT must be an integer between 1 and 65535 (got {raw!r})"
        ) from None
    if not 1 <= value <= 65535:
        raise ConfigError(
            f"WEDGE_PORT must be an integer between 1 and 65535 (got {raw!r})"
        )
    return value


def _runtime_env(raw: str | None) -> str:
    value = DEFAULT_ENV if raw is None or raw == "" else raw
    if value not in VALID_ENVS:
        allowed = " | ".join(VALID_ENVS)
        raise ConfigError(f"WEDGE_ENV must be one of {allowed} (got {raw!r})")
    return value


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
    env = os.environ if environ is None else environ

    # Im varlock-Modus hat varlock den Blob bereits injiziert und die Werte
    # validiert; im Plain-Modus bauen wir ihn aus den Umgebungsvariablen.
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


if __name__ == "__main__":
    main()
