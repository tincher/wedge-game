"""Dev tunnel auth: strict trycloudflare Host validation and derived settings."""

from __future__ import annotations

import pytest

from auth_support import MAGIC_LINK_URL, ORIGIN, RP_ID, multi_env
from server.auth.config import effective_auth_settings, load_auth_settings

from soft_authenticator import SoftAuthenticator

TUNNEL_HOST = "quiet-words.trycloudflare.com"
TUNNEL_ORIGIN = f"https://{TUNNEL_HOST}"
EMAIL = "tunnel@example.com"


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


# --- HTTP behavior ----------------------------------------------------------


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def sign_in_with_magic_link(client, mail, host: str = TUNNEL_HOST) -> tuple[dict, str]:
    headers = {"Host": host}
    response = client.post(
        "/api/auth/magic-link", json={"email": EMAIL}, headers=headers
    )
    assert response.status_code == 202, response.text
    verified = client.post(
        "/api/auth/verify", json={"code": mail.last_code}, headers=headers
    )
    assert verified.status_code == 200, verified.text
    body = verified.json()
    return body["user"], body["token"]


def test_magic_link_uses_the_tunnel_host(multi_client, mail) -> None:
    response = multi_client.post(
        "/api/auth/magic-link",
        json={"email": "a@example.com"},
        headers={"Host": TUNNEL_HOST},
    )

    assert response.status_code == 202
    assert mail.last_link.startswith(f"https://{TUNNEL_HOST}#verify=")


def test_magic_link_normalizes_an_uppercase_tunnel_host(multi_client, mail) -> None:
    response = multi_client.post(
        "/api/auth/magic-link",
        json={"email": "a@example.com"},
        headers={"Host": TUNNEL_HOST.upper()},
    )

    assert response.status_code == 202
    assert mail.last_link.startswith(f"https://{TUNNEL_HOST}#verify=")


def test_passkey_options_use_the_tunnel_rp_id(multi_client, mail) -> None:
    _user, token = sign_in_with_magic_link(multi_client, mail)
    headers = {**bearer(token), "Host": TUNNEL_HOST}

    registration = multi_client.post(
        "/api/auth/passkey/register/options", headers=headers
    )
    assertion = multi_client.post(
        "/api/auth/passkey/assert/options", json={"email": EMAIL}, headers=headers
    )

    assert registration.status_code == 200
    assert registration.json()["publicKey"]["rp"]["id"] == TUNNEL_HOST
    assert assertion.status_code == 200
    assert assertion.json()["publicKey"]["rpId"] == TUNNEL_HOST


def test_passkey_registration_verification_expects_the_tunnel_origin(
    multi_client, mail
) -> None:
    _user, token = sign_in_with_magic_link(multi_client, mail)
    headers = {**bearer(token), "Host": TUNNEL_HOST}

    options = multi_client.post(
        "/api/auth/passkey/register/options", headers=headers
    ).json()
    authenticator = SoftAuthenticator(rp_id=TUNNEL_HOST, origin=TUNNEL_ORIGIN)
    credential = authenticator.register(options["publicKey"])
    response = multi_client.post(
        "/api/auth/passkey/register/verify",
        json={"ceremonyId": options["ceremonyId"], "credential": credential},
        headers=headers,
    )
    assert response.status_code == 201, response.text

    # The configured production origin is not accepted on the tunnel host.
    mismatch = multi_client.post(
        "/api/auth/passkey/register/options", headers=headers
    ).json()
    wrong = SoftAuthenticator(rp_id=TUNNEL_HOST, origin=ORIGIN)
    rejected = multi_client.post(
        "/api/auth/passkey/register/verify",
        json={
            "ceremonyId": mismatch["ceremonyId"],
            "credential": wrong.register(mismatch["publicKey"]),
        },
        headers=headers,
    )
    assert rejected.status_code == 401


def test_passkey_assertion_verification_expects_the_tunnel_origin(
    multi_client, mail
) -> None:
    _user, token = sign_in_with_magic_link(multi_client, mail)
    headers = {**bearer(token), "Host": TUNNEL_HOST}
    authenticator = SoftAuthenticator(rp_id=TUNNEL_HOST, origin=TUNNEL_ORIGIN)

    registration = multi_client.post(
        "/api/auth/passkey/register/options", headers=headers
    ).json()
    registered = multi_client.post(
        "/api/auth/passkey/register/verify",
        json={
            "ceremonyId": registration["ceremonyId"],
            "credential": authenticator.register(registration["publicKey"]),
        },
        headers=headers,
    )
    assert registered.status_code == 201, registered.text

    tunnel_headers = {"Host": TUNNEL_HOST}
    options = multi_client.post(
        "/api/auth/passkey/assert/options",
        json={"email": EMAIL},
        headers=tunnel_headers,
    ).json()
    response = multi_client.post(
        "/api/auth/passkey/assert/verify",
        json={
            "ceremonyId": options["ceremonyId"],
            "credential": authenticator.authenticate(options["publicKey"]),
        },
        headers=tunnel_headers,
    )
    assert response.status_code == 200, response.text

    # An assertion from the configured production origin is rejected.
    mismatch = multi_client.post(
        "/api/auth/passkey/assert/options",
        json={"email": EMAIL},
        headers=tunnel_headers,
    ).json()
    wrong = SoftAuthenticator(rp_id=TUNNEL_HOST, origin=ORIGIN)
    wrong.credential_id = authenticator.credential_id
    rejected = multi_client.post(
        "/api/auth/passkey/assert/verify",
        json={
            "ceremonyId": mismatch["ceremonyId"],
            "credential": wrong.authenticate(mismatch["publicKey"]),
        },
        headers=tunnel_headers,
    )
    assert rejected.status_code == 401


@pytest.mark.parametrize(
    "host",
    [
        pytest.param("tincher.de", id="configured-host"),
        pytest.param("localhost:8080", id="localhost-with-port"),
        pytest.param("trycloudflare.com", id="apex"),
        pytest.param("a.b.trycloudflare.com", id="nested-label"),
        pytest.param("trycloudflare.com.evil.test", id="lookalike"),
    ],
)
def test_configured_values_stay_in_force_for_other_hosts(
    multi_client, mail, host
) -> None:
    headers = {"Host": host}
    response = multi_client.post(
        "/api/auth/magic-link", json={"email": "a@example.com"}, headers=headers
    )
    options = multi_client.post(
        "/api/auth/passkey/assert/options", json={}, headers=headers
    )

    assert response.status_code == 202
    assert mail.last_link.startswith(MAGIC_LINK_URL)
    assert options.status_code == 200
    assert options.json()["publicKey"]["rpId"] == RP_ID


def test_mode_logout_and_data_endpoints_are_unchanged_on_tunnel_host(
    multi_client, mail
) -> None:
    tunnel = {"Host": TUNNEL_HOST}

    assert multi_client.get("/api/auth/mode", headers=tunnel).json() == {
        "authMode": "multi"
    }
    _user, token = sign_in_with_magic_link(multi_client, mail)
    auth_headers = {**bearer(token), **tunnel}
    assert multi_client.get("/api/export", headers=auth_headers).status_code == 200
    assert multi_client.post("/api/auth/logout", headers=auth_headers).status_code == 204
    assert multi_client.get("/api/export", headers=auth_headers).status_code == 401
