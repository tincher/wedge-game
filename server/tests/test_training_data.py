"""Carry data load: mode filter, unit conversion, rounding, club names, scoping."""

from __future__ import annotations

import pytest

from server.db import IMPLICIT_USER_ID
from server.training.data import (
    AmbiguousClubError,
    Shot,
    UnknownUnitError,
    find_club_id,
    load_carry_shots,
    to_meters,
    total_shots,
)
from training_support import seed_club


def test_only_carry_shots_are_loaded(storage) -> None:
    seed_club(
        storage,
        shots=[
            (80, 78),
            (90, 70, "total"),
            (100, 95),
            (70, 68, "Carry"),
        ],
    )

    clubs = load_carry_shots(storage, user_id=IMPLICIT_USER_ID)

    assert len(clubs) == 1
    # Total shots are not part of the carry distribution; mode matching is
    # case-insensitive because older clients stored "Carry".
    assert [shot.target for shot in clubs[0].shots] == [80, 100, 70]
    assert clubs[0].sample_count == 3


def test_yards_are_converted_and_rounded_to_whole_meters(storage) -> None:
    seed_club(storage, unit="yd", shots=[(100, 90)])

    club = load_carry_shots(storage, user_id=IMPLICIT_USER_ID)[0]

    assert to_meters(100, "yd") == pytest.approx(91.44)
    # 91.44 -> 91, 82.296 -> 82; the model works on the integer meter grid.
    assert club.shots == (Shot(target=91, actual=82),)


def test_meter_values_are_rounded(storage) -> None:
    seed_club(storage, unit="m", shots=[(80.4, 76.6)])

    club = load_carry_shots(storage, user_id=IMPLICIT_USER_ID)[0]

    assert club.shots == (Shot(target=80, actual=77),)


def test_mixed_units_share_one_meter_scale(storage) -> None:
    seed_club(
        storage,
        unit="m",
        shots=[(80, 78, "carry", "m"), (87.44, 80, "carry", "yd")],
    )

    club = load_carry_shots(storage, user_id=IMPLICIT_USER_ID)[0]

    # 100 yd = 91.44 m is the same target as 91 m.
    assert [shot.target for shot in club.shots] == [80, 80]


def test_unsupported_unit_is_rejected(storage) -> None:
    seed_club(storage, unit="ft", shots=[(80, 78)])

    with pytest.raises(UnknownUnitError, match="ft"):
        load_carry_shots(storage, user_id=IMPLICIT_USER_ID)


def test_club_name_comes_from_the_clubs_row(storage) -> None:
    seed_club(storage, club_id="club-1", club_name="7 iron (old)", shots=[(80, 78)])
    # A later sync refreshes the club's master data.
    seed_club(storage, club_id="club-1", club_name="7 iron", shots=[])

    club = load_carry_shots(storage, user_id=IMPLICIT_USER_ID)[0]

    assert club.club_name == "7 iron"


def test_missing_club_row_falls_back_to_the_shot_name(storage) -> None:
    seed_club(storage, club_id="club-1", club_name="SW", shots=[(80, 78)], with_club=False)

    club = load_carry_shots(storage, user_id=IMPLICIT_USER_ID)[0]

    assert club.club_name == "SW"


def test_clubs_are_sorted_and_scoped_to_the_user(storage) -> None:
    other, _created = storage.get_or_create_user("other@example.com")
    seed_club(storage, club_id="b", club_name="9 iron", shots=[(70, 69)])
    seed_club(storage, club_id="a", club_name="SW", shots=[(80, 79)])
    seed_club(storage, user_id=other["id"], club_id="c", club_name="7 iron", shots=[(90, 88)])

    implicit_clubs = load_carry_shots(storage, user_id=IMPLICIT_USER_ID)
    other_clubs = load_carry_shots(storage, user_id=other["id"])

    assert [club.club_name for club in implicit_clubs] == ["9 iron", "SW"]
    assert [club.club_name for club in other_clubs] == ["7 iron"]
    assert total_shots(implicit_clubs) == 2


def test_single_club_can_be_selected(storage) -> None:
    seed_club(storage, club_id="a", club_name="SW", shots=[(80, 79)])
    seed_club(storage, club_id="b", club_name="9 iron", shots=[(70, 69)])

    clubs = load_carry_shots(storage, user_id=IMPLICIT_USER_ID, club_id="b")

    assert [club.club_id for club in clubs] == ["b"]


def test_find_club_id_accepts_id_and_name(storage) -> None:
    seed_club(storage, club_id="club-1", club_name="Sand wedge", shots=[])

    assert find_club_id(storage, user_id=IMPLICIT_USER_ID, value="club-1") == "club-1"
    assert find_club_id(storage, user_id=IMPLICIT_USER_ID, value="sand wedge") == "club-1"
    assert find_club_id(storage, user_id=IMPLICIT_USER_ID, value="SW") is None


def test_find_club_id_accepts_shots_without_a_club_row(storage) -> None:
    seed_club(storage, club_id="club-9", club_name="SW", shots=[(80, 78)], with_club=False)

    assert find_club_id(storage, user_id=IMPLICIT_USER_ID, value="club-9") == "club-9"


def test_ambiguous_club_name_is_rejected(storage) -> None:
    seed_club(storage, club_id="club-1", club_name="SW", shots=[])
    seed_club(storage, club_id="club-2", club_name="SW", shots=[])

    with pytest.raises(AmbiguousClubError, match="club-1"):
        find_club_id(storage, user_id=IMPLICIT_USER_ID, value="SW")
