"""Passkeys (WebAuthn): registration, sign-in, re-registration, rejection.

The ceremonies run against the real ``webauthn`` verification with a software
authenticator bound to the configured relying party and origin.
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from auth_support import ORIGIN, RP_ID
from server.api import create_app
from server.auth.config import load_auth_settings
from server.auth.passkeys import CeremonyStore
from server.db import Storage
from server.messages import MESSAGES

from soft_authenticator import SoftAuthenticator
from webauthn.helpers import bytes_to_base64url

EMAIL = "passkey@example.com"


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def sign_in_with_magic_link(client: TestClient, mail, email: str = EMAIL) -> tuple[dict, str]:
    assert client.post("/api/auth/magic-link", json={"email": email}).status_code == 202
    response = client.post("/api/auth/verify", json={"code": mail.last_code})
    assert response.status_code == 200, response.text
    body = response.json()
    return body["user"], body["token"]


def device() -> SoftAuthenticator:
    return SoftAuthenticator(rp_id=RP_ID, origin=ORIGIN)


def register(client: TestClient, token: str, authenticator: SoftAuthenticator) -> dict:
    options = client.post(
        "/api/auth/passkey/register/options", headers=bearer(token)
    )
    assert options.status_code == 200, options.text
    body = options.json()
    credential = authenticator.register(body["publicKey"])
    response = client.post(
        "/api/auth/passkey/register/verify",
        json={"ceremonyId": body["ceremonyId"], "credential": credential},
        headers=bearer(token),
    )
    return response


def sign_in_with_passkey(
    client: TestClient, authenticator: SoftAuthenticator, *, email: str | None = EMAIL
):
    options = client.post("/api/auth/passkey/assert/options", json={"email": email})
    assert options.status_code == 200, options.text
    body = options.json()
    credential = authenticator.authenticate(body["publicKey"])
    return client.post(
        "/api/auth/passkey/assert/verify",
        json={"ceremonyId": body["ceremonyId"], "credential": credential},
    )


# --- Registration -----------------------------------------------------------


def test_registration_options_are_bound_to_the_relying_party(
    multi_client, mail
) -> None:
    _user, token = sign_in_with_magic_link(multi_client, mail)

    response = multi_client.post(
        "/api/auth/passkey/register/options", headers=bearer(token)
    )

    assert response.status_code == 200
    body = response.json()
    assert body["ceremonyId"]
    options = body["publicKey"]
    assert options["rp"]["id"] == RP_ID
    assert options["user"]["name"] == EMAIL
    assert options["challenge"]
    assert options["excludeCredentials"] == []


def test_registration_options_ask_for_a_discoverable_passkey(
    multi_client, mail
) -> None:
    """Sign-in without an email only finds resident (discoverable) passkeys.

    The browser creates a credential with ``residentKey: discouraged`` (its
    default) unless the relying party asks for one, so a passkey registered that
    way never appears in the signed-out picker.
    """

    _user, token = sign_in_with_magic_link(multi_client, mail)

    response = multi_client.post(
        "/api/auth/passkey/register/options", headers=bearer(token)
    )

    assert response.status_code == 200
    selection = response.json()["publicKey"]["authenticatorSelection"]
    assert selection["residentKey"] == "required"
    assert selection["requireResidentKey"] is True
    assert selection["userVerification"] == "preferred"


def test_registering_a_passkey_stores_it_against_the_account(
    multi_client, mail, storage
) -> None:
    user, token = sign_in_with_magic_link(multi_client, mail)
    authenticator = device()

    response = register(multi_client, token, authenticator)

    assert response.status_code == 201
    assert response.json() == {"status": "registered"}
    stored = storage.credentials_for_user(user["id"])
    assert len(stored) == 1
    assert stored[0]["credential_id"] == bytes_to_base64url(authenticator.credential_id)
    assert stored[0]["public_key"]
    assert stored[0]["sign_count"] == 0


def test_registration_requires_authentication(multi_client) -> None:
    response = multi_client.post("/api/auth/passkey/register/options")

    assert response.status_code == 401
    assert response.json() == {"detail": MESSAGES["auth_token_missing"]}


def test_registration_rejects_a_forged_ceremony(multi_client, mail) -> None:
    _user, token = sign_in_with_magic_link(multi_client, mail)
    authenticator = device()

    response = multi_client.post(
        "/api/auth/passkey/register/verify",
        json={
            "ceremonyId": "not-a-ceremony",
            "credential": authenticator.register({"challenge": "AAAA"}),
        },
        headers=bearer(token),
    )

    assert response.status_code == 401
    assert response.json() == {
        "detail": MESSAGES["auth_passkey_ceremony_invalid"]
    }


# --- Sign-in ----------------------------------------------------------------


def test_passkey_sign_in_issues_a_session(multi_client, mail, storage) -> None:
    user, token = sign_in_with_magic_link(multi_client, mail)
    authenticator = device()
    assert register(multi_client, token, authenticator).status_code == 201

    response = sign_in_with_passkey(multi_client, authenticator)

    assert response.status_code == 200
    body = response.json()
    assert body["user"] == {"id": user["id"], "email": EMAIL}
    assert body["token"]
    exported = multi_client.get("/api/export", headers=bearer(body["token"]))
    assert exported.status_code == 200


def test_unknown_credential_is_rejected(multi_client, mail, storage) -> None:
    _user, token = sign_in_with_magic_link(multi_client, mail)
    assert register(multi_client, token, device()).status_code == 201

    stranger = device()  # never registered on this instance
    response = sign_in_with_passkey(multi_client, stranger, email=None)

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.json() == {"detail": MESSAGES["auth_passkey_invalid"]}
    assert _session_count(storage) == 1  # only the magic-link session


@pytest.mark.parametrize(
    "language_headers",
    [
        pytest.param({"Accept-Language": "de-DE"}, id="de"),
        pytest.param({}, id="no-header"),
    ],
)
def test_passkey_rejection_is_identical_english_whatever_the_language(
    multi_client, mail, language_headers
) -> None:
    options = multi_client.post(
        "/api/auth/passkey/assert/options", json={"email": EMAIL}
    ).json()
    stranger = device()

    response = multi_client.post(
        "/api/auth/passkey/assert/verify",
        json={
            "ceremonyId": options["ceremonyId"],
            "credential": stranger.authenticate(options["publicKey"]),
        },
        headers=language_headers,
    )

    assert response.status_code == 401
    assert response.json() == {"detail": MESSAGES["auth_passkey_invalid"]}
    assert response.headers["www-authenticate"] == "Bearer"


def test_assertion_with_a_wrong_signature_is_rejected(multi_client, mail, storage) -> None:
    _user, token = sign_in_with_magic_link(multi_client, mail)
    authenticator = device()
    assert register(multi_client, token, authenticator).status_code == 201

    options = multi_client.post(
        "/api/auth/passkey/assert/options", json={"email": EMAIL}
    ).json()
    forged = SoftAuthenticator(rp_id=RP_ID, origin=ORIGIN)
    forged.credential_id = authenticator.credential_id  # claims the stored id
    credential = forged.authenticate(options["publicKey"])

    response = multi_client.post(
        "/api/auth/passkey/assert/verify",
        json={"ceremonyId": options["ceremonyId"], "credential": credential},
    )

    assert response.status_code == 401
    assert response.json() == {"detail": MESSAGES["auth_passkey_invalid"]}


def test_assertion_for_a_foreign_origin_is_rejected(multi_client, mail) -> None:
    _user, token = sign_in_with_magic_link(multi_client, mail)
    authenticator = device()
    assert register(multi_client, token, authenticator).status_code == 201

    elsewhere = SoftAuthenticator(rp_id=RP_ID, origin="https://evil.example")
    elsewhere.credential_id = authenticator.credential_id
    options = multi_client.post(
        "/api/auth/passkey/assert/options", json={"email": EMAIL}
    ).json()

    response = multi_client.post(
        "/api/auth/passkey/assert/verify",
        json={
            "ceremonyId": options["ceremonyId"],
            "credential": elsewhere.authenticate(options["publicKey"]),
        },
    )

    assert response.status_code == 401


# --- Optional and re-registerable ------------------------------------------


def test_magic_link_alone_signs_in_and_a_passkey_can_come_later(
    multi_client, mail, storage
) -> None:
    # First sign-in: no passkey at all.
    user, _token = sign_in_with_magic_link(multi_client, mail)
    assert storage.credentials_for_user(user["id"]) == []

    # Later the user adds one and signs in with it.
    _second_user, second_token = sign_in_with_magic_link(multi_client, mail)
    authenticator = device()
    assert register(multi_client, second_token, authenticator).status_code == 201

    response = sign_in_with_passkey(multi_client, authenticator)

    assert response.status_code == 200
    assert response.json()["user"]["id"] == user["id"]


def test_a_second_passkey_can_be_registered(multi_client, mail, storage) -> None:
    user, token = sign_in_with_magic_link(multi_client, mail)
    first, second = device(), device()

    assert register(multi_client, token, first).status_code == 201
    assert register(multi_client, token, second).status_code == 201

    assert len(storage.credentials_for_user(user["id"])) == 2
    assert sign_in_with_passkey(multi_client, first).status_code == 200
    assert sign_in_with_passkey(multi_client, second).status_code == 200


def test_re_registering_the_same_credential_refreshes_it(
    multi_client, mail, storage
) -> None:
    user, token = sign_in_with_magic_link(multi_client, mail)
    authenticator = device()

    assert register(multi_client, token, authenticator).status_code == 201
    assert register(multi_client, token, authenticator).status_code == 201

    assert len(storage.credentials_for_user(user["id"])) == 1
    assert sign_in_with_passkey(multi_client, authenticator).status_code == 200


def test_assert_options_hide_whether_an_email_exists(multi_client, mail) -> None:
    _user, token = sign_in_with_magic_link(multi_client, mail)
    assert register(multi_client, token, device()).status_code == 201

    known = multi_client.post("/api/auth/passkey/assert/options", json={"email": EMAIL})
    unknown = multi_client.post(
        "/api/auth/passkey/assert/options", json={"email": "nobody@example.com"}
    )

    assert known.status_code == unknown.status_code == 200
    assert known.json()["publicKey"]["challenge"] != unknown.json()["publicKey"][
        "challenge"
    ]
    # Only the known address narrows the allowed credentials.
    assert len(known.json()["publicKey"].get("allowCredentials", [])) == 1
    assert unknown.json()["publicKey"].get("allowCredentials", []) == []


def test_assert_options_offer_the_account_credential_by_id(
    multi_client, mail
) -> None:
    """The email hint must name the stored credential, resident or not.

    A passkey registered before the discoverable request existed is only
    reachable through ``allowCredentials``; that is what the app's prefilled
    account email produces.
    """

    _user, token = sign_in_with_magic_link(multi_client, mail)
    authenticator = device()
    assert register(multi_client, token, authenticator).status_code == 201

    response = multi_client.post(
        "/api/auth/passkey/assert/options", json={"email": EMAIL}
    )

    assert response.status_code == 200
    assert response.json()["publicKey"]["allowCredentials"] == [
        {"id": bytes_to_base64url(authenticator.credential_id), "type": "public-key"}
    ]
    assert sign_in_with_passkey(multi_client, authenticator).status_code == 200


def test_assert_options_empty_list_for_an_unknown_or_missing_email(
    multi_client, mail
) -> None:
    """The discoverable request stays an explicit empty list, never omitted.

    WebKit asks for a security key when ``allowCredentials`` is missing, so the
    empty list is the supported "show every passkey of this site" request.
    """

    _user, token = sign_in_with_magic_link(multi_client, mail)
    assert register(multi_client, token, device()).status_code == 201

    for body in ({}, {"email": ""}, {"email": "nobody@example.com"}):
        response = multi_client.post("/api/auth/passkey/assert/options", json=body)

        assert response.status_code == 200
        assert response.json()["publicKey"]["allowCredentials"] == []


# --- Mode and ceremony lifecycle -------------------------------------------


def test_passkey_endpoints_explain_single_mode(storage) -> None:
    client = TestClient(create_app(storage=storage, auth_settings=load_auth_settings({})))

    response = client.post("/api/auth/passkey/assert/options", json={})

    assert response.status_code == 400
    assert response.json() == {"detail": MESSAGES["auth_mode_not_multi"]}


def test_ceremonies_expire() -> None:
    clock = [0.0]
    ceremonies = CeremonyStore(ttl_seconds=60, clock=lambda: clock[0])
    ceremony_id = ceremonies.start(b"challenge", "assert")

    clock[0] = 61

    assert ceremonies.take(ceremony_id, "assert") is None


def test_ceremonies_are_single_use_and_kind_bound() -> None:
    ceremonies = CeremonyStore()
    ceremony_id = ceremonies.start(b"challenge", "register")

    assert ceremonies.take(ceremony_id, "assert") is None
    assert ceremonies.take(ceremony_id, "register") is None


def _session_count(storage: Storage) -> int:
    import sqlite3

    with sqlite3.connect(storage.db_path) as connection:
        return connection.execute("SELECT COUNT(*) FROM auth_sessions").fetchone()[0]


def test_passkey_ceremony_store_is_wired_into_the_app(multi_client) -> None:
    assert isinstance(multi_client.app.state.ceremonies, CeremonyStore)


@pytest.mark.parametrize("path", ["/api/auth/passkey/assert/options"])
def test_assert_options_accept_an_empty_body(multi_client, path) -> None:
    response = multi_client.post(path, json={})

    assert response.status_code == 200
