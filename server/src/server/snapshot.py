"""One user's complete data set in the sync batch shape (``GET /api/data``).

The restore snapshot is deliberately the *same* JSON shape the app already
sends to ``POST /api/sync`` (see :class:`server.models.SyncBatch`): clubs,
sessions and shots with the client-generated UUIDs and camelCase fields. The
client can therefore merge a snapshot with the exact mapping it uses for the
upload, and a future change to one side is visible on the other.

Only rows of the requested user are read (``Storage`` queries are user-scoped);
serialization mirrors :mod:`server.csv_export`: the SQL stays in ``db.py``, the
shaping lives here. Missing values are coerced to the model's neutral value so
a legacy row cannot turn the whole restore into a 500.
"""

from __future__ import annotations

from typing import Any

from server.db import Storage


def _club(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row.get("name") or "",
        "minDistance": row.get("min_distance") or 0.0,
        "maxDistance": row.get("max_distance") or 0.0,
        "unit": row.get("unit") or "",
    }


def _session(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "clubId": row.get("club_id") or "",
        "clubName": row.get("club_name") or "",
        "mode": row.get("mode") or "",
        "rangeMin": row.get("range_min") or 0.0,
        "rangeMax": row.get("range_max") or 0.0,
        "unit": row.get("unit") or "",
        "toleranceMode": row.get("tolerance_mode") or "",
        "tolerance": row.get("tolerance") or 0.0,
        "toleranceUnit": row.get("tolerance_unit") or "",
        "startedAt": row.get("started_at") or "",
        "endedAt": row.get("ended_at"),
    }


def _shot(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "sessionId": row.get("session_id") or "",
        "clubId": row.get("club_id") or "",
        "clubName": row.get("club_name") or "",
        "targetDistance": row.get("target_distance") or 0.0,
        "actualDistance": row.get("actual_distance") or 0.0,
        "unit": row.get("unit") or "",
        "mode": row.get("mode") or "",
        "createdAt": row.get("created_at") or "",
    }


def build_snapshot(store: Storage, user_id: str) -> dict[str, list[dict[str, Any]]]:
    """Every club, session and shot of ``user_id`` as a sync batch.

    Ordering is stable (clubs by name, sessions by start, shots by creation
    time) so repeated pulls produce identical output. Records of other users
    are never included because every query filters on ``user_id``.
    """

    return {
        "clubs": [_club(row) for row in store.all_clubs(user_id)],
        "sessions": [_session(row) for row in store.all_sessions(user_id)],
        "shots": [_shot(row) for row in store.all_shots(user_id=user_id)],
    }
