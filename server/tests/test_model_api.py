"""User-scoped model download: ``GET /api/model/{club_id}`` and ``GET /api/models``.

The endpoints resolve the user through ``require_user`` exactly like sync,
export and restore; the registry lookup is user-scoped, so a club id of another
account answers 404 just like an untrained club and never leaks a model.
"""

from __future__ import annotations

import json
import logging
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from server.api import auth, create_app
from server.auth.tokens import issue_session
from server.db import IMPLICIT_USER_ID, Storage
from server.messages import MESSAGES
from server.training import pipeline
from training_support import carry_pattern, seed_club

SECRET = "model-secret"


def login(store: Storage, email: str) -> tuple[dict, str]:
    user, _created = store.get_or_create_user(email)
    token, _expires = issue_session(store, user["id"], ttl_days=30)
    return user, token


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def train(
    store: Storage,
    user: dict,
    *,
    models_dir: Path,
    club_id: str = "club-1",
    club_name: str = "SW",
    generated_at: str | None = None,
) -> Path:
    return pipeline.train_user(
        store,
        user_id=user["id"],
        email=user["email"],
        models_dir=models_dir,
        generated_at=generated_at,
    ).clubs[0].model_path


def test_model_endpoint_serves_the_trained_model(multi_client, storage, tmp_path) -> None:
    alice, token = login(storage, "alice@example.com")
    seed_club(
        storage,
        user_id=alice["id"],
        club_id="club-1",
        club_name="SW",
        shots=[(80, 60)] * 15 + [(90, 89)] * 15,
    )
    train(storage, alice, models_dir=tmp_path / "models")
    entry = storage.get_model("club-1", user_id=alice["id"])

    response = multi_client.get("/api/model/club-1", headers=bearer(token))

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/json"
    model = response.json()
    assert model == json.loads(Path(entry["path"]).read_text(encoding="utf-8"))
    assert model["club_id"] == "club-1"
    assert model["unit"] == "m"
    assert model["sample_count"] == 30
    assert model["weights"]


def test_model_endpoint_404_without_a_model(multi_client, storage) -> None:
    _alice, token = login(storage, "alice@example.com")

    response = multi_client.get("/api/model/club-1", headers=bearer(token))

    assert response.status_code == 404
    assert response.json() == {
        "detail": MESSAGES["model_not_found"].format(club="club-1")
    }


@pytest.mark.parametrize("language", ["de-DE", "en-US"])
def test_model_404_detail_is_english_for_every_request(
    multi_client, storage, language
) -> None:
    _alice, token = login(storage, "alice@example.com")

    response = multi_client.get(
        "/api/model/club-1", headers={**bearer(token), "Accept-Language": language}
    )

    assert response.status_code == 404
    assert response.json() == {
        "detail": MESSAGES["model_not_found"].format(club="club-1")
    }


def test_model_endpoint_404_when_the_file_disappeared(
    multi_client, storage, tmp_path, caplog
) -> None:
    alice, token = login(storage, "alice@example.com")
    seed_club(
        storage,
        user_id=alice["id"],
        club_id="club-1",
        club_name="SW",
        shots=carry_pattern(30, 80, 78),
    )
    path = train(storage, alice, models_dir=tmp_path / "models")
    path.unlink()

    with caplog.at_level(logging.WARNING):
        response = multi_client.get("/api/model/club-1", headers=bearer(token))

    assert response.status_code == 404
    assert response.json() == {
        "detail": MESSAGES["model_not_found"].format(club="club-1")
    }
    assert any("unreadable" in record.getMessage() for record in caplog.records)


def test_models_overview_is_empty_without_training(multi_client, storage) -> None:
    _alice, token = login(storage, "alice@example.com")

    response = multi_client.get("/api/models", headers=bearer(token))

    assert response.status_code == 200
    assert response.json() == []


def test_models_overview_lists_every_trained_club(multi_client, storage, tmp_path) -> None:
    alice, token = login(storage, "alice@example.com")
    seed_club(
        storage,
        user_id=alice["id"],
        club_id="club-1",
        club_name="SW",
        shots=carry_pattern(30, 80, 78),
    )
    seed_club(
        storage,
        user_id=alice["id"],
        club_id="club-2",
        club_name="7 iron",
        shots=carry_pattern(32, 90, 88),
    )
    train(storage, alice, models_dir=tmp_path / "models")

    response = multi_client.get("/api/models", headers=bearer(token))

    assert response.status_code == 200
    entries = response.json()
    assert [entry["club_name"] for entry in entries] == ["7 iron", "SW"]
    for entry in entries:
        assert set(entry) == {"club_id", "club_name", "generated_at", "sample_count"}
    by_club = {entry["club_id"]: entry for entry in entries}
    assert by_club["club-1"]["sample_count"] == 30
    assert by_club["club-2"]["sample_count"] == 32
    registry = storage.get_model("club-1", user_id=alice["id"])
    assert by_club["club-1"]["generated_at"] == registry["generated_at"]


