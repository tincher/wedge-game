"""SQLite storage layer for the Wedge Game server.

The layer owns the schema and every SQL statement so a later switch (for
example to Postgres) only affects this module. The standard-library ``sqlite3``
module is sufficient; there is deliberately no ORM.

The schema comes from ``design.md`` (change ``server-sync``) and is extended by
``multi-user-identity`` with the identity tables (``users``, ``auth_sessions``,
``credentials``, ``magic_link_codes``) and a ``user_id`` column on every data
table, and by ``training-pipeline`` with the ``models`` registry (per user and
club). The schema is created via ``CREATE TABLE IF NOT EXISTS`` at startup and
an existing database is migrated in place (``ALTER TABLE … ADD COLUMN`` with the
implicit user as default), so all pre-existing rows belong to the implicit user.

Client-generated IDs are primary keys; shots are stored idempotently with
``INSERT OR IGNORE``, sessions via upsert (a late ``ended_at`` overwrites
``null`` but never erases a stored end), and clubs via updating upsert. Every
data statement is scoped to one user; the session and club upserts are guarded
by ``user_id`` so a foreign record ID cannot modify another user's row.
"""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable
from uuid import uuid4

# The implicit user owns all data in ``single`` mode and every pre-existing row
# after the upgrade. A fixed constant id keeps the migration a plain column
# default; the account cannot sign in because magic links are never sent to its
# reserved (``.invalid``) address.
IMPLICIT_USER_ID = "implicit"
IMPLICIT_USER_EMAIL = "implicit@invalid"

SCHEMA = f"""
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    created_at TEXT
);

CREATE TABLE IF NOT EXISTS auth_sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT,
    expires_at TEXT,
    revoked_at TEXT
);

CREATE TABLE IF NOT EXISTS credentials (
    credential_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    public_key TEXT NOT NULL,
    sign_count INTEGER NOT NULL DEFAULT 0,
    transports TEXT,
    created_at TEXT,
    last_used_at TEXT
);

CREATE TABLE IF NOT EXISTS magic_link_codes (
    code_hash TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    created_at TEXT,
    expires_at TEXT,
    used_at TEXT
);

CREATE TABLE IF NOT EXISTS clubs (
    id TEXT PRIMARY KEY,
    name TEXT,
    min_distance REAL,
    max_distance REAL,
    unit TEXT,
    updated_at TEXT,
    user_id TEXT NOT NULL DEFAULT '{IMPLICIT_USER_ID}'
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
    received_at TEXT,
    user_id TEXT NOT NULL DEFAULT '{IMPLICIT_USER_ID}'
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
    received_at TEXT,
    user_id TEXT NOT NULL DEFAULT '{IMPLICIT_USER_ID}'
);

-- Model registry (training-pipeline): the pointer to the current model file
-- per user and club. The path is an absolute file path; the model JSON itself
-- lives under server/models/ (gitignored).
CREATE TABLE IF NOT EXISTS models (
    user_id TEXT NOT NULL,
    club_id TEXT NOT NULL,
    club_name TEXT NOT NULL,
    path TEXT NOT NULL,
    generated_at TEXT NOT NULL,
    sample_count INTEGER NOT NULL,
    threshold REAL NOT NULL,
    epsilon REAL NOT NULL,
    format TEXT NOT NULL,
    PRIMARY KEY (user_id, club_id)
);
"""

# Created after the column migration: an old database does not have ``user_id``
# yet, so the indexes must not run before ``_add_user_id_columns``.
INDEXES = """
CREATE INDEX IF NOT EXISTS shots_by_session ON shots (session_id);
CREATE INDEX IF NOT EXISTS sessions_by_started_at ON sessions (started_at);
CREATE INDEX IF NOT EXISTS clubs_by_user ON clubs (user_id);
CREATE INDEX IF NOT EXISTS sessions_by_user ON sessions (user_id);
CREATE INDEX IF NOT EXISTS shots_by_user ON shots (user_id);
CREATE INDEX IF NOT EXISTS auth_sessions_by_user ON auth_sessions (user_id);
CREATE INDEX IF NOT EXISTS credentials_by_user ON credentials (user_id);
CREATE INDEX IF NOT EXISTS magic_link_codes_by_email ON magic_link_codes (email);
CREATE INDEX IF NOT EXISTS models_by_user ON models (user_id);
"""

