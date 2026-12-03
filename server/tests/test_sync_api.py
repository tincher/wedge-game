import pytest
from fastapi.testclient import TestClient

from server.api import create_app
from server.api import auth
from server.db import IMPLICIT_USER_ID, Storage
from server.messages import MESSAGES

SECRET = "test-secret"

# `Accept-Language` is deliberately ignored: the detail text is English for all.
LANGUAGE_HEADERS = [
    pytest.param({"Accept-Language": "de-DE"}, id="de"),
    pytest.param({"Accept-Language": "en-US"}, id="en"),
    pytest.param({}, id="no-header"),
]


@pytest.fixture
def storage(tmp_path) -> Storage:
    store = Storage(tmp_path / "wedge.db")
    store.init_schema()
    return store


@pytest.fixture
def client(storage, monkeypatch) -> TestClient:
    monkeypatch.setattr(auth, "get_sync_secret", lambda: SECRET)
    return TestClient(create_app(storage=storage))


def batch():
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
                "id": "session-1",
                "clubId": "club-1",
                "clubName": "SW",
                "mode": "carry",
                "rangeMin": 60,
                "rangeMax": 110,
                "unit": "yd",
                "toleranceMode": "percent",
                "tolerance": 10,
                "toleranceUnit": "yd",
                "startedAt": "2026-11-27T10:00:00.000Z",
                "endedAt": "2026-11-27T10:30:00.000Z",
            }
        ],
        "shots": [
            {
                "id": f"shot-{index}",
                "sessionId": "session-1",
                "clubId": "club-1",
                "clubName": "SW",
                "targetDistance": 80,
                "actualDistance": 76,
                "unit": "yd",
                "mode": "carry",
                "createdAt": f"2026-11-27T10:0{index}:00.000Z",
            }
            for index in range(1, 11)
        ],
    }


def auth_headers(secret: str = SECRET) -> dict[str, str]:
    return {"Authorization": f"Bearer {secret}"}


def test_sync_stores_batch_and_returns_all_acks(client, storage) -> None:
    response = client.post("/api/sync", json=batch(), headers=auth_headers())

    assert response.status_code == 200
    assert response.json() == {
        "ackedClubIds": ["club-1"],
        "ackedSessionIds": ["session-1"],
        "ackedShotIds": [f"shot-{index}" for index in range(1, 11)],
    }
    assert storage.counts() == {"clubs": 1, "sessions": 1, "shots": 10}

    session = storage.get_session("session-1", user_id=IMPLICIT_USER_ID)
    assert session["tolerance_mode"] == "percent"
    assert session["tolerance"] == 10
    assert session["tolerance_unit"] == "yd"


def test_duplicate_batch_creates_no_duplicates(client, storage) -> None:
    first = client.post("/api/sync", json=batch(), headers=auth_headers())
    second = client.post("/api/sync", json=batch(), headers=auth_headers())

    assert first.status_code == 200
    assert second.status_code == 200
    assert second.json() == first.json()
    assert storage.counts() == {"clubs": 1, "sessions": 1, "shots": 10}


def test_invalid_shot_rejects_whole_batch(client, storage) -> None:
    payload = batch()
    del payload["shots"][3]["actualDistance"]

    response = client.post("/api/sync", json=payload, headers=auth_headers())

    assert response.status_code == 422
    assert response.json()["detail"]
    assert storage.counts() == {"clubs": 0, "sessions": 0, "shots": 0}


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer wrong"}])
def test_sync_requires_correct_bearer_secret(client, storage, headers) -> None:
    response = client.post("/api/sync", json=batch(), headers=headers)

    assert response.status_code == 401
    assert storage.counts() == {"clubs": 0, "sessions": 0, "shots": 0}


@pytest.mark.parametrize("language_headers", LANGUAGE_HEADERS)
@pytest.mark.parametrize(
    "headers, key",
    [
        pytest.param({}, "sync_missing_secret", id="missing-secret"),
        pytest.param({"Authorization": "Basic abc"}, "sync_missing_secret", id="wrong-scheme"),
        pytest.param({"Authorization": "Bearer wrong"}, "sync_wrong_secret", id="wrong-secret"),
    ],
)
def test_sync_401_detail_is_english_for_every_request(
    client, storage, language_headers, headers, key
) -> None:
    response = client.post("/api/sync", json=batch(), headers={**headers, **language_headers})

    assert response.status_code == 401
    # Status, header and text are identical regardless of Accept-Language.
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.json() == {"detail": MESSAGES[key]}
    assert storage.counts() == {"clubs": 0, "sessions": 0, "shots": 0}


@pytest.mark.parametrize("language_headers", LANGUAGE_HEADERS)
def test_sync_not_configured_401_detail_is_english(
    storage, monkeypatch, language_headers
) -> None:
    monkeypatch.setattr(auth, "get_sync_secret", lambda: None)
    client = TestClient(create_app(storage=storage))

    response = client.post("/api/sync", json=batch(), headers={**auth_headers(), **language_headers})

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.json() == {"detail": MESSAGES["sync_not_configured"]}
    assert storage.counts() == {"clubs": 0, "sessions": 0, "shots": 0}


def test_sync_fails_closed_without_configured_secret(storage, monkeypatch) -> None:
    monkeypatch.setattr(auth, "get_sync_secret", lambda: None)
    client = TestClient(create_app(storage=storage))

    response = client.post("/api/sync", json=batch(), headers=auth_headers())

    assert response.status_code == 401
    assert storage.counts() == {"clubs": 0, "sessions": 0, "shots": 0}


def test_health_stays_open_without_secret(storage, monkeypatch) -> None:
    monkeypatch.setattr(auth, "get_sync_secret", lambda: None)
    client = TestClient(create_app(storage=storage))

    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
