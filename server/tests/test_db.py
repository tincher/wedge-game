import sqlite3

from server.db import IMPLICIT_USER_EMAIL, IMPLICIT_USER_ID, Storage

# The schema of the release before ``multi-user-identity``: no user_id columns
# and no identity tables. A database in this shape must open unchanged.
LEGACY_SCHEMA = """
CREATE TABLE clubs (
    id TEXT PRIMARY KEY,
    name TEXT,
    min_distance REAL,
    max_distance REAL,
    unit TEXT,
    updated_at TEXT
);
CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    club_id TEXT,
    club_name TEXT,
    mode TEXT,
    range_min REAL,
    range_max REAL,
    unit TEXT,
    tolerance_mode TEXT,
    tolerance REAL,
    tolerance_unit TEXT,
    started_at TEXT,
    ended_at TEXT,
    received_at TEXT
);
CREATE TABLE shots (
    id TEXT PRIMARY KEY,
    session_id TEXT,
    club_id TEXT,
    club_name TEXT,
    target_distance REAL,
    actual_distance REAL,
    unit TEXT,
    mode TEXT,
    created_at TEXT,
    received_at TEXT
);
"""


def make_legacy_database(db_path) -> None:
    """Write a pre-change database with one club, session and shot."""

    db_path.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(db_path) as connection:
        connection.executescript(LEGACY_SCHEMA)
        connection.execute(
            "INSERT INTO clubs VALUES ('club-1', 'SW', 60, 110, 'yd', '2026-11-27T09:00:00+00:00')"
        )
        connection.execute(
            "INSERT INTO sessions VALUES ("
            "'session-1', 'club-1', 'SW', 'carry', 60, 110, 'yd', 'percent', 10, 'yd',"
            " '2026-11-27T10:00:00.000Z', '2026-11-27T10:30:00.000Z',"
            " '2026-11-27T10:31:00+00:00')"
        )
        connection.execute(
            "INSERT INTO shots VALUES ("
            "'shot-1', 'session-1', 'club-1', 'SW', 80, 76, 'yd', 'carry',"
            " '2026-11-27T10:01:00.000Z', '2026-11-27T10:31:00+00:00')"
        )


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
        assert {"users", "auth_sessions", "credentials", "magic_link_codes"} <= tables
        # training-pipeline creates its registry at startup as well.
        assert "models" in tables

        session_columns = {
            row[1] for row in connection.execute("PRAGMA table_info(sessions)")
        }
        assert {"tolerance_mode", "tolerance", "tolerance_unit"} <= session_columns

        model_columns = {
            row[1] for row in connection.execute("PRAGMA table_info(models)")
        }
        assert {
            "user_id",
            "club_id",
            "club_name",
            "path",
            "generated_at",
            "sample_count",
            "threshold",
            "epsilon",
            "format",
        } <= model_columns

        for table in ("clubs", "sessions", "shots"):
            columns = {
                row[1] for row in connection.execute(f"PRAGMA table_info({table})")
            }
            assert "user_id" in columns, table


def test_init_schema_creates_the_implicit_user(tmp_path) -> None:
    db_path = tmp_path / "wedge.db"
    Storage(db_path).init_schema()

    with sqlite3.connect(db_path) as connection:
        rows = connection.execute(
            "SELECT id, email FROM users WHERE id = ?", (IMPLICIT_USER_ID,)
        ).fetchall()

    assert rows == [(IMPLICIT_USER_ID, IMPLICIT_USER_EMAIL)]


def test_init_schema_is_idempotent(tmp_path) -> None:
    db_path = tmp_path / "wedge.db"
    storage = Storage(db_path)
    storage.init_schema()
    storage.init_schema()

    with sqlite3.connect(db_path) as connection:
        users = connection.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    assert users == 1


def test_existing_single_mode_database_opens_with_user_columns_and_keeps_data(
    tmp_path,
) -> None:
    db_path = tmp_path / "legacy" / "wedge.db"
    make_legacy_database(db_path)

    storage = Storage(db_path)
    storage.init_schema()

    # The old rows survive and are attributed to the implicit user – no
    # sentinel value, no data loss, no manual backfill.
    assert storage.counts() == {"clubs": 1, "sessions": 1, "shots": 1}
    assert storage.counts(IMPLICIT_USER_ID) == {"clubs": 1, "sessions": 1, "shots": 1}
    assert storage.get_user(IMPLICIT_USER_ID)["email"] == IMPLICIT_USER_EMAIL
    # A pre-training-pipeline database gains the (empty) model registry.
    assert storage.models_for_user(IMPLICIT_USER_ID) == []

    with sqlite3.connect(db_path) as connection:
        for table in ("clubs", "sessions", "shots"):
            owner = connection.execute(
                f"SELECT DISTINCT user_id FROM {table}"
            ).fetchall()
            assert owner == [(IMPLICIT_USER_ID,)], table
        session = connection.execute(
            "SELECT tolerance_mode, tolerance, ended_at FROM sessions"
        ).fetchone()
        assert session == ("percent", 10, "2026-11-27T10:30:00.000Z")

    # The migrated database keeps working: a new sync batch lands and reads back.
    batch = make_batch()
    storage.store_batch(
        user_id=IMPLICIT_USER_ID,
        clubs=batch["clubs"], sessions=batch["sessions"], shots=batch["shots"]
    )
    assert storage.get_session("session-1", user_id=IMPLICIT_USER_ID)["club_name"] == "SW"
    # `shot-1` already existed in the legacy database; the other nine are new.
    assert storage.counts()["shots"] == 10
    # The export join (user-scoped) still finds the legacy session.
    exported = storage.export_shots(user_id=IMPLICIT_USER_ID)
    assert len(exported) == 10
    assert {row["session_club_name"] for row in exported} == {"SW"}


