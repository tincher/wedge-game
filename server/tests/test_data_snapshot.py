"""Tests for the restore snapshot (``GET /api/data``).

The endpoint returns one user's complete data set in the shape ``POST /api/sync``
accepts, so the app can merge it by record ID. Scoping is the same
``require_user`` dependency as sync and export: ``single`` mode resolves to the
implicit user, ``multi`` mode to the session's account, and a missing or wrong
credential is a 401 without any data.
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from server.api import auth, create_app
from server.auth.tokens import issue_session
from server.db import IMPLICIT_USER_ID, Storage
from server.messages import MESSAGES

SECRET = "data-secret"


def login(store: Storage, email: str) -> tuple[dict, str]:
    user, _created = store.get_or_create_user(email)
    token, _expires = issue_session(store, user["id"], ttl_days=30)
    return user, token


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def payload(owner: str, *, session_id: str | None = None) -> dict:
    """One club, one session and two shots named after ``owner``."""

    session_id = session_id or f"{owner}-session"
    club_id = f"{owner}-club"
    return {
        "clubs": [
            {
                "id": club_id,
                "name": f"{owner} club",
                "minDistance": 50,
                "maxDistance": 100,
                "unit": "yd",
            }
        ],
        "sessions": [
            {
                "id": session_id,
                "clubId": club_id,
                "clubName": f"{owner} club",
                "mode": "carry",
                "rangeMin": 50,
                "rangeMax": 100,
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
                "id": f"{session_id}-shot-{index}",
                "sessionId": session_id,
                "clubId": club_id,
                "clubName": f"{owner} club",
                "targetDistance": 80,
                "actualDistance": 76,
                "unit": "yd",
                "mode": "carry",
                "createdAt": f"2026-12-01T10:0{index}:00.000Z",
            }
            for index in (1, 2)
        ],
    }


@pytest.fixture
def single_client(storage, monkeypatch) -> TestClient:
    monkeypatch.setattr(auth, "get_sync_secret", lambda: SECRET)
    return TestClient(create_app(storage=storage))


@pytest.fixture
def two_users(multi_client, storage):
    """Alice and Bob, each with one club, one session and two shots stored."""

    alice, alice_token = login(storage, "alice@example.com")
    bob, bob_token = login(storage, "bob@example.com")
    assert multi_client.post(
        "/api/sync", json=payload("alice"), headers=bearer(alice_token)
    ).status_code == 200
    assert multi_client.post(
        "/api/sync", json=payload("bob"), headers=bearer(bob_token)
    ).status_code == 200
    return (alice, alice_token), (bob, bob_token)


# --- Snapshot shape ---------------------------------------------------------


def test_snapshot_returns_the_users_records_in_the_batch_shape(multi_client, storage) -> None:
    alice, token = login(storage, "alice@example.com")
    stored = payload("alice")
    assert multi_client.post("/api/sync", json=stored, headers=bearer(token)).status_code == 200

    response = multi_client.get("/api/data", headers=bearer(token))

    assert response.status_code == 200
    snapshot = response.json()
    assert set(snapshot) == {"clubs", "sessions", "shots"}
    # Byte-for-byte the same shape the app uploaded (records are immutable or
    # last-write-wins, so a restored client can merge without a mapping table).
    assert snapshot["clubs"] == stored["clubs"]
    assert snapshot["sessions"] == stored["sessions"]
    assert sorted(snapshot["shots"], key=lambda shot: shot["id"]) == sorted(
        stored["shots"], key=lambda shot: shot["id"]
    )
    assert storage.counts(alice["id"]) == {"clubs": 1, "sessions": 1, "shots": 2}


def test_snapshot_is_empty_for_a_user_without_data(multi_client, storage) -> None:
    _user, token = login(storage, "empty@example.com")

    response = multi_client.get("/api/data", headers=bearer(token))

    assert response.status_code == 200
    assert response.json() == {"clubs": [], "sessions": [], "shots": []}


def test_snapshot_reflects_a_late_session_end(multi_client, storage) -> None:
    """Restore sees the same append-only session state sync already stored."""

    _alice, token = login(storage, "alice@example.com")
    open_session = payload("alice")
    open_session["sessions"][0]["endedAt"] = None
    multi_client.post(
        "/api/sync",
        json={"clubs": [], "sessions": open_session["sessions"], "shots": []},
        headers=bearer(token),
    )
    ended = payload("alice")
    multi_client.post(
        "/api/sync", json={"clubs": [], "sessions": ended["sessions"], "shots": []},
        headers=bearer(token),
    )

    snapshot = multi_client.get("/api/data", headers=bearer(token)).json()

    assert snapshot["sessions"][0]["endedAt"] == "2026-12-01T10:30:00.000Z"


# --- Scoping and authentication --------------------------------------------


def test_snapshot_requires_authentication(multi_client) -> None:
    response = multi_client.get("/api/data")

    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"
    assert MESSAGES["auth_token_missing"] in response.json()["detail"]


def test_snapshot_rejects_an_unknown_session_token(multi_client) -> None:
    response = multi_client.get("/api/data", headers=bearer("not-a-session"))

    assert response.status_code == 401
    assert "clubs" not in response.text


@pytest.mark.parametrize("headers", [{}, bearer("wrong-secret"), {"Authorization": "Basic x"}])
def test_single_mode_snapshot_rejects_every_missing_or_wrong_credential(
    single_client, headers
) -> None:
    response = single_client.get("/api/data", headers=headers)

    assert response.status_code == 401
    assert "clubs" not in response.text


def test_snapshot_never_contains_another_users_records(multi_client, two_users) -> None:
    (_alice, alice_token), (_bob, bob_token) = two_users

    alice_snapshot = multi_client.get("/api/data", headers=bearer(alice_token)).json()
    bob_snapshot = multi_client.get("/api/data", headers=bearer(bob_token)).json()

    assert [club["name"] for club in alice_snapshot["clubs"]] == ["alice club"]
    assert [club["name"] for club in bob_snapshot["clubs"]] == ["bob club"]
    assert {session["id"] for session in alice_snapshot["sessions"]} == {"alice-session"}
    assert {session["id"] for session in bob_snapshot["sessions"]} == {"bob-session"}
    assert all(
        shot["sessionId"] == "alice-session" for shot in alice_snapshot["shots"]
    )
    assert all(shot["sessionId"] == "bob-session" for shot in bob_snapshot["shots"])


def test_single_mode_snapshot_returns_the_implicit_users_data(single_client, storage) -> None:
    single_client.post("/api/sync", json=payload("implicit"), headers=bearer(SECRET))

    response = single_client.get("/api/data", headers=bearer(SECRET))

    assert response.status_code == 200
    snapshot = response.json()
    assert [club["id"] for club in snapshot["clubs"]] == ["implicit-club"]
    assert [session["id"] for session in snapshot["sessions"]] == ["implicit-session"]
    assert len(snapshot["shots"]) == 2
    assert storage.counts(IMPLICIT_USER_ID) == {"clubs": 1, "sessions": 1, "shots": 2}
