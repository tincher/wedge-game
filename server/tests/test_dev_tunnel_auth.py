"""Dev tunnel auth: strict trycloudflare Host validation and derived settings."""

from __future__ import annotations

import pytest

from auth_support import multi_env
from server.auth.config import effective_auth_settings, load_auth_settings

TUNNEL_HOST = "quiet-words.trycloudflare.com"


def test_valid_tunnel_host_derives_rp_id_origin_and_magic_link(multi_settings) -> None:
    derived = effective_auth_settings(multi_settings, TUNNEL_HOST)

    assert derived.rp_id == TUNNEL_HOST
    assert derived.origin == f"https://{TUNNEL_HOST}"
    assert derived.magic_link_url == f"https://{TUNNEL_HOST}"
    # The startup settings are frozen and stay untouched.
    assert multi_settings.rp_id == "tincher.test"
    assert multi_settings.origin == "https://tincher.test"
    assert multi_settings.magic_link_url == "https://tincher.test/app"


def test_uppercase_host_is_lowercased(multi_settings) -> None:
    derived = effective_auth_settings(
        multi_settings, "QUIET-WORDS.TRYCLOUDFLARE.COM"
    )

    assert derived.rp_id == TUNNEL_HOST
    assert derived.origin == f"https://{TUNNEL_HOST}"
    assert derived.magic_link_url == f"https://{TUNNEL_HOST}"


@pytest.mark.parametrize(
    "host",
    [
        pytest.param("a.trycloudflare.com", id="single-char"),
        pytest.param("a-b.trycloudflare.com", id="inner-hyphen"),
        pytest.param(f"{'a' * 63}.trycloudflare.com", id="max-label"),
    ],
)
def test_valid_label_forms_are_accepted(multi_settings, host) -> None:
    derived = effective_auth_settings(multi_settings, host)

    assert derived.rp_id == host


@pytest.mark.parametrize(
    "host",
    [
        pytest.param(f"{'a' * 64}.trycloudflare.com", id="label-too-long"),
        pytest.param("-a.trycloudflare.com", id="leading-hyphen"),
        pytest.param("a-.trycloudflare.com", id="trailing-hyphen"),
        pytest.param("a_b.trycloudflare.com", id="underscore"),
        pytest.param("quiet-words.trycloudflare.com:443", id="port"),
        pytest.param("quiet-words.trycloudflare.com.", id="trailing-dot"),
    ],
)
def test_invalid_label_forms_are_rejected(multi_settings, host) -> None:
    assert effective_auth_settings(multi_settings, host) is multi_settings


def test_only_the_three_derived_fields_change() -> None:
    settings = load_auth_settings(
        multi_env(
            WEDGE_AUTH_VERIFY_RATE_LIMIT=4,
            WEDGE_AUTH_TOKEN_TTL=7,
            WEDGE_AUTH_ALLOW_REGISTRATION=False,
            WEDGE_AUTH_LEGACY_USER_EMAIL="Owner@Example.com",
        )
    )

    derived = effective_auth_settings(settings, TUNNEL_HOST)

    for field in (
        "mode",
        "verify_rate_limit",
        "token_ttl_days",
        "allow_registration",
        "legacy_user_email",
        "smtp",
    ):
        assert getattr(derived, field) == getattr(settings, field)


@pytest.mark.parametrize(
    "host",
    [
        pytest.param("tincher.de", id="configured-host"),
        pytest.param("localhost:8080", id="localhost-with-port"),
        pytest.param("testserver", id="default-test-host"),
        pytest.param("trycloudflare.com", id="apex"),
        pytest.param("a.b.trycloudflare.com", id="nested-label"),
        pytest.param("evil-trycloudflare.com", id="suffix-lookalike"),
        pytest.param("trycloudflare.com.evil.test", id="prefix-lookalike"),
        pytest.param("quiet-words.trycloudflare.com.evil.test", id="suffix-in-subdomain"),
        pytest.param(None, id="missing"),
        pytest.param("", id="empty"),
    ],
)
def test_non_tunnel_and_lookalike_hosts_keep_configured_settings(
    multi_settings, host
) -> None:
    assert effective_auth_settings(multi_settings, host) is multi_settings


def test_single_mode_does_not_derive_settings() -> None:
    settings = load_auth_settings({"WEDGE_AUTH_MODE": "single"})

    assert effective_auth_settings(settings, TUNNEL_HOST) is settings
