"""User-scoped data: sync, export and single-session export never cross accounts.

The upserts for sessions and clubs are guarded by ``user_id``, so a foreign
record id in a batch cannot read or modify another user's row; the export join
also matches the owner, so a shot pointing at a foreign session leaks nothing.
"""

from __future__ import annotations

import csv
import io

import pytest
from fastapi.testclient import TestClient

from server.api import auth, create_app
from server.auth.tokens import issue_session
from server.db import IMPLICIT_USER_ID, Storage
from server.messages import MESSAGES

SECRET = "scoping-secret"


def login(store: Storage, email: str) -> tuple[dict, str]:
    user, _created = store.get_or_create_user(email)
    token, _expires = issue_session(store, user["id"], ttl_days=30)
    return user, token


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def payload(owner: str, *, session_id: str | None = None, started_at="2026-12-01T10:00:00.000Z") -> dict:
    """One club, one session and two shots for ``owner``."""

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
                "startedAt": started_at,
                "endedAt": started_at,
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


def rows(text: str) -> list[list[str]]:
    return list(csv.reader(io.StringIO(text)))[1:]


@pytest.fixture
def two_users(multi_client, storage):
    alice, alice_token = login(storage, "alice@example.com")
    bob, bob_token = login(storage, "bob@example.com")
    assert multi_client.post(
        "/api/sync", json=payload("alice"), headers=bearer(alice_token)
    ).status_code == 200
    assert multi_client.post(
        "/api/sync", json=payload("bob"), headers=bearer(bob_token)
    ).status_code == 200
    return (alice, alice_token), (bob, bob_token)


# --- Attribution ------------------------------------------------------------


def test_sync_is_attributed_to_the_user(multi_client, storage) -> None:
    alice, token = login(storage, "alice@example.com")

    response = multi_client.post(
        "/api/sync", json=payload("alice"), headers=bearer(token)
    )

    assert response.status_code == 200
    assert storage.counts(alice["id"]) == {"clubs": 1, "sessions": 1, "shots": 2}
    assert storage.counts(IMPLICIT_USER_ID) == {"clubs": 0, "sessions": 0, "shots": 0}
    stored = storage.get_session("alice-session", user_id=alice["id"])
    assert stored is not None


def test_export_returns_only_the_users_data(multi_client, two_users) -> None:
    (alice, alice_token), (bob, bob_token) = two_users

    alice_rows = rows(multi_client.get("/api/export", headers=bearer(alice_token)).text)
    bob_rows = rows(multi_client.get("/api/export", headers=bearer(bob_token)).text)

    assert [row[2] for row in alice_rows] == ["alice club"] * 2
    assert [row[2] for row in bob_rows] == ["bob club"] * 2
    assert len(alice_rows) == len(bob_rows) == 2


def test_foreign_session_is_404_and_reveals_nothing(multi_client, two_users) -> None:
    (_alice, _alice_token), (_bob, bob_token) = two_users

    response = multi_client.get(
        "/api/export?session=alice-session", headers=bearer(bob_token)
    )

    assert response.status_code == 404
    assert response.json() == {
        "detail": MESSAGES["session_not_found"].format(session="alice-session")
    }
    assert "alice club" not in response.text


def test_own_session_export_contains_only_that_session(multi_client, storage) -> None:
    alice, token = login(storage, "alice@example.com")
    multi_client.post(
        "/api/sync",
        json=payload("alice", session_id="alice-old", started_at="2026-11-30T10:00:00.000Z"),
        headers=bearer(token),
    )
    multi_client.post(
        "/api/sync", json=payload("alice", session_id="alice-new"), headers=bearer(token)
    )

    response = multi_client.get(
        "/api/export?session=alice-old", headers=bearer(token)
    )

    assert response.status_code == 200
    assert len(rows(response.text)) == 2
    assert {row[0] for row in rows(response.text)} == {"2026-11-30T10:00:00.000Z"}


# --- Foreign record ids -----------------------------------------------------


