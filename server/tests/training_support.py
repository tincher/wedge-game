"""Seeding helpers for the training and model tests.

Data goes in through the same ``Storage.store_batch`` the sync endpoint uses, so
the tests exercise the real table layout (units, modes, user attribution) instead
of a hand-built SQL fixture.
"""

from __future__ import annotations

from typing import Iterable, Sequence

from server.db import IMPLICIT_USER_ID, Storage

#: A shot spec: ``(target, actual)`` with optional mode and unit overrides.
ShotSpec = tuple[float, float] | tuple[float, float, str] | tuple[float, float, str, str]


def seed_club(
    store: Storage,
    *,
    user_id: str = IMPLICIT_USER_ID,
    club_id: str = "club-1",
    club_name: str = "SW",
    unit: str = "m",
    session_id: str | None = None,
    shots: Iterable[ShotSpec] = (),
    with_club: bool = True,
    shot_id_prefix: str = "",
) -> None:
    """Store one club (optionally), one session and its shots for ``user_id``.

    Each shot is ``(target, actual)``; a third element overrides the mode
    (default ``carry``) and a fourth the shot's unit (default ``unit``).
    ``with_club=False`` stores shots without their club row, which happens when a
    sync batch withholds the club metadata. ``shot_id_prefix`` keeps a second
    batch for the same club from colliding on the shot ids (the table ignores
    duplicate ids).
    """

    session_id = session_id or f"{club_id}-{user_id}-session"
    shot_rows = []
    for index, spec in enumerate(shots, start=1):
        target, actual = spec[0], spec[1]
        mode = spec[2] if len(spec) > 2 else "carry"
        shot_unit = spec[3] if len(spec) > 3 else unit
        shot_rows.append(
            {
                "id": f"{club_id}-{user_id}-{shot_id_prefix}shot-{index}",
                "sessionId": session_id,
                "clubId": club_id,
                "clubName": club_name,
                "targetDistance": target,
                "actualDistance": actual,
                "unit": shot_unit,
                "mode": mode,
                "createdAt": f"2026-12-01T10:{index:02d}:00.000Z",
            }
        )

    store.store_batch(
        user_id=user_id,
        clubs=(
            [
                {
                    "id": club_id,
                    "name": club_name,
                    "minDistance": 40,
                    "maxDistance": 120,
                    "unit": unit,
                }
            ]
            if with_club
            else []
        ),
        sessions=[
            {
                "id": session_id,
                "clubId": club_id,
                "clubName": club_name,
                "mode": "carry",
                "rangeMin": 40,
                "rangeMax": 120,
                "unit": unit,
                "toleranceMode": "percent",
                "tolerance": 10,
                "toleranceUnit": unit,
                "startedAt": "2026-12-01T10:00:00.000Z",
                "endedAt": "2026-12-01T10:30:00.000Z",
            }
        ],
        shots=shot_rows,
    )


def carry_pattern(count: int, target: float, actual: float) -> list[ShotSpec]:
    """``count`` identical Carry shots (for clubs that only need "enough" data)."""

    return [(target, actual)] * count


def repeated(specs: Sequence[ShotSpec], times: int) -> list[ShotSpec]:
    """Repeat a spec pattern ``times`` times (e.g. a miss/hit mix)."""

    return [spec for _ in range(times) for spec in specs]
