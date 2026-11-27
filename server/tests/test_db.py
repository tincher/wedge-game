import sqlite3

from server.db import Storage


def make_batch(*, club_name: str = "SW") -> dict:
    return {
        "clubs": [
            {
                "id": "club-1",
                "name": club_name,
                "minDistance": 60,
                "maxDistance": 110,
                "unit": "yd",
            }
        ],
        "sessions": [
            {
                "id": "session-1",
                "clubId": "club-1",
                "clubName": club_name,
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
                "clubName": club_name,
                "targetDistance": 80,
                "actualDistance": 76,
                "unit": "yd",
                "mode": "carry",
                "createdAt": f"2026-11-27T10:0{index}:00.000Z",
            }
            for index in range(1, 11)
        ],
    }


def test_init_schema_creates_tables_and_tolerance_columns(tmp_path) -> None:
    db_path = tmp_path / "nested" / "wedge.db"
    storage = Storage(db_path)
    storage.init_schema()

    assert db_path.exists()
    with sqlite3.connect(db_path) as connection:
        tables = {
            row[0]
            for row in connection.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table'"
            )
        }
        assert {"clubs", "sessions", "shots"} <= tables

        session_columns = {
            row[1] for row in connection.execute("PRAGMA table_info(sessions)")
        }
        assert {"tolerance_mode", "tolerance", "tolerance_unit"} <= session_columns


def test_store_batch_is_idempotent_and_upserts_clubs(tmp_path) -> None:
    storage = Storage(tmp_path / "wedge.db")
    storage.init_schema()

    batch = make_batch()
    first = storage.store_batch(
        clubs=batch["clubs"], sessions=batch["sessions"], shots=batch["shots"]
    )
    assert first == {
        "ackedClubIds": ["club-1"],
        "ackedSessionIds": ["session-1"],
        "ackedShotIds": [f"shot-{index}" for index in range(1, 11)],
    }
    assert storage.counts() == {"clubs": 1, "sessions": 1, "shots": 10}

    second = storage.store_batch(
        clubs=batch["clubs"], sessions=batch["sessions"], shots=batch["shots"]
    )
    assert second == first
    assert storage.counts() == {"clubs": 1, "sessions": 1, "shots": 10}

    # A renamed club updates master data without touching historical shots.
    storage.store_batch(
        clubs=[{**batch["clubs"][0], "name": "GW", "maxDistance": 120}],
        sessions=[],
        shots=[],
    )
    clubs = storage.all_clubs()
    assert clubs[0]["name"] == "GW"
    assert clubs[0]["max_distance"] == 120
    assert storage.all_shots()[0]["club_name"] == "SW"
    assert storage.counts()["shots"] == 10


def test_queries_return_persisted_sessions_and_shots(tmp_path) -> None:
    db_path = tmp_path / "wedge.db"
    storage = Storage(db_path)
    storage.init_schema()
    batch = make_batch()
    storage.store_batch(
        clubs=batch["clubs"], sessions=batch["sessions"], shots=batch["shots"]
    )

    session = storage.get_session("session-1")
    assert session is not None
    assert session["tolerance_mode"] == "percent"
    assert session["tolerance"] == 10
    assert session["tolerance_unit"] == "yd"

    assert len(storage.all_sessions()) == 1
    assert len(storage.all_shots()) == 10
    assert len(storage.all_shots("session-1")) == 10
    assert storage.all_shots("other") == []

    # New Storage instance = "server restart": data persists.
    reopened = Storage(db_path)
    assert reopened.counts() == {"clubs": 1, "sessions": 1, "shots": 10}