# Tables that gained a ``user_id`` with ``multi-user-identity``.
_USER_SCOPED_TABLES = ("clubs", "sessions", "shots")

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
    JOIN sessions se ON se.id = sh.session_id AND se.user_id = sh.user_id
"""

_EXPORT_SHOTS_ORDER = " ORDER BY se.started_at DESC, sh.created_at ASC, sh.id ASC"


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


class Storage:
    """Thin, replaceable persistence layer over a SQLite file."""

    def __init__(self, db_path: str | Path) -> None:
        self.db_path = Path(db_path)

    def init_schema(self) -> None:
        """Create or migrate the schema and ensure the implicit user exists.

        Idempotent and safe on an existing database: missing tables are
        created, a missing ``user_id`` column is added with the implicit user as
        default (so old rows are attributed automatically, no data loss) and the
        implicit ``users`` row is inserted when absent.
        """

        with self._connect() as connection:
            connection.executescript(SCHEMA)
            _add_missing_user_id_columns(connection)
            connection.executescript(INDEXES)
            connection.execute(
                "INSERT OR IGNORE INTO users (id, email, created_at) VALUES (?, ?, ?)",
                (IMPLICIT_USER_ID, IMPLICIT_USER_EMAIL, _now()),
            )

    def store_batch(
        self,
        *,
        user_id: str,
        clubs: Iterable[dict[str, Any]],
        sessions: Iterable[dict[str, Any]],
        shots: Iterable[dict[str, Any]],
    ) -> dict[str, list[str]]:
        """Store one validated sync batch for ``user_id`` in one transaction.

        Returns the ACK lists with the IDs of every record in the batch.
        Sessions and shots are idempotent (client IDs are primary keys); clubs
        are upserts so renamed clubs refresh their master data without touching
        historical sessions or shots. A session may already be stored while it
        was still open: a later batch fills in its ``ended_at`` without
        overwriting any other stored field or erasing an existing end.

        Every record is written with the submitting user, and the club/session
        upserts only update a row of that same user – a foreign record ID in the
        batch is acknowledged but leaves the other user's row untouched.
        """

        clubs = list(clubs)
        sessions = list(sessions)
        shots = list(shots)
        received_at = _now()

        with self._connect() as connection:
            for club in clubs:
                _upsert_club(connection, club, received_at, user_id)
            for session in sessions:
                _upsert_session(connection, session, received_at, user_id)
            for shot in shots:
                _insert_shot(connection, shot, received_at, user_id)

        return {
            "ackedClubIds": [club["id"] for club in clubs],
            "ackedSessionIds": [session["id"] for session in sessions],
            "ackedShotIds": [shot["id"] for shot in shots],
        }

    # --- Queries (basis for server-csv-export) -----------------------------
    #
    # The API only ever calls these with the resolved user; ``None`` (whole pool)
    # exists for diagnostics and the migration tests.

    def all_clubs(self, user_id: str | None = None) -> list[dict[str, Any]]:
        with self._connect() as connection:
            rows = connection.execute(
                "SELECT * FROM clubs" + _user_filter("clubs", user_id) + " ORDER BY name",
                () if user_id is None else (user_id,),
            ).fetchall()
        return [dict(row) for row in rows]

    def all_sessions(self, user_id: str | None = None) -> list[dict[str, Any]]:
        with self._connect() as connection:
            rows = connection.execute(
                "SELECT * FROM sessions"
                + _user_filter("sessions", user_id)
                + " ORDER BY started_at",
                () if user_id is None else (user_id,),
            ).fetchall()
        return [dict(row) for row in rows]

    def get_session(self, session_id: str, *, user_id: str) -> dict[str, Any] | None:
        """The session of ``user_id``; a foreign or unknown ID is ``None``."""

        with self._connect() as connection:
            row = connection.execute(
                "SELECT * FROM sessions WHERE id = ? AND user_id = ?",
                (session_id, user_id),
            ).fetchone()
        return dict(row) if row else None

    def all_shots(
        self, session_id: str | None = None, user_id: str | None = None
    ) -> list[dict[str, Any]]:
        query = "SELECT * FROM shots"
        conditions: list[str] = []
        params: list[Any] = []
        if session_id is not None:
            conditions.append("session_id = ?")
            params.append(session_id)
        if user_id is not None:
            conditions.append("user_id = ?")
            params.append(user_id)
        if conditions:
            query += " WHERE " + " AND ".join(conditions)
        query += " ORDER BY created_at"

        with self._connect() as connection:
            rows = connection.execute(query, tuple(params)).fetchall()
        return [dict(row) for row in rows]

    def export_shots(
        self, session_id: str | None = None, *, user_id: str
    ) -> list[dict[str, Any]]:
        """The user's shots joined with their session context for the CSV export.

        Sessions are ordered newest first, shots by ``created_at``; ``id`` is
        the deterministic tie-breaker for identical timestamps. The join also
        matches ``user_id``, so a shot that points at a foreign session cannot
        leak that session's metadata. A shot whose own session is missing is not
        exportable (INNER JOIN): the export is built per session, exactly like
        the app's all-export.
        """

        query = _EXPORT_SHOTS_SELECT + " WHERE sh.user_id = ?"
        params: tuple[Any, ...] = (user_id,)
        if session_id is not None:
            query += " AND sh.session_id = ?"
            params += (session_id,)
        query += _EXPORT_SHOTS_ORDER

        with self._connect() as connection:
            rows = connection.execute(query, params).fetchall()
        return [dict(row) for row in rows]

    def counts(self, user_id: str | None = None) -> dict[str, int]:
        """Row counts per data table, optionally for one user.

        Introspection helper (tests, diagnostics); the API never calls it without
        a user.
        """

        with self._connect() as connection:
            return {
                table: connection.execute(
                    f"SELECT COUNT(*) FROM {table}" + _user_filter(table, user_id),
                    () if user_id is None else (user_id,),
                ).fetchone()[0]
                for table in _USER_SCOPED_TABLES
            }

    # --- Training pipeline: input and model registry (training-pipeline) ----
    #
    # The training CLI reads the raw shots through :meth:`training_shots` and
    # writes the registry through :meth:`register_model`; the API reads it back
    # through :meth:`get_model` / :meth:`models_for_user`. The model files
    # themselves are never touched here (only their path is stored).

    def all_users(self) -> list[dict[str, Any]]:
        """Every account, implicit one included, ordered by email.

        The training CLI uses it for "train for all users"; the rows carry the
        email so the output can name who was trained.
        """

        with self._connect() as connection:
            rows = connection.execute(
                "SELECT * FROM users ORDER BY email"
            ).fetchall()
        return [dict(row) for row in rows]

    def training_shots(
        self, *, user_id: str, club_id: str | None = None
    ) -> list[dict[str, Any]]:
        """The user's shots joined with their club row, for training.

        Every mode is returned (the training layer selects Carry); the join
        matches ``user_id`` and is a ``LEFT JOIN`` so a shot whose club row is
        missing still arrives, with ``NULL`` club metadata. Ordered by club and
        creation time so repeated loads are identical.
        """

        query = """
            SELECT
                sh.id AS shot_id,
                sh.club_id AS club_id,
                sh.club_name AS shot_club_name,
                sh.target_distance AS target_distance,
                sh.actual_distance AS actual_distance,
                sh.unit AS unit,
                sh.mode AS mode,
                sh.created_at AS created_at,
                c.name AS club_name,
                c.unit AS club_unit
            FROM shots sh
            LEFT JOIN clubs c ON c.id = sh.club_id AND c.user_id = sh.user_id
            WHERE sh.user_id = ?
        """
        params: list[Any] = [user_id]
        if club_id is not None:
            query += " AND sh.club_id = ?"
            params.append(club_id)
        query += " ORDER BY sh.club_id, sh.created_at, sh.id"

        with self._connect() as connection:
            rows = connection.execute(query, tuple(params)).fetchall()
        return [dict(row) for row in rows]

    def register_model(
        self,
        *,
        user_id: str,
        club_id: str,
        club_name: str,
        path: str,
        generated_at: str,
        sample_count: int,
        threshold: float,
        epsilon: float,
        format: str,
    ) -> None:
        """Point the user's club at ``path`` in one atomic statement.

        The upsert is the registry transaction: either the whole row (including
        the new file path) is visible to the API or the previous model stays
        current. ``(user_id, club_id)`` is the key, so two accounts can own a
        club with the same client-generated id without touching each other.
        """

        with self._connect() as connection:
            connection.execute(
                """
                INSERT INTO models (
                    user_id, club_id, club_name, path, generated_at,
                    sample_count, threshold, epsilon, format
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_id, club_id) DO UPDATE SET
                    club_name = excluded.club_name,
                    path = excluded.path,
                    generated_at = excluded.generated_at,
                    sample_count = excluded.sample_count,
                    threshold = excluded.threshold,
                    epsilon = excluded.epsilon,
                    format = excluded.format
                """,
                (
                    user_id,
                    club_id,
                    club_name,
                    path,
                    generated_at,
                    sample_count,
                    threshold,
                    epsilon,
                    format,
                ),
            )

    def get_model(self, club_id: str, *, user_id: str) -> dict[str, Any] | None:
        """The user's registry entry for ``club_id``; foreign ids are ``None``."""

        with self._connect() as connection:
            row = connection.execute(
                "SELECT * FROM models WHERE user_id = ? AND club_id = ?",
                (user_id, club_id),
            ).fetchone()
        return dict(row) if row else None

    def models_for_user(self, user_id: str) -> list[dict[str, Any]]:
        """All registry entries of one user, ordered by club name."""

        with self._connect() as connection:
            rows = connection.execute(
                "SELECT * FROM models WHERE user_id = ? ORDER BY club_name, club_id",
                (user_id,),
            ).fetchall()
        return [dict(row) for row in rows]

    # --- Identity: users, sessions, codes, passkeys (multi-user-identity) ---
    #
    # Every statement here lives in this module so the auth code contains no
    # SQL. Hashes and credentials are stored exactly as given (already hashed /
    # base64url-encoded by the caller).

    def get_user(self, user_id: str) -> dict[str, Any] | None:
        with self._connect() as connection:
            row = connection.execute(
                "SELECT * FROM users WHERE id = ?", (user_id,)
            ).fetchone()
        return dict(row) if row else None

    def find_user_by_email(self, email: str) -> dict[str, Any] | None:
        with self._connect() as connection:
            row = connection.execute(
                "SELECT * FROM users WHERE email = ?", (email,)
            ).fetchone()
        return dict(row) if row else None

    def get_or_create_user(
        self, email: str, *, legacy_email: str | None = None
    ) -> tuple[dict[str, Any], bool]:
        """Return the user for ``email``, creating the account when new.

        One transaction: the account insert and the optional legacy claim (see
        :meth:`claim_implicit_rows`) succeed or fail together. ``legacy_email``
        is the configured ``WEDGE_AUTH_LEGACY_USER_EMAIL``; the claim only runs
        for exactly that address, so every other account starts empty.
        """

        created = False
        with self._connect() as connection:
            row = connection.execute(
                "SELECT * FROM users WHERE email = ?", (email,)
            ).fetchone()
            if row is None:
                user_id = _new_user_id()
                try:
                    connection.execute(
                        "INSERT INTO users (id, email, created_at) VALUES (?, ?, ?)",
                        (user_id, email, _now()),
                    )
                except sqlite3.IntegrityError:
                    # Another request created the same account concurrently; the
                    # unique email column decides, and we sign that row in.
                    row = connection.execute(
                        "SELECT * FROM users WHERE email = ?", (email,)
                    ).fetchone()
                else:
                    row = connection.execute(
                        "SELECT * FROM users WHERE id = ?", (user_id,)
                    ).fetchone()
                    created = True

            if row is not None and legacy_email and legacy_email == email:
                _claim_implicit_rows(connection, row["id"])

        if row is None:
            raise RuntimeError(f"account for {email!r} could not be created")
        return dict(row), created

    def claim_implicit_rows(self, user_id: str) -> dict[str, int]:
        """Reassign the implicit user's rows to ``user_id``; idempotent.

        Returns the number of reassigned rows per table. A second call returns
        zeros because nothing is left with the implicit user.
        """

        with self._connect() as connection:
            return _claim_implicit_rows(connection, user_id)

    def create_auth_session(
        self,
        *,
        token_hash: str,
        user_id: str,
        created_at: str,
        expires_at: str,
    ) -> None:
        with self._connect() as connection:
            connection.execute(
                """
                INSERT INTO auth_sessions (token_hash, user_id, created_at, expires_at)
                VALUES (?, ?, ?, ?)
                """,
                (token_hash, user_id, created_at, expires_at),
            )

    def get_auth_session(self, token_hash: str) -> dict[str, Any] | None:
        with self._connect() as connection:
            row = connection.execute(
                "SELECT * FROM auth_sessions WHERE token_hash = ?", (token_hash,)
            ).fetchone()
        return dict(row) if row else None

    def revoke_auth_session(self, token_hash: str, *, revoked_at: str) -> bool:
        """Mark one session token revoked; ``False`` when it did not exist."""

        with self._connect() as connection:
            cursor = connection.execute(
                "UPDATE auth_sessions SET revoked_at = ? "
                "WHERE token_hash = ? AND revoked_at IS NULL",
                (revoked_at, token_hash),
            )
        return cursor.rowcount > 0

    def create_magic_link(
        self, *, code_hash: str, email: str, created_at: str, expires_at: str
    ) -> None:
        with self._connect() as connection:
            connection.execute(
                """
                INSERT INTO magic_link_codes (code_hash, email, created_at, expires_at)
                VALUES (?, ?, ?, ?)
                """,
                (code_hash, email, created_at, expires_at),
            )

    def consume_magic_link(self, code_hash: str, *, now: str) -> dict[str, Any] | None:
        """Burn a magic-link code atomically and return its row.

        ``None`` for an unknown, already used or expired code: the three cases
        are indistinguishable to the caller (and therefore to the client).
        """

        with self._connect() as connection:
            cursor = connection.execute(
                "UPDATE magic_link_codes SET used_at = ? "
                "WHERE code_hash = ? AND used_at IS NULL AND expires_at > ?",
                (now, code_hash, now),
            )
            if cursor.rowcount == 0:
                return None
            row = connection.execute(
                "SELECT * FROM magic_link_codes WHERE code_hash = ?", (code_hash,)
            ).fetchone()
        return dict(row) if row else None

    def save_credential(
        self,
        *,
        credential_id: str,
        user_id: str,
        public_key: str,
        sign_count: int,
        transports: str | None,
        created_at: str,
    ) -> bool:
        """Store a passkey for the user; re-registering the same id refreshes it.

        The ``user_id`` guard mirrors the data tables: the update only applies to
        the owner's row, so a foreign credential id cannot be taken over.
        ``False`` means the id belongs to another account.
        """

        with self._connect() as connection:
            cursor = connection.execute(
                """
                INSERT INTO credentials (
                    credential_id, user_id, public_key, sign_count,
                    transports, created_at
                ) VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(credential_id) DO UPDATE SET
                    public_key = excluded.public_key,
                    sign_count = excluded.sign_count,
                    transports = excluded.transports,
                    created_at = excluded.created_at
                WHERE credentials.user_id = excluded.user_id
                """,
                (
                    credential_id,
                    user_id,
                    public_key,
                    sign_count,
                    transports,
                    created_at,
                ),
            )
        return cursor.rowcount > 0

    def get_credential(self, credential_id: str) -> dict[str, Any] | None:
        with self._connect() as connection:
            row = connection.execute(
                "SELECT * FROM credentials WHERE credential_id = ?", (credential_id,)
            ).fetchone()
        return dict(row) if row else None

    def credentials_for_user(self, user_id: str) -> list[dict[str, Any]]:
        with self._connect() as connection:
            rows = connection.execute(
                "SELECT * FROM credentials WHERE user_id = ? ORDER BY created_at",
                (user_id,),
            ).fetchall()
        return [dict(row) for row in rows]

    def touch_credential(
        self, *, credential_id: str, sign_count: int, used_at: str
    ) -> None:
        with self._connect() as connection:
            connection.execute(
                "UPDATE credentials SET sign_count = ?, last_used_at = ? "
                "WHERE credential_id = ?",
                (sign_count, used_at, credential_id),
            )

    # --- Internals ---------------------------------------------------------

    def _connect(self) -> sqlite3.Connection:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        connection = sqlite3.connect(self.db_path)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        return connection


