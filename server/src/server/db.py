"""SQLite storage layer for the Wedge Game server.

The layer owns the schema and every SQL statement so a later switch (for
example to Postgres) only affects this module. The standard-library ``sqlite3``
module is sufficient; there is deliberately no ORM.

The schema comes from ``design.md`` (change ``server-sync``) and is created via
``CREATE TABLE IF NOT EXISTS`` at startup. Client-generated IDs are primary
keys; shots are stored idempotently with ``INSERT OR IGNORE``, sessions via
upsert (a late ``ended_at`` overwrites ``null`` but never erases a stored end),
and clubs via updating upsert.
"""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable

SCHEMA = """
CREATE TABLE IF NOT EXISTS clubs (
    id TEXT PRIMARY KEY,
    name TEXT,
    min_distance REAL,
    max_distance REAL,
    unit TEXT,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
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

CREATE TABLE IF NOT EXISTS shots (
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

CREATE INDEX IF NOT EXISTS shots_by_session ON shots (session_id);
CREATE INDEX IF NOT EXISTS sessions_by_started_at ON sessions (started_at);
"""

# Export query without the optional session filter or ordering; both are
# appended per call so the SQL itself stays in one place.
_EXPORT_SHOTS_SELECT = """
    SELECT
        sh.session_id AS session_id,
        sh.club_name AS shot_club_name,
        sh.target_distance AS target_distance,
        sh.actual_distance AS actual_distance,
        sh.unit AS shot_unit,
        sh.mode AS shot_mode,
        sh.created_at AS created_at,
        se.club_name AS session_club_name,
        se.mode AS session_mode,
        se.range_min AS range_min,
        se.range_max AS range_max,
        se.unit AS session_unit,
        se.tolerance_mode AS tolerance_mode,
        se.tolerance AS tolerance,
        se.tolerance_unit AS tolerance_unit,
        se.started_at AS started_at,
        se.ended_at AS ended_at
    FROM shots sh
    JOIN sessions se ON se.id = sh.session_id
"""

_EXPORT_SHOTS_ORDER = " ORDER BY se.started_at DESC, sh.created_at ASC, sh.id ASC"


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