def test_legacy_database_keeps_working_on_a_second_server_start(tmp_path) -> None:
    db_path = tmp_path / "legacy" / "wedge.db"
    make_legacy_database(db_path)
    Storage(db_path).init_schema()

    reopened = Storage(db_path)
    reopened.init_schema()

    assert reopened.counts() == {"clubs": 1, "sessions": 1, "shots": 1}
    assert reopened.get_session("session-1", user_id=IMPLICIT_USER_ID)["id"] == "session-1"


def test_store_batch_is_idempotent_and_upserts_clubs(tmp_path) -> None:
    storage = Storage(tmp_path / "wedge.db")
    storage.init_schema()

    batch = make_batch()
    first = storage.store_batch(
        user_id=IMPLICIT_USER_ID,
        clubs=batch["clubs"], sessions=batch["sessions"], shots=batch["shots"]
    )
    assert first == {
        "ackedClubIds": ["club-1"],
        "ackedSessionIds": ["session-1"],
        "ackedShotIds": [f"shot-{index}" for index in range(1, 11)],
    }
    assert storage.counts() == {"clubs": 1, "sessions": 1, "shots": 10}

    second = storage.store_batch(
        user_id=IMPLICIT_USER_ID,
        clubs=batch["clubs"], sessions=batch["sessions"], shots=batch["shots"]
    )
    assert second == first
    assert storage.counts() == {"clubs": 1, "sessions": 1, "shots": 10}

    # A renamed club updates master data without touching historical shots.
    storage.store_batch(
        user_id=IMPLICIT_USER_ID,
        clubs=[{**batch["clubs"][0], "name": "GW", "maxDistance": 120}],
        sessions=[],
        shots=[],
    )
    clubs = storage.all_clubs()
    assert clubs[0]["name"] == "GW"
    assert clubs[0]["max_distance"] == 120
    assert storage.all_shots()[0]["club_name"] == "SW"
    assert storage.counts()["shots"] == 10


def test_session_upsert_fills_late_ended_at_and_never_erases_it(tmp_path) -> None:
    storage = Storage(tmp_path / "wedge.db")
    storage.init_schema()

    batch = make_batch()
    open_session = {**batch["sessions"][0], "endedAt": None}

    # The session was synced while still open.
    storage.store_batch(user_id=IMPLICIT_USER_ID, clubs=[], sessions=[open_session], shots=[])
    assert storage.get_session("session-1", user_id=IMPLICIT_USER_ID)["ended_at"] is None

    # A later batch carries the late end. Other fields in that batch (a renamed
    # club) must not overwrite the stored session.
    late_end = "2026-11-28T09:00:00.000Z"
    storage.store_batch(
        user_id=IMPLICIT_USER_ID,
        clubs=[],
        sessions=[{**open_session, "clubName": "GW", "endedAt": late_end}],
        shots=[],
    )
    session = storage.get_session("session-1", user_id=IMPLICIT_USER_ID)
    assert session["ended_at"] == late_end
    assert session["club_name"] == "SW"
    assert session["mode"] == "carry"
    assert session["tolerance"] == 10
    assert storage.counts()["sessions"] == 1

    # A later batch without endedAt does not erase the stored end.
    storage.store_batch(user_id=IMPLICIT_USER_ID, clubs=[], sessions=[{**open_session, "endedAt": None}], shots=[])
    assert storage.get_session("session-1", user_id=IMPLICIT_USER_ID)["ended_at"] == late_end


def test_queries_return_persisted_sessions_and_shots(tmp_path) -> None:
    db_path = tmp_path / "wedge.db"
    storage = Storage(db_path)
    storage.init_schema()
    batch = make_batch()
    storage.store_batch(
        user_id=IMPLICIT_USER_ID,
        clubs=batch["clubs"], sessions=batch["sessions"], shots=batch["shots"]
    )

    session = storage.get_session("session-1", user_id=IMPLICIT_USER_ID)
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