def _upsert_club(
    connection: sqlite3.Connection,
    club: dict[str, Any],
    received_at: str,
    user_id: str,
) -> None:
    """Insert or refresh one club's master data for ``user_id``.

    The ``WHERE clubs.user_id = excluded.user_id`` guard turns a conflicting
    insert into a no-op unless the stored row belongs to the submitting user, so
    a foreign club id can never be overwritten.
    """

    connection.execute(
        """
        INSERT INTO clubs (id, name, min_distance, max_distance, unit, updated_at, user_id)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            min_distance = excluded.min_distance,
            max_distance = excluded.max_distance,
            unit = excluded.unit,
            updated_at = excluded.updated_at
        WHERE clubs.user_id = excluded.user_id
        """,
        (
            club["id"],
            club["name"],
            club["minDistance"],
            club["maxDistance"],
            club["unit"],
            received_at,
            user_id,
        ),
    )


def _upsert_session(
    connection: sqlite3.Connection,
    session: dict[str, Any],
    received_at: str,
    user_id: str,
) -> None:
    """Insert one session or fill in a late ``ended_at``, scoped to ``user_id``.

    The ``user_id`` guard makes a foreign session id a no-op: the other user's
    row stays exactly as it is.
    """

    connection.execute(
        """
        INSERT INTO sessions (
            id, club_id, club_name, mode, range_min, range_max, unit,
            tolerance_mode, tolerance, tolerance_unit, started_at,
            ended_at, received_at, user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            ended_at = COALESCE(excluded.ended_at, sessions.ended_at)
        WHERE sessions.user_id = excluded.user_id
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
            user_id,
        ),
    )


def _insert_shot(
    connection: sqlite3.Connection,
    shot: dict[str, Any],
    received_at: str,
    user_id: str,
) -> None:
    """Insert one shot for ``user_id``, ignoring an already stored ID."""

    connection.execute(
        """
        INSERT OR IGNORE INTO shots (
            id, session_id, club_id, club_name, target_distance,
            actual_distance, unit, mode, created_at, received_at, user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
            user_id,
        ),
    )