class Storage:
    """Thin, replaceable persistence layer over a SQLite file."""

    def __init__(self, db_path: str | Path) -> None:
        self.db_path = Path(db_path)

    def init_schema(self) -> None:
        with self._connect() as connection:
            connection.executescript(SCHEMA)

    def store_batch(
        self,
        *,
        clubs: Iterable[dict[str, Any]],
        sessions: Iterable[dict[str, Any]],
        shots: Iterable[dict[str, Any]],
    ) -> dict[str, list[str]]:
        """Store one validated sync batch in a single transaction.

        Returns the ACK lists with the IDs of every record in the batch.
        Sessions and shots are idempotent (client IDs are primary keys); clubs
        are upserts so renamed clubs refresh their master data without touching
        historical sessions or shots. A session may already be stored while it
        was still open: a later batch fills in its ``ended_at`` without
        overwriting any other stored field or erasing an existing end.
        """

        clubs = list(clubs)
        sessions = list(sessions)
        shots = list(shots)
        received_at = _now()

        with self._connect() as connection:
            for club in clubs:
                _upsert_club(connection, club, received_at)
            for session in sessions:
                _upsert_session(connection, session, received_at)
            for shot in shots:
                _insert_shot(connection, shot, received_at)

        return {
            "ackedClubIds": [club["id"] for club in clubs],
            "ackedSessionIds": [session["id"] for session in sessions],
            "ackedShotIds": [shot["id"] for shot in shots],
        }

    # --- Queries (basis for server-csv-export) -----------------------------

    def all_clubs(self) -> list[dict[str, Any]]:
        with self._connect() as connection:
            rows = connection.execute("SELECT * FROM clubs ORDER BY name").fetchall()
        return [dict(row) for row in rows]

    def all_sessions(self) -> list[dict[str, Any]]:
        with self._connect() as connection:
            rows = connection.execute(
                "SELECT * FROM sessions ORDER BY started_at"
            ).fetchall()
        return [dict(row) for row in rows]

    def get_session(self, session_id: str) -> dict[str, Any] | None:
        with self._connect() as connection:
            row = connection.execute(
                "SELECT * FROM sessions WHERE id = ?", (session_id,)
            ).fetchone()
        return dict(row) if row else None

    def all_shots(self, session_id: str | None = None) -> list[dict[str, Any]]:
        with self._connect() as connection:
            if session_id is None:
                rows = connection.execute(
                    "SELECT * FROM shots ORDER BY created_at"
                ).fetchall()
            else:
                rows = connection.execute(
                    "SELECT * FROM shots WHERE session_id = ? ORDER BY created_at",
                    (session_id,),
                ).fetchall()
        return [dict(row) for row in rows]

    def export_shots(self, session_id: str | None = None) -> list[dict[str, Any]]:
        """Shots joined with their session context for the CSV export.

        Sessions are ordered newest first, shots by ``created_at``; ``id`` is
        the deterministic tie-breaker for identical timestamps. A shot whose
        session is missing is not exportable (INNER JOIN): the export is built
        per session, exactly like the app's all-export.
        """

        query = _EXPORT_SHOTS_SELECT
        params: tuple[Any, ...] = ()
        if session_id is not None:
            query += " WHERE sh.session_id = ?"
            params = (session_id,)
        query += _EXPORT_SHOTS_ORDER

        with self._connect() as connection:
            rows = connection.execute(query, params).fetchall()
        return [dict(row) for row in rows]

    def counts(self) -> dict[str, int]:
        with self._connect() as connection:
            return {
                table: connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
                for table in ("clubs", "sessions", "shots")
            }

    # --- Internals ---------------------------------------------------------

    def _connect(self) -> sqlite3.Connection:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        connection = sqlite3.connect(self.db_path)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        return connection


def _upsert_club(
    connection: sqlite3.Connection, club: dict[str, Any], received_at: str
) -> None:
    """Insert or refresh one club's master data."""

    connection.execute(
        """
        INSERT INTO clubs (id, name, min_distance, max_distance, unit, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            min_distance = excluded.min_distance,
            max_distance = excluded.max_distance,
            unit = excluded.unit,
            updated_at = excluded.updated_at
        """,
        (
            club["id"],
            club["name"],
            club["minDistance"],
            club["maxDistance"],
            club["unit"],
            received_at,
        ),
    )


def _upsert_session(
    connection: sqlite3.Connection, session: dict[str, Any], received_at: str
) -> None:
    """Insert one session or fill in a late ``ended_at`` without other changes."""

    connection.execute(
        """
        INSERT INTO sessions (
            id, club_id, club_name, mode, range_min, range_max, unit,
            tolerance_mode, tolerance, tolerance_unit, started_at,
            ended_at, received_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            ended_at = COALESCE(excluded.ended_at, sessions.ended_at)
        """,
        (
            session["id"],
            session.get("clubId"),
            session.get("clubName"),
            session.get("mode"),
            session.get("rangeMin"),
            session.get("rangeMax"),
            session.get("unit"),
            session.get("toleranceMode"),
            session.get("tolerance"),
            session.get("toleranceUnit"),
            session.get("startedAt"),
            session.get("endedAt"),
            received_at,
        ),
    )


def _insert_shot(
    connection: sqlite3.Connection, shot: dict[str, Any], received_at: str
) -> None:
    """Insert one shot, ignoring an already stored client-generated ID."""

    connection.execute(
        """
        INSERT OR IGNORE INTO shots (
            id, session_id, club_id, club_name, target_distance,
            actual_distance, unit, mode, created_at, received_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            shot["id"],
            shot.get("sessionId"),
            shot.get("clubId"),
            shot.get("clubName"),
            shot.get("targetDistance"),
            shot.get("actualDistance"),
            shot.get("unit"),
            shot.get("mode"),
            shot.get("createdAt"),
            received_at,
        ),
    )
