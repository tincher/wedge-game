"""One-time legacy claim on ``single → multi`` (``WEDGE_AUTH_LEGACY_USER_EMAIL``).

The implicit user's pre-existing rows move to the designated account exactly
once, in the transaction that creates or authenticates it. Every other account
starts empty, and an unset email leaves the rows with the implicit user, where
no account can see them.
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from auth_support import multi_env
from server.api import auth as api_auth
from server.api import create_app
from server.auth.config import load_auth_settings
from server.auth.tokens import issue_session
from server.db import IMPLICIT_USER_ID, Storage

SECRET = "legacy-secret"
OWNER_EMAIL = "owner@example.com"


@pytest.fixture
def legacy_database(storage) -> Storage:
    """A single-mode database: rows owned by the implicit user."""

    storage.store_batch(
        user_id=IMPLICIT_USER_ID,
        clubs=[
            {
                "id": "legacy-club",
                "name": "SW",
                "minDistance": 60,
                "maxDistance": 110,
                "unit": "yd",
            }
        ],
        sessions=[
            {
                "id": "legacy-session",
                "clubId": "legacy-club",
                "clubName": "SW",
                "mode": "carry",
                "rangeMin": 60,
                "rangeMax": 110,
                "unit": "yd",
                "toleranceMode": "percent",
                "tolerance": 10,
                "toleranceUnit": "yd",
                "startedAt": "2026-11-01T10:00:00.000Z",
                "endedAt": "2026-11-01T10:30:00.000Z",
            }
        ],
        shots=[
            {
                "id": "legacy-shot-1",
                "sessionId": "legacy-session",
                "clubId": "legacy-club",
                "clubName": "SW",
                "targetDistance": 80,
                "actualDistance": 76,
                "unit": "yd",
                "mode": "carry",
                "createdAt": "2026-11-01T10:01:00.000Z",
            }
        ],
    )
    return storage


def multi_client_for(storage: Storage, mail, *, legacy_email: str | None) -> TestClient:
    settings = load_auth_settings(
        multi_env(WEDGE_AUTH_LEGACY_USER_EMAIL=legacy_email or "")
    )
    return TestClient(
        create_app(storage=storage, auth_settings=settings, email_sender=mail)
    )


def sign_in(client: TestClient, mail, email: str) -> str:
    assert client.post("/api/auth/magic-link", json={"email": email}).status_code == 202
    response = client.post("/api/auth/verify", json={"code": mail.last_code})
    assert response.status_code == 200, response.text
    return response.json()["token"]


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_designated_account_claims_the_legacy_rows_exactly_once(
    legacy_database, mail
) -> None:
    storage = legacy_database
    client = multi_client_for(storage, mail, legacy_email=OWNER_EMAIL)

    token = sign_in(client, mail, OWNER_EMAIL)
    owner = storage.find_user_by_email(OWNER_EMAIL)
    assert owner is not None

    assert storage.counts(IMPLICIT_USER_ID) == {"clubs": 0, "sessions": 0, "shots": 0}
    assert storage.counts(owner["id"]) == {"clubs": 1, "sessions": 1, "shots": 1}
    assert storage.get_session("legacy-session", user_id=owner["id"]) is not None

    exported = client.get("/api/export", headers=bearer(token))
    assert exported.status_code == 200
    assert "legacy-session" in exported.text or "2026-11-01T10:00:00.000Z" in exported.text

    # A second sign-in changes nothing (idempotent, no double move, no loss).
    second_token = sign_in(client, mail, OWNER_EMAIL)
    assert second_token != token
    assert storage.counts(owner["id"]) == {"clubs": 1, "sessions": 1, "shots": 1}
    assert client.get("/api/export", headers=bearer(second_token)).text.count("\n") == 2


def test_other_accounts_never_receive_legacy_data(legacy_database, mail) -> None:
    storage = legacy_database
    client = multi_client_for(storage, mail, legacy_email=OWNER_EMAIL)

    token = sign_in(client, mail, "someone-else@example.com")
    other = storage.find_user_by_email("someone-else@example.com")
    assert other is not None

    assert storage.counts(other["id"]) == {"clubs": 0, "sessions": 0, "shots": 0}
    # The rows are still waiting for the designated account.
    assert storage.counts(IMPLICIT_USER_ID) == {"clubs": 1, "sessions": 1, "shots": 1}
    export = client.get("/api/export", headers=bearer(token))
    assert export.text.count("\n") == 1  # header only


def test_designated_account_claims_on_later_sign_in(legacy_database, mail) -> None:
    storage = legacy_database
    client = multi_client_for(storage, mail, legacy_email=OWNER_EMAIL)

    # The account exists (e.g. created earlier in single mode) and signs in now.
    owner, _created = storage.get_or_create_user(OWNER_EMAIL)
    assert storage.counts(owner["id"])["shots"] == 0

    sign_in(client, mail, OWNER_EMAIL)

    assert storage.counts(owner["id"]) == {"clubs": 1, "sessions": 1, "shots": 1}
    assert storage.counts(IMPLICIT_USER_ID) == {"clubs": 0, "sessions": 0, "shots": 0}


def test_unset_legacy_email_leaves_the_rows_unclaimed(legacy_database, mail) -> None:
    storage = legacy_database
    client = multi_client_for(storage, mail, legacy_email=None)

    token = sign_in(client, mail, OWNER_EMAIL)
    owner = storage.find_user_by_email(OWNER_EMAIL)
    assert owner is not None

    assert storage.counts(owner["id"]) == {"clubs": 0, "sessions": 0, "shots": 0}
    assert storage.counts(IMPLICIT_USER_ID) == {"clubs": 1, "sessions": 1, "shots": 1}
    assert client.get("/api/export", headers=bearer(token)).text.count("\n") == 1


def test_claim_is_idempotent_at_the_storage_level(legacy_database) -> None:
    storage = legacy_database
    owner, _created = storage.get_or_create_user(OWNER_EMAIL)

    first = storage.claim_implicit_rows(owner["id"])
    second = storage.claim_implicit_rows(owner["id"])

    assert first == {"clubs": 1, "sessions": 1, "shots": 1}
    assert second == {"clubs": 0, "sessions": 0, "shots": 0}


def test_claim_never_touches_another_accounts_rows(legacy_database) -> None:
    storage = legacy_database
    other, _created = storage.get_or_create_user("other@example.com")
    storage.store_batch(
        user_id=other["id"],
        clubs=[],
        sessions=[],
        shots=[
            {
                "id": "other-shot",
                "sessionId": "legacy-session",
                "clubId": "legacy-club",
                "clubName": "SW",
                "targetDistance": 80,
                "actualDistance": 76,
                "unit": "yd",
                "mode": "carry",
                "createdAt": "2026-11-02T10:01:00.000Z",
            }
        ],
    )

    owner, _created = storage.get_or_create_user(OWNER_EMAIL)
    storage.claim_implicit_rows(owner["id"])

    assert storage.counts(other["id"]) == {"clubs": 0, "sessions": 0, "shots": 1}


def test_single_mode_database_still_serves_all_rows_before_the_switch(
    legacy_database, monkeypatch
) -> None:
    monkeypatch.setattr(api_auth, "get_sync_secret", lambda: SECRET)
    client = TestClient(create_app(storage=legacy_database))

    response = client.get("/api/export", headers=bearer(SECRET))

    assert response.status_code == 200
    assert response.text.count("\n") == 2  # header + the legacy shot


def test_legacy_email_is_normalized(legacy_database, mail) -> None:
    storage = legacy_database
    client = multi_client_for(storage, mail, legacy_email="Owner@Example.COM")

    sign_in(client, mail, "owner@example.com")

    owner = storage.find_user_by_email("owner@example.com")
    assert owner is not None
    assert storage.counts(owner["id"]) == {"clubs": 1, "sessions": 1, "shots": 1}


def test_passkey_sign_in_also_claims_but_that_is_covered_by_issue_session(
    legacy_database,
) -> None:
    # The claim is triggered by the same account lookup the passkey path uses;
    # this guards the storage contract that both paths rely on.
    storage = legacy_database
    owner, created = storage.get_or_create_user(OWNER_EMAIL, legacy_email=OWNER_EMAIL)

    assert created is True
    assert storage.counts(owner["id"]) == {"clubs": 1, "sessions": 1, "shots": 1}

    _token, _expires = issue_session(storage, owner["id"], ttl_days=30)
    assert storage.counts(owner["id"])["shots"] == 1
