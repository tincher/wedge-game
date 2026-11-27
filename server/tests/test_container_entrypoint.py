import json

import pytest

from server.container_entrypoint import (
    ConfigError,
    build_command,
    plain_env,
)


def test_plain_env_uses_container_defaults() -> None:
    config = plain_env({})["config"]

    assert config["WEDGE_HOST"]["value"] == "0.0.0.0"
    assert config["WEDGE_PORT"]["value"] == 8000
    assert config["WEDGE_DB_PATH"]["value"] == "/data/wedge.db"
    assert config["WEDGE_ENV"]["value"] == "production"
    assert "WEDGE_SYNC_SECRET" not in config


def test_plain_env_coerces_values_and_includes_secret() -> None:
    config = plain_env(
        {
            "WEDGE_HOST": "127.0.0.1",
            "WEDGE_PORT": "9000",
            "WEDGE_DB_PATH": "/data/other.db",
            "WEDGE_ENV": "development",
            "WEDGE_SYNC_SECRET": "secret",
        }
    )["config"]

    assert config["WEDGE_PORT"]["value"] == 9000
    assert isinstance(config["WEDGE_PORT"]["value"], int)
    assert config["WEDGE_DB_PATH"]["value"] == "/data/other.db"
    assert config["WEDGE_ENV"]["value"] == "development"
    assert config["WEDGE_SYNC_SECRET"] == {"value": "secret"}


def test_plain_env_omits_empty_secret() -> None:
    assert "WEDGE_SYNC_SECRET" not in plain_env({"WEDGE_SYNC_SECRET": ""})["config"]


@pytest.mark.parametrize("port", ["kein-port", "0", "65536", "8000.5"])
def test_plain_env_rejects_invalid_port_with_named_error(port: str) -> None:
    with pytest.raises(ConfigError, match="WEDGE_PORT must be an integer"):
        plain_env({"WEDGE_PORT": port})


def test_plain_env_rejects_invalid_runtime_env() -> None:
    with pytest.raises(ConfigError, match="WEDGE_ENV must be one of"):
        plain_env({"WEDGE_ENV": "staging"})


def test_plain_env_blob_is_readable_by_generated_env_module(monkeypatch) -> None:
    blob = plain_env({"WEDGE_PORT": "8123", "WEDGE_DB_PATH": "/data/blob.db"})
    monkeypatch.setenv("__VARLOCK_ENV", json.dumps(blob))

    from server.env import load_env

    values = load_env()

    assert values["WEDGE_PORT"] == 8123
    assert values["WEDGE_DB_PATH"] == "/data/blob.db"


def test_build_command_uses_plain_host_and_port() -> None:
    command = build_command({"WEDGE_HOST": "0.0.0.0", "WEDGE_PORT": "8000"})

    assert command == [
        "uvicorn",
        "server.api:create_app",
        "--factory",
        "--host",
        "0.0.0.0",
        "--port",
        "8000",
    ]
