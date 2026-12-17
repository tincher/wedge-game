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
    assert config["WEDGE_AUTH_MODE"]["value"] == "single"
    assert config["WEDGE_AUTH_VERIFY_RATE_LIMIT"]["value"] == 10
    assert config["WEDGE_AUTH_TOKEN_TTL"]["value"] == 30
    assert config["WEDGE_AUTH_ALLOW_REGISTRATION"]["value"] is True
    assert "WEDGE_SYNC_SECRET" not in config
    assert "WEDGE_AUTH_RP_ID" not in config
    assert "WEDGE_SMTP_HOST" not in config
    assert "WEDGE_LEGAL_NAME" not in config


def test_plain_env_passes_legal_identity_through() -> None:
    config = plain_env(
        {
            "WEDGE_LEGAL_NAME": "Erika Mustermann",
            "WEDGE_LEGAL_STREET": "Musterweg 3",
            "WEDGE_LEGAL_POSTAL_CODE": "12345",
            "WEDGE_LEGAL_CITY": "Musterstadt",
            "WEDGE_LEGAL_COUNTRY": "DE",
            "WEDGE_LEGAL_EMAIL": "privacy@example.test",
            "WEDGE_LEGAL_UPDATED": "2026-12",
        }
    )["config"]

    assert config["WEDGE_LEGAL_NAME"]["value"] == "Erika Mustermann"
    assert config["WEDGE_LEGAL_COUNTRY"]["value"] == "DE"
    assert config["WEDGE_LEGAL_UPDATED"]["value"] == "2026-12"


def test_plain_env_passes_multi_mode_configuration_through() -> None:
    config = plain_env(
        {
            "WEDGE_AUTH_MODE": "multi",
            "WEDGE_AUTH_RP_ID": "tincher.de",
            "WEDGE_AUTH_ORIGIN": "https://tincher.de",
            "WEDGE_AUTH_MAGIC_LINK_URL": "https://tincher.de",
            "WEDGE_AUTH_VERIFY_RATE_LIMIT": "5",
            "WEDGE_AUTH_TOKEN_TTL": "7",
            "WEDGE_AUTH_ALLOW_REGISTRATION": "false",
            "WEDGE_AUTH_LEGACY_USER_EMAIL": "owner@example.com",
            "WEDGE_SMTP_HOST": "smtp.example.com",
            "WEDGE_SMTP_PORT": "465",
            "WEDGE_SMTP_USERNAME": "wedge",
            "WEDGE_SMTP_PASSWORD": "secret",
            "WEDGE_SMTP_FROM": "wedge@example.com",
        }
    )["config"]

    assert config["WEDGE_AUTH_MODE"]["value"] == "multi"
    assert config["WEDGE_AUTH_RP_ID"]["value"] == "tincher.de"
    assert config["WEDGE_AUTH_ORIGIN"]["value"] == "https://tincher.de"
    assert config["WEDGE_AUTH_MAGIC_LINK_URL"]["value"] == "https://tincher.de"
    assert config["WEDGE_AUTH_VERIFY_RATE_LIMIT"]["value"] == 5
    assert config["WEDGE_AUTH_TOKEN_TTL"]["value"] == 7
    assert config["WEDGE_AUTH_ALLOW_REGISTRATION"]["value"] is False
    assert config["WEDGE_AUTH_LEGACY_USER_EMAIL"]["value"] == "owner@example.com"
    assert config["WEDGE_SMTP_HOST"]["value"] == "smtp.example.com"
    assert config["WEDGE_SMTP_PORT"]["value"] == 465
    assert config["WEDGE_SMTP_FROM"]["value"] == "wedge@example.com"

    # The blob is readable by the generated env module (typed values).
    values = {key: entry["value"] for key, entry in config.items()}
    assert values["WEDGE_AUTH_ALLOW_REGISTRATION"] is False
    assert values["WEDGE_AUTH_VERIFY_RATE_LIMIT"] == 5


def test_plain_env_rejects_an_unknown_auth_mode() -> None:
    with pytest.raises(ConfigError, match="WEDGE_AUTH_MODE must be one of"):
        plain_env({"WEDGE_AUTH_MODE": "team"})


@pytest.mark.parametrize(
    "name, value",
    [
        ("WEDGE_AUTH_VERIFY_RATE_LIMIT", "0"),
        ("WEDGE_AUTH_TOKEN_TTL", "-1"),
        ("WEDGE_SMTP_PORT", "70000"),
    ],
)
def test_plain_env_rejects_out_of_range_numbers(name: str, value: str) -> None:
    with pytest.raises(ConfigError, match=name):
        plain_env({name: value})


def test_plain_env_rejects_a_non_boolean_registration_toggle() -> None:
    with pytest.raises(ConfigError, match="WEDGE_AUTH_ALLOW_REGISTRATION"):
        plain_env({"WEDGE_AUTH_ALLOW_REGISTRATION": "maybe"})


def test_plain_env_coerces_values_and_includes_secret() -> None:
    config = plain_env(
        {
            "WEDGE_HOST": "0.0.0.0",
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


def test_build_command_defaults_to_the_reachable_container_host() -> None:
    command = build_command({})

    assert command[command.index("--host") + 1] == "0.0.0.0"
    assert command[command.index("--port") + 1] == "8000"


@pytest.mark.parametrize(
    "host", ["127.0.0.1", "127.1.2.3", "localhost", "::1", "[::1]"]
)
def test_build_command_rejects_a_loopback_bind_in_the_container(host: str) -> None:
    """Regression guard: host-oriented defaults must never reach the bind.

    The production incident bound 127.0.0.1 because compose interpolated the
    host's ``WEDGE_HOST``; Caddy then got ``connection refused`` while the
    in-container healthcheck stayed green.
    """

    with pytest.raises(ConfigError, match="must not be a loopback address"):
        build_command({"WEDGE_HOST": host})


def test_plain_env_rejects_a_loopback_host() -> None:
    with pytest.raises(ConfigError, match="must not be a loopback address"):
        plain_env({"WEDGE_HOST": "127.0.0.1"})


def test_plain_env_rejects_a_relative_db_path() -> None:
    """Regression guard: a relative path writes the DB into the image layer."""

    with pytest.raises(ConfigError, match="must be an absolute path"):
        plain_env({"WEDGE_DB_PATH": "server/data/wedge.db"})
