"""Training orchestration: load → weight → export → log, per user and club.

One function per level so the CLI stays a thin argument parser and the tests can
drive the pipeline directly:

- :func:`train_club` – one club with enough data becomes one model;
- :func:`train_user` – every club (or one selected club) of one account; clubs
  below the minimum sample count are reported as skipped, not as an error;
- :func:`train_users` – the same for several accounts, which is what the CLI's
  default ("all users") and ``--user`` both call.

Models are per user and club: the profile is read only through user-scoped
storage queries, the export writes into the user's artifact directory and the
registry row is keyed by ``(user_id, club_id)``.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

from server.db import Storage
from server.training import clearml_log
from server.training.data import (
    ClubData,
    find_club_id,
    load_carry_shots,
)
from server.training.exporter import (
    DEFAULT_MODELS_DIR,
    build_model,
    export_and_register,
    get_exporter,
    utc_now_iso,
)
from server.training.weights import build_distribution

logger = logging.getLogger(__name__)

#: Default minimum Carry shots per club (CLI ``--min-samples``).
DEFAULT_MIN_SAMPLES = 30
#: Default miss threshold in meters (CLI ``--threshold``).
DEFAULT_THRESHOLD = 5.0
#: Default exploration share (CLI ``--epsilon``).
DEFAULT_EPSILON = 0.15
#: Default export format (CLI ``--format``).
DEFAULT_FORMAT = "json"


@dataclass(frozen=True)
class ClubOutcome:
    """What happened to one club in a training run.

    ``skipped_reason`` is set when the club was left out (too little data);
    ``model_path`` belongs to the registry entry the run wrote.
    """

    club_id: str
    club_name: str
    sample_count: int
    miss_rate: float | None = None
    model_path: Path | None = None
    generated_at: str | None = None
    skipped_reason: str | None = None

    @property
    def trained(self) -> bool:
        return self.model_path is not None


@dataclass(frozen=True)
class UserOutcome:
    """The result of one user's training run.

    ``club_filter_matched`` tells the CLI whether a ``--club`` selection existed
    for this account at all (it is ``True`` without a filter); ``False`` across
    every user turns the selection into a usage error.
    """

    user_id: str
    email: str
    clubs: tuple[ClubOutcome, ...]
    club_filter_matched: bool = True

    @property
    def trained(self) -> tuple[ClubOutcome, ...]:
        return tuple(club for club in self.clubs if club.trained)

    @property
    def skipped(self) -> tuple[ClubOutcome, ...]:
        return tuple(club for club in self.clubs if club.skipped_reason is not None)


def train_club(
    store: Storage,
    club: ClubData,
    *,
    user_id: str,
    threshold: float = DEFAULT_THRESHOLD,
    epsilon: float = DEFAULT_EPSILON,
    models_dir: str | Path = DEFAULT_MODELS_DIR,
    format: str = DEFAULT_FORMAT,
    generated_at: str | None = None,
) -> ClubOutcome:
    """Train, export and register one club's model.

    The format is validated by :func:`export_and_register` before anything is
    written; an unknown format therefore leaves the filesystem untouched.
    """

    distribution = build_distribution(club.shots, threshold=threshold, epsilon=epsilon)
    stamp = generated_at or utc_now_iso()
    model = build_model(
        club,
        distribution,
        threshold=threshold,
        epsilon=epsilon,
        generated_at=stamp,
    )
    path = export_and_register(
        store, model, user_id=user_id, models_dir=models_dir, format=format
    )
    clearml_log.log_training(
        user_id=user_id,
        club=club,
        distribution=distribution,
        model=model,
        artifact_path=path,
    )
    return ClubOutcome(
        club_id=club.club_id,
        club_name=club.club_name,
        sample_count=club.sample_count,
        miss_rate=distribution.miss_rate,
        model_path=path,
        generated_at=stamp,
    )


def train_user(
    store: Storage,
    *,
    user_id: str,
    email: str,
    club_filter: str | None = None,
    min_samples: int = DEFAULT_MIN_SAMPLES,
    threshold: float = DEFAULT_THRESHOLD,
    epsilon: float = DEFAULT_EPSILON,
    models_dir: str | Path = DEFAULT_MODELS_DIR,
    format: str = DEFAULT_FORMAT,
    generated_at: str | None = None,
) -> UserOutcome:
    """Train every selected club of one account.

    ``club_filter`` is a club id or an exact club name; an unknown value is not
    an error here (the caller aggregates over users) but shows up as
    ``club_filter_matched=False``. A club with fewer than ``min_samples`` Carry
    shots is skipped with a reason instead of aborting the run.
    """

    club_id: str | None = None
    if club_filter is not None:
        club_id = find_club_id(store, user_id=user_id, value=club_filter)
        if club_id is None:
            return UserOutcome(
                user_id=user_id,
                email=email,
                clubs=(),
                club_filter_matched=False,
            )

    outcomes: list[ClubOutcome] = []
    for club in load_carry_shots(store, user_id=user_id, club_id=club_id):
        if club.sample_count < min_samples:
            outcomes.append(
                ClubOutcome(
                    club_id=club.club_id,
                    club_name=club.club_name,
                    sample_count=club.sample_count,
                    skipped_reason="too_little_data",
                )
            )
            continue
        outcomes.append(
            train_club(
                store,
                club,
                user_id=user_id,
                threshold=threshold,
                epsilon=epsilon,
                models_dir=models_dir,
                format=format,
                generated_at=generated_at,
            )
        )

    return UserOutcome(user_id=user_id, email=email, clubs=tuple(outcomes))


def train_users(
    store: Storage,
    users: Iterable[dict],
    *,
    club_filter: str | None = None,
    min_samples: int = DEFAULT_MIN_SAMPLES,
    threshold: float = DEFAULT_THRESHOLD,
    epsilon: float = DEFAULT_EPSILON,
    models_dir: str | Path = DEFAULT_MODELS_DIR,
    format: str = DEFAULT_FORMAT,
    generated_at: str | None = None,
) -> list[UserOutcome]:
    """Train every given account; the format is validated once up front.

    The registry lookup happens before the loop, so an unsupported ``format``
    aborts before the first account or file is touched.
    """

    get_exporter(format)
    return [
        train_user(
            store,
            user_id=user["id"],
            email=user.get("email") or user["id"],
            club_filter=club_filter,
            min_samples=min_samples,
            threshold=threshold,
            epsilon=epsilon,
            models_dir=models_dir,
            format=format,
            generated_at=generated_at,
        )
        for user in users
    ]