def test_retraining_is_visible_without_a_restart(
    multi_client, storage, tmp_path
) -> None:
    alice, token = login(storage, "alice@example.com")
    seed_club(
        storage,
        user_id=alice["id"],
        club_id="club-1",
        club_name="SW",
        shots=carry_pattern(30, 80, 78),
    )
    train(
        storage,
        alice,
        models_dir=tmp_path / "models",
        generated_at="2026-12-01T10:00:00+00:00",
    )
    before = multi_client.get("/api/model/club-1", headers=bearer(token)).json()
    assert before["sample_count"] == 30

    # More shots arrive, then the next training run happens - the same app
    # instance serves the new model, no restart and no cache flush.
    seed_club(
        storage,
        user_id=alice["id"],
        club_id="club-1",
        club_name="SW",
        shots=carry_pattern(10, 70, 69),
        session_id="club-1-second-session",
        shot_id_prefix="second-",
    )
    train(
        storage,
        alice,
        models_dir=tmp_path / "models",
        generated_at="2026-12-02T10:00:00+00:00",
    )

    after = multi_client.get("/api/model/club-1", headers=bearer(token)).json()

    assert after["generated_at"] == "2026-12-02T10:00:00+00:00"
    assert after["generated_at"] > before["generated_at"]
    assert after["sample_count"] == 40
    assert after["weights"] != before["weights"]
    overview = multi_client.get("/api/models", headers=bearer(token)).json()
    assert overview[0]["generated_at"] == after["generated_at"]
    assert overview[0]["sample_count"] == 40


def test_models_are_isolated_between_users(multi_client, storage, tmp_path) -> None:
    alice, alice_token = login(storage, "alice@example.com")
    bob, bob_token = login(storage, "bob@example.com")
    seed_club(
        storage,
        user_id=alice["id"],
        club_id="shared",
        club_name="SW",
        shots=carry_pattern(30, 80, 78),
    )
    seed_club(
        storage,
        user_id=alice["id"],
        club_id="alice-only",
        club_name="7 iron",
        shots=carry_pattern(30, 90, 88),
    )
    seed_club(
        storage,
        user_id=bob["id"],
        club_id="shared",
        club_name="SW",
        shots=carry_pattern(40, 60, 58),
    )
    train(
        storage,
        alice,
        models_dir=tmp_path / "models",
        generated_at="2026-12-01T10:00:00+00:00",
    )
    train(
        storage,
        bob,
        models_dir=tmp_path / "models",
        generated_at="2026-12-02T10:00:00+00:00",
    )

    alice_shared = multi_client.get("/api/model/shared", headers=bearer(alice_token))
    bob_shared = multi_client.get("/api/model/shared", headers=bearer(bob_token))

    assert alice_shared.status_code == 200
    assert bob_shared.status_code == 200
    # Same club id, two different models: each user gets their own training.
    assert alice_shared.json()["sample_count"] == 30
    assert bob_shared.json()["sample_count"] == 40
    assert alice_shared.json()["generated_at"] != bob_shared.json()["generated_at"]

    # A club only Alice trained is unknown to Bob.
    foreign = multi_client.get("/api/model/alice-only", headers=bearer(bob_token))
    assert foreign.status_code == 404
    assert foreign.json() == {
        "detail": MESSAGES["model_not_found"].format(club="alice-only")
    }

    assert [entry["club_id"] for entry in multi_client.get(
        "/api/models", headers=bearer(bob_token)
    ).json()] == ["shared"]
    assert {entry["club_id"] for entry in multi_client.get(
        "/api/models", headers=bearer(alice_token)
    ).json()} == {"shared", "alice-only"}


@pytest.mark.parametrize("path", ["/api/model/club-1", "/api/models"])
def test_model_endpoints_require_a_token(multi_client, path) -> None:
    assert multi_client.get(path).status_code == 401
    assert multi_client.get(path, headers=bearer("bogus")).status_code == 401


def test_single_mode_serves_the_implicit_users_model(storage, monkeypatch, tmp_path) -> None:
    monkeypatch.setattr(auth, "get_sync_secret", lambda: SECRET)
    client = TestClient(create_app(storage=storage))
    seed_club(
        storage,
        user_id=IMPLICIT_USER_ID,
        club_id="club-1",
        club_name="SW",
        shots=carry_pattern(30, 80, 78),
    )
    pipeline.train_user(
        storage,
        user_id=IMPLICIT_USER_ID,
        email="implicit@invalid",
        models_dir=tmp_path / "models",
    )

    model = client.get("/api/model/club-1", headers=bearer(SECRET))
    overview = client.get("/api/models", headers=bearer(SECRET))

    assert model.status_code == 200
    assert model.json()["club_id"] == "club-1"
    assert [entry["club_id"] for entry in overview.json()] == ["club-1"]