# --- Schema migration -------------------------------------------------------


def _add_missing_user_id_columns(connection: sqlite3.Connection) -> None:
    """Add ``user_id`` to a database created before ``multi-user-identity``.

    ``NOT NULL DEFAULT <implicit id>`` attributes every pre-existing row to the
    implicit user, so the upgrade keeps all data and needs no backfill. A fresh
    database already has the column and is left untouched.
    """

    for table in _USER_SCOPED_TABLES:
        columns = {
            row[1] for row in connection.execute(f"PRAGMA table_info({table})")
        }
        if "user_id" not in columns:
            connection.execute(
                "ALTER TABLE {table} ADD COLUMN user_id TEXT NOT NULL DEFAULT '{default}'".format(
                    table=table, default=IMPLICIT_USER_ID
                )
            )


def _user_filter(table: str, user_id: str | None) -> str:
    """SQL fragment ``WHERE <table>.user_id = ?`` unless no user is given."""

    return "" if user_id is None else f" WHERE {table}.user_id = ?"


def _new_user_id() -> str:
    """A stable, opaque account id (client records stay independent of it)."""

    return f"user-{uuid4().hex}"


def _claim_implicit_rows(
    connection: sqlite3.Connection, user_id: str
) -> dict[str, int]:
    """Reassign every implicit-user row to ``user_id`` inside a transaction.

    One idempotent ``UPDATE`` per table; the implicit account keeps no data, so
    a second call (a later sign-in) reassigns nothing. Rows of other accounts are
    never touched because the statement filters on the implicit id.
    """

    claimed: dict[str, int] = {}
    for table in _USER_SCOPED_TABLES:
        cursor = connection.execute(
            f"UPDATE {table} SET user_id = ? WHERE user_id = ?",
            (user_id, IMPLICIT_USER_ID),
        )
        claimed[table] = cursor.rowcount
    return claimed
