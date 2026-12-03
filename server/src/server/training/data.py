"""Carry training data per club: load, filter, normalize, round.

The training runs on the synced shots only (no separate data source): every
statement stays in :mod:`server.db`, this module shapes the rows into the
:class:`ClubData` / :class:`Shot` values the weighting consumes.

Normalization rules (spec ``distance-model-training``):

- only shots in mode ``carry`` are used – Total shots describe rollout, not the
  carry distance the app announces;
- every distance is converted into meters (1 yd = 0.9144 m) and rounded to whole
  meters, so yards and meters data share one integer distance grid;
- a club name comes from the ``clubs`` row when it exists, otherwise from the
  shot itself (a shot can be stored before its club row is synced).

Distances are already integers here, so the weighting cannot reintroduce a unit
rounding difference.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Iterable, Sequence

from server.db import Storage

#: Yards → meters; the same factor as the app (``app/src/logic/units.js``) and
#: the server CSV export (:mod:`server.csv_export`).
YD_TO_M = 0.9144

#: Mode whose shots the training uses (the app stores it lower-case).
CARRY_MODE = "carry"

#: Unit labels the training understands; anything else is rejected loudly
#: instead of silently being treated as meters.
_METERS = frozenset({"m", "meter", "meters"})
_YARDS = frozenset({"yd", "yds", "yard", "yards"})

#: Base unit of every exported model.
BASE_UNIT = "m"


class UnknownUnitError(ValueError):
    """A shot carries a unit the training cannot convert into meters."""


class UnknownClubError(LookupError):
    """The requested club does not exist for the trained user."""


class AmbiguousClubError(LookupError):
    """A club name matches more than one of the user's clubs."""


@dataclass(frozen=True)
class Shot:
    """One Carry shot on the integer meter grid."""

    target: int
    actual: int


@dataclass(frozen=True)
class ClubData:
    """The Carry shots of one club, ready for weighting."""

    club_id: str
    club_name: str
    shots: tuple[Shot, ...]

    @property
    def sample_count(self) -> int:
        return len(self.shots)


def load_carry_shots(
    store: Storage, *, user_id: str, club_id: str | None = None
) -> list[ClubData]:
    """The user's Carry shots grouped per club, ordered by club name.

    ``club_id`` restricts the load to one club. Clubs without a single Carry
    shot are absent from the result (there is nothing to train); the caller
    reports that case. Only rows of ``user_id`` are read – the storage query is
    user-scoped, so training one account never touches another one's shots.
    """

    grouped: dict[str, list[dict[str, Any]]] = {}
    for row in store.training_shots(user_id=user_id, club_id=club_id):
        if not _is_carry(row.get("mode")):
            continue
        grouped.setdefault(row["club_id"] or "", []).append(row)

    clubs = [
        ClubData(
            club_id=key,
            club_name=_club_name(key, rows),
            shots=tuple(_shot(row) for row in rows),
        )
        for key, rows in grouped.items()
    ]
    clubs.sort(key=lambda club: (club.club_name.casefold(), club.club_id))
    return clubs


def find_club_id(store: Storage, *, user_id: str, value: str) -> str | None:
    """Resolve a club id or an unambiguous club name to the user's club id.

    Ids win over names. A name that matches several of the user's clubs raises
    :class:`AmbiguousClubError` instead of picking one silently. ``None`` means
    the value is neither a club id nor a name of this user – the caller decides
    whether that is a usage error or a skip (per-user loop).
    """

    clubs = store.all_clubs(user_id)
    if any(club["id"] == value for club in clubs):
        return value

    wanted = value.casefold()
    matches = [
        club["id"] for club in clubs if (club.get("name") or "").casefold() == wanted
    ]
    if len(matches) > 1:
        raise AmbiguousClubError(
            "club name {value!r} is ambiguous for {user_id}: {matches}".format(
                value=value, user_id=user_id, matches=", ".join(sorted(matches))
            )
        )
    if matches:
        return matches[0]

    # A club row can be missing while its shots exist (partial sync).
    if any(
        row["club_id"] == value
        for row in store.training_shots(user_id=user_id, club_id=value)
    ):
        return value
    return None


def to_meters(distance: float, unit: str | None) -> float:
    """Convert ``distance`` from ``unit`` into meters.

    An unknown or empty unit raises :class:`UnknownUnitError`; guessing would
    silently corrupt the distance distribution.
    """

    normalized = (unit or "").strip().casefold()
    if normalized in _METERS:
        return float(distance)
    if normalized in _YARDS:
        return float(distance) * YD_TO_M
    raise UnknownUnitError("unsupported distance unit {unit!r}".format(unit=unit))


def whole_meters(distance: float, unit: str | None) -> int:
    """``distance`` in whole meters on the shared integer grid."""

    return int(round(to_meters(distance, unit)))


def _shot(row: dict[str, Any]) -> Shot:
    unit = row.get("unit")
    return Shot(
        target=whole_meters(row["target_distance"], unit),
        actual=whole_meters(row["actual_distance"], unit),
    )


def _club_name(club_id: str, rows: Sequence[dict[str, Any]]) -> str:
    for row in rows:
        if row.get("club_name"):
            return str(row["club_name"])
    for row in rows:
        if row.get("shot_club_name"):
            return str(row["shot_club_name"])
    return club_id


def _is_carry(mode: Any) -> bool:
    return isinstance(mode, str) and mode.strip().casefold() == CARRY_MODE


def total_shots(clubs: Iterable[ClubData]) -> int:
    """Number of loaded Carry shots (used for the per-user output line)."""

    return sum(club.sample_count for club in clubs)