def test_foreign_session_and_club_ids_cannot_overwrite(multi_client, storage, two_users) -> None:
    (alice, _alice_token), (bob, bob_token) = two_users
    before_session = storage.get_session("alice-session", user_id=alice["id"])
    before_club = storage.all_clubs(alice["id"])[0]

    # B resubmits A's session and club id (rebranded, with a late end) and adds
    # one genuinely new session of its own.
    hijacked_session = {
        **payload("bob")["sessions"][0],
        "id": "alice-session",
        "clubName": "hijacked",
        "endedAt": "2030-01-01T00:00:00.000Z",
    }
    own_session = {**payload("bob")["sessions"][0], "id": "bob-second-session"}
    hijacked_club = {
        **payload("bob")["clubs"][0],
        "id": "alice-club",
        "name": "hijacked",
        "minDistance": 1,
        "maxDistance": 2,
    }

    response = multi_client.post(
        "/api/sync",
        json={
            "clubs": [hijacked_club],
            "sessions": [hijacked_session, own_session],
            "shots": [],
        },
        headers=bearer(bob_token),
    )

    assert response.status_code == 200
    # A's rows are untouched ...
    after_session = storage.get_session("alice-session", user_id=alice["id"])
    after_club = storage.all_clubs(alice["id"])[0]
    assert after_session == before_session
    assert after_club == before_club
    assert after_session["club_name"] == "alice club"
    assert after_session["ended_at"] == "2026-12-01T10:00:00.000Z"
    # ... and B's own new session is stored normally.
    assert storage.counts(alice["id"]) == {"clubs": 1, "sessions": 1, "shots": 2}
    assert storage.counts(bob["id"]) == {"clubs": 1, "sessions": 2, "shots": 2}
    assert storage.get_session("bob-second-session", user_id=bob["id"]) is not None


def test_shot_pointing_at_a_foreign_session_leaks_nothing(multi_client, storage, two_users) -> None:
    (alice, _alice_token), (_bob, bob_token) = two_users

    foreign_shot = {
        "id": "bob-shot-on-alice",
        "sessionId": "alice-session",
        "clubId": "alice-club",
        "clubName": "alice club",
        "targetDistance": 80,
        "actualDistance": 76,
        "unit": "yd",
        "mode": "carry",
        "createdAt": "2026-12-01T11:00:00.000Z",
    }
    response = multi_client.post(
        "/api/sync",
        json={"clubs": [], "sessions": [], "shots": [foreign_shot]},
        headers=bearer(bob_token),
    )

    assert response.status_code == 200
    bob_rows = rows(multi_client.get("/api/export", headers=bearer(bob_token)).text)
    alice_rows = rows(multi_client.get("/api/export", headers=bearer(_alice_token)).text)

    # The shot is B's, but its session belongs to A: the export join is
    # user-scoped, so A's session metadata never appears in B's CSV.
    assert len(bob_rows) == 2
    assert "alice club" not in multi_client.get(
        "/api/export", headers=bearer(bob_token)
    ).text
    assert len(alice_rows) == 2


def test_foreign_shot_id_does_not_overwrite(multi_client, storage, two_users) -> None:
    (alice, _alice_token), (_bob, bob_token) = two_users
    before = storage.all_shots(user_id=alice["id"])

    hijack = payload("bob")["shots"][0]
    hijack.update({"id": "alice-session-shot-1", "actualDistance": 999})
    response = multi_client.post(
        "/api/sync",
        json={"clubs": [], "sessions": [], "shots": [hijack]},
        headers=bearer(bob_token),
    )

    assert response.status_code == 200
    assert storage.all_shots(user_id=alice["id"]) == before


def test_single_mode_keeps_the_whole_pool_visible(storage, monkeypatch) -> None:
    monkeypatch.setattr(auth, "get_sync_secret", lambda: SECRET)
    client = TestClient(create_app(storage=storage))

    client.post("/api/sync", json=payload("implicit"), headers=bearer(SECRET))

    response = client.get("/api/export", headers=bearer(SECRET))
    assert response.status_code == 200
    assert len(rows(response.text)) == 2
    assert storage.counts(IMPLICIT_USER_ID) == {"clubs": 1, "sessions": 1, "shots": 2}
