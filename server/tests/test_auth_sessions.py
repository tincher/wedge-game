"""Auth core: session tokens, TTL/revocation and the ``require_user`` path.

Covers both modes: single keeps the shared secret and resolves the implicit
user, multi rejects the old secret and resolves the token's account, and a
missing mode behaves as single.
"""

from __future__ import annotations

from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

from auth_support import multi_env
from server.api import create_app
from server.api import auth
from server.auth.config import load_auth_settings
from server.auth.tokens import (
    bearer_token,
    generate_token,
    hash_token,
    issue_session,
    now,
    resolve_session,
    revoke_session,
)
from server.db import IMPLICIT_USER_ID, Storage
from server.messages import MESSAGES

SECRET = "test-secret"

LANGUAGE_HEADERS = [
    pytest.param({"Accept-Language": "de-DE"}, id="de"),
    pytest.param({"Accept-Language": "en-US"}, id="en"),
    pytest.param({}, id="no-header"),
]


@pytest.fixture
def client(storage, monkeypatch) -> TestClient:
    monkeypatch.setattr(auth, "get_sync_secret", lambda: SECRET)
    return TestClient(create_app(storage=storage))


def batch(session_id: str = "session-1") -> dict:
    return {
        "clubs": [
            {
                "id": "club-1",
                "name": "SW",
                "minDistance": 60,
                "maxDistance": 110,
                "unit": "yd",
            }
        ],
        "sessions": [
            {
                "id": session_id,
                "clubId": "club-1",
                "clubName": "SW",
                "mode": "carry",
                "rangeMin": 60,
                "rangeMax": 110,
                "unit": "yd",
                "toleranceMode": "percent",
                "tolerance": 10,
                "toleranceUnit": "yd",
                "startedAt": "2026-12-01T10:00:00.000Z",
                "endedAt": "2026-12-01T10:30:00.000Z",
            }
        ],
        "shots": [
            {
                "id": "shot-1",
                "sessionId": session_id,
                "clubId": "club-1",
                "clubName": "SW",
                "targetDistance": 80,
                "actualDistance": 76,
                "unit": "yd",
                "mode": "carry",
                "createdAt": "2026-12-01T10:01:00.000Z",
            }
        ],
    }


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def login(store: Storage, email: str = "a@example.com") -> tuple[dict, str]:
    """Create the account and one session, like a magic-link sign-in would."""

    user, _created = store.get_or_create_user(email)
    token, _expires = issue_session(store, user["id"], ttl_days=30)
    return user, token


# --- Tokens -----------------------------------------------------------------


def test_session_token_is_stored_hashed_only(storage) -> None:
    user, _created = storage.get_or_create_user("a@example.com")

    token, expires_at = issue_session(storage, user["id"], ttl_days=30)

    # Only the hash is a key in the table; the plain token never appears.
    assert storage.get_auth_session(hash_token(token))["user_id"] == user["id"]
    assert storage.get_auth_session(token) is None
    assert len(token) >= 43  # 32 random bytes, URL-safe encoded
    assert expires_at > now().isoformat()


def test_valid_session_resolves_the_user(storage) -> None:
    user, _created = storage.get_or_create_user("a@example.com")
    token, _expires = issue_session(storage, user["id"], ttl_days=30)

    session = resolve_session(storage, token)

    assert session is not None
    assert session["user_id"] == user["id"]
    assert session["revoked_at"] is None


def test_expired_session_is_rejected(storage) -> None:
    user, _created = storage.get_or_create_user("a@example.com")
    token, _expires = issue_session(storage, user["id"], ttl_days=1, issued_at=now() - timedelta(days=2))

    assert resolve_session(storage, token) is None


def test_revoked_session_is_rejected(storage) -> None:
    user, _created = storage.get_or_create_user("a@example.com")
    token, _expires = issue_session(storage, user["id"], ttl_days=30)

    assert revoke_session(storage, token) is True
    assert resolve_session(storage, token) is None
    # Revoking twice reports that nothing was left to revoke.
    assert revoke_session(storage, token) is False


def test_unknown_session_token_is_rejected(storage) -> None:
    assert resolve_session(storage, generate_token()) is None


@pytest.mark.parametrize(
    "header",
    [
        pytest.param(None, id="missing"),
        pytest.param("Bearer", id="no-token"),
        pytest.param("Basic abc", id="wrong-scheme"),
        pytest.param("Bearer ", id="empty-token"),
    ],
)
def test_bearer_token_parsing(header) -> None:
    assert bearer_token(header) is None


# --- Single mode ------------------------------------------------------------


