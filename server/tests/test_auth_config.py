"""Auth configuration: defaults, mode fallback and multi-mode startup validation."""

from __future__ import annotations

import pytest

from server.api import create_app
from server.auth.config import (
    AuthConfigError,
    load_auth_settings,
    validate_auth_settings,
)
from server.messages import msg

from auth_support import MULTI_ENV, multi_env


def test_defaults_keep_single_mode_and_leave_multi_values_open() -> None:
    settings = load_auth_settings({})

    assert settings.mode == "single"
    assert settings.is_multi is False
    assert settings.rp_id is None
    assert settings.origin is None
    assert settings.magic_link_url is None
    assert settings.smtp is None
    assert settings.verify_rate_limit == 10
    assert settings.token_ttl_days == 30
    assert settings.allow_registration is True
    assert settings.legacy_user_email is None


@pytest.mark.parametrize(
    "values",
    [
        pytest.param({}, id="missing"),
        pytest.param({"WEDGE_AUTH_MODE": ""}, id="empty"),
        pytest.param({"WEDGE_AUTH_MODE": "bogus"}, id="unknown"),
        pytest.param({"WEDGE_AUTH_MODE": None}, id="none"),
    ],
)
def test_missing_or_unknown_mode_falls_back_to_single(values) -> None:
    assert load_auth_settings(values).mode == "single"


def test_multi_mode_reads_every_value() -> None:
    settings = load_auth_settings(multi_env(WEDGE_AUTH_LEGACY_USER_EMAIL="Owner@Example.COM"))

    assert settings.mode == "multi"
    assert settings.rp_id == "tincher.test"
    assert settings.origin == "https://tincher.test"
    assert settings.magic_link_url == "https://tincher.test/app"
    assert settings.legacy_user_email == "owner@example.com"
    assert settings.smtp is not None
    assert settings.smtp.host == "smtp.tincher.test"
    assert settings.smtp.port == 587
    assert settings.smtp.sender == "wedge@tincher.test"
    validate_auth_settings(settings)


@pytest.mark.parametrize(
    "missing",
    [
        "WEDGE_AUTH_RP_ID",
        "WEDGE_AUTH_ORIGIN",
        "WEDGE_SMTP_HOST",
        "WEDGE_SMTP_FROM",
    ],
)
def test_multi_mode_names_each_missing_variable(missing) -> None:
    values = dict(MULTI_ENV)
    values.pop(missing)

    with pytest.raises(AuthConfigError) as error:
        validate_auth_settings(load_auth_settings(values))

    assert missing in str(error.value)
    assert str(error.value).startswith("Multi-user authentication is not configured")


def test_multi_mode_lists_all_missing_variables_at_once() -> None:
    with pytest.raises(AuthConfigError) as error:
        validate_auth_settings(load_auth_settings({"WEDGE_AUTH_MODE": "multi"}))

    message = str(error.value)
    for name in (
        "WEDGE_AUTH_RP_ID",
        "WEDGE_AUTH_ORIGIN",
        "WEDGE_SMTP_HOST",
        "WEDGE_SMTP_FROM",
    ):
        assert name in message
    assert "WEDGE_AUTH_MAGIC_LINK_URL" not in message


def test_multi_mode_starts_without_a_magic_link_url(storage, mail) -> None:
    settings = load_auth_settings(multi_env(WEDGE_AUTH_MAGIC_LINK_URL=""))

    validate_auth_settings(settings)
    app = create_app(storage=storage, auth_settings=settings, email_sender=mail)

    assert settings.magic_link_url is None
    assert app.state.auth_settings.mode == "multi"


def test_smtp_credentials_must_come_as_a_pair() -> None:
    with pytest.raises(AuthConfigError) as error:
        validate_auth_settings(
            load_auth_settings(
                multi_env(WEDGE_SMTP_USERNAME="wedge", WEDGE_SMTP_PASSWORD="")
            )
        )
    assert "WEDGE_SMTP_PASSWORD" in str(error.value)

    with pytest.raises(AuthConfigError) as error:
        validate_auth_settings(
            load_auth_settings(
                multi_env(WEDGE_SMTP_USERNAME="", WEDGE_SMTP_PASSWORD="s3cret")
            )
        )
    assert "WEDGE_SMTP_USERNAME" in str(error.value)


def test_single_mode_needs_no_multi_values() -> None:
    validate_auth_settings(load_auth_settings({"WEDGE_AUTH_MODE": "single"}))


def test_create_app_aborts_in_multi_mode_when_values_are_missing(storage) -> None:
    settings = load_auth_settings({"WEDGE_AUTH_MODE": "multi"})

    with pytest.raises(AuthConfigError) as error:
        create_app(storage=storage, auth_settings=settings)

    assert "WEDGE_AUTH_RP_ID" in str(error.value)


def test_create_app_starts_in_multi_mode_with_complete_configuration(
    storage, multi_settings, mail
) -> None:
    app = create_app(storage=storage, auth_settings=multi_settings, email_sender=mail)

    assert app.state.auth_settings.mode == "multi"
    assert app.state.email_sender is mail