def test_single_mode_sync_resolves_the_implicit_user(client, storage) -> None:
    response = client.post("/api/sync", json=batch(), headers=bearer(SECRET))

    assert response.status_code == 200
    stored = storage.get_session("session-1", user_id=IMPLICIT_USER_ID)
    assert stored is not None
    assert storage.counts(IMPLICIT_USER_ID) == {"clubs": 1, "sessions": 1, "shots": 1}


def test_single_mode_still_rejects_a_wrong_secret(client, storage) -> None:
    response = client.post("/api/sync", json=batch(), headers=bearer("wrong"))

    assert response.status_code == 401
    assert response.json() == {"detail": MESSAGES["sync_wrong_secret"]}
    assert storage.counts() == {"clubs": 0, "sessions": 0, "shots": 0}


def test_missing_mode_falls_back_to_single(storage, monkeypatch) -> None:
    monkeypatch.setattr(auth, "get_sync_secret", lambda: SECRET)
    settings = load_auth_settings({"WEDGE_AUTH_MODE": ""})
    app = create_app(storage=storage, auth_settings=settings)
    client = TestClient(app)

    assert client.get("/api/auth/mode").json() == {"authMode": "single"}
    assert client.post("/api/sync", json=batch(), headers=bearer(SECRET)).status_code == 200


# --- Multi mode -------------------------------------------------------------


def test_multi_mode_rejects_the_old_shared_secret(storage, multi_settings, monkeypatch) -> None:
    monkeypatch.setattr(auth, "get_sync_secret", lambda: SECRET)
    client = TestClient(create_app(storage=storage, auth_settings=multi_settings))

    response = client.post("/api/sync", json=batch(), headers=bearer(SECRET))

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.json() == {"detail": MESSAGES["auth_token_invalid"]}
    assert storage.counts() == {"clubs": 0, "sessions": 0, "shots": 0}


def test_multi_mode_missing_token_is_401(multi_client, storage) -> None:
    response = multi_client.post("/api/sync", json=batch())

    assert response.status_code == 401
    assert response.json() == {"detail": MESSAGES["auth_token_missing"]}
    assert storage.counts() == {"clubs": 0, "sessions": 0, "shots": 0}


def test_multi_mode_session_token_authorizes_and_attributes(multi_client, storage) -> None:
    user, token = login(storage, "alice@example.com")

    response = multi_client.post("/api/sync", json=batch(), headers=bearer(token))

    assert response.status_code == 200
    assert storage.get_session("session-1", user_id=user["id"]) is not None
    assert storage.counts(user["id"]) == {"clubs": 1, "sessions": 1, "shots": 1}
    assert storage.counts(IMPLICIT_USER_ID) == {"clubs": 0, "sessions": 0, "shots": 0}


def test_multi_mode_expired_token_is_rejected(multi_client, storage) -> None:
    user, _created = storage.get_or_create_user("alice@example.com")
    token, _expires = issue_session(
        storage, user["id"], ttl_days=1, issued_at=now() - timedelta(days=2)
    )

    response = multi_client.post("/api/sync", json=batch(), headers=bearer(token))

    assert response.status_code == 401
    assert response.json() == {"detail": MESSAGES["auth_token_invalid"]}


def test_multi_mode_revoked_token_is_rejected(multi_client, storage) -> None:
    _user, token = login(storage, "alice@example.com")

    logout = multi_client.post("/api/auth/logout", headers=bearer(token))
    assert logout.status_code == 204

    response = multi_client.get("/api/export", headers=bearer(token))
    assert response.status_code == 401
    assert response.json() == {"detail": MESSAGES["auth_token_invalid"]}


@pytest.mark.parametrize("language_headers", LANGUAGE_HEADERS)
def test_multi_mode_401_detail_is_english_for_every_request(
    multi_client, language_headers
) -> None:
    response = multi_client.post(
        "/api/sync", json=batch(), headers={**bearer("not-a-token"), **language_headers}
    )

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.json() == {"detail": MESSAGES["auth_token_invalid"]}


def test_auth_mode_endpoint_reports_multi(multi_client) -> None:
    assert multi_client.get("/api/auth/mode").json() == {"authMode": "multi"}


def test_logout_requires_a_valid_session(multi_client) -> None:
    assert multi_client.post("/api/auth/logout").status_code == 401
    assert (
        multi_client.post("/api/auth/logout", headers=bearer(generate_token())).status_code
        == 401
    )


def test_multi_env_helper_is_usable_for_a_direct_app() -> None:
    # Guards the shared test data against drifting away from the real reader.
    settings = load_auth_settings(multi_env())
    assert settings.is_multi
