"""Command-line training: ``uv run train`` (project entry point).

The CLI is a thin layer over :mod:`server.training.pipeline`: it parses the
parameters, resolves the target users, prints one line per club and maps the
result onto clean exit codes.

User targeting (models are per user and club, see ``design.md``):

- ``--user <email-or-id>`` trains exactly one account;
- without ``--user`` (or with the explicit ``--all-users``) every account in
  the database is trained, each over its own clubs and shots.

Exit codes: ``0`` = run completed (trained clubs and data skips both count as
completed), ``1`` = a training/export failure, ``2`` = usage error (unknown
user or club, bad parameter, missing database). Nothing is written when the
arguments are rejected.
"""

from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path
from typing import Sequence

from server.api.config import get_db_path
from server.db import Storage
from server.training.data import AmbiguousClubError
from server.training.exporter import DEFAULT_MODELS_DIR, EXPORTERS
from server.training.pipeline import (
    DEFAULT_EPSILON,
    DEFAULT_FORMAT,
    DEFAULT_MIN_SAMPLES,
    DEFAULT_THRESHOLD,
    UserOutcome,
    train_users,
)

logger = logging.getLogger(__name__)

_EPILOG = """\
examples:
  uv run train --user alice@example.com
  uv run train --all-users --min-samples 50 --threshold 7.5
  uv run train --user alice@example.com --club "Sand wedge" --epsilon 0
  uv run train --db server/data/wedge.db --models-dir /var/lib/wedge/models
"""


def build_parser() -> argparse.ArgumentParser:
    """The ``train`` argument parser (also used by ``--help``)."""

    parser = argparse.ArgumentParser(
        prog="train",
        description=(
            "Train the weighted distance model per club from the synced Carry "
            "shots, export it as JSON under <models-dir>/<user>/<club>/ and "
            "register it in the database."
        ),
        epilog=_EPILOG,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "--user",
        metavar="EMAIL_OR_ID",
        help=(
            "train one account, given by email address or user id. Without "
            "--user every account is trained (same as --all-users)."
        ),
    )
    parser.add_argument(
        "--all-users",
        action="store_true",
        help="train every account in the database (the default without --user).",
    )
    parser.add_argument(
        "--club",
        metavar="ID_OR_NAME",
        help=(
            "restrict the run to one club, given by club id or exact name; "
            "unknown for a user means that user is skipped."
        ),
    )
    parser.add_argument(
        "--min-samples",
        type=_min_samples,
        default=DEFAULT_MIN_SAMPLES,
        metavar="N",
        help=(
            "minimum number of Carry shots per club; fewer are skipped "
            f"(default: {DEFAULT_MIN_SAMPLES})."
        ),
    )
    parser.add_argument(
        "--threshold",
        type=_threshold,
        default=DEFAULT_THRESHOLD,
        metavar="METERS",
        help=(
            "miss threshold in meters: a shot misses above this deviation "
            f"(default: {DEFAULT_THRESHOLD})."
        ),
    )
    parser.add_argument(
        "--epsilon",
        type=_epsilon,
        default=DEFAULT_EPSILON,
        metavar="SHARE",
        help=(
            "exploration share mixed into the distribution, 0 <= x < 1 "
            f"(default: {DEFAULT_EPSILON})."
        ),
    )
    parser.add_argument(
        "--format",
        choices=sorted(EXPORTERS),
        default=DEFAULT_FORMAT,
        help=f"export format (default: {DEFAULT_FORMAT}).",
    )
    parser.add_argument(
        "--db",
        metavar="PATH",
        help="SQLite database to read (default: WEDGE_DB_PATH from .env.schema).",
    )
    parser.add_argument(
        "--models-dir",
        metavar="DIR",
        default=str(DEFAULT_MODELS_DIR),
        help=f"artifact root directory (default: {DEFAULT_MODELS_DIR}).",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    """Run the training; returns the process exit code."""

    parser = build_parser()
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    if args.user and args.all_users:
        parser.error("--user and --all-users cannot be combined")

    db_path = Path(args.db).expanduser() if args.db else get_db_path()
    if not db_path.exists():
        print(f"error: database not found: {db_path}", file=sys.stderr)
        return 2

    store = Storage(db_path)
    store.init_schema()

    try:
        users = _select_users(store, args.user)
        if users is None:
            print(f"error: unknown user: {args.user}", file=sys.stderr)
            return 2

        outcomes = train_users(
            store,
            users,
            club_filter=args.club,
            min_samples=args.min_samples,
            threshold=args.threshold,
            epsilon=args.epsilon,
            models_dir=args.models_dir,
            format=args.format,
        )
    except AmbiguousClubError as error:
        print(f"error: {error}", file=sys.stderr)
        return 2
    except Exception as error:  # noqa: BLE001 - the CLI reports instead of tracebacking
        logger.error("training failed: %s", error)
        return 1

    if args.club and not any(outcome.club_filter_matched for outcome in outcomes):
        print(
            f"error: unknown club {args.club!r} for the selected users",
            file=sys.stderr,
        )
        return 2

    _report(outcomes, args.min_samples, selected_club=args.club)
    return 0


def _select_users(store: Storage, value: str | None) -> list[dict] | None:
    """All accounts, or exactly the one named by email/id (``None`` if unknown)."""

    if value is None:
        return store.all_users()

    user = store.get_user(value) or store.find_user_by_email(value)
    return [user] if user is not None else None


def _report(
    outcomes: list[UserOutcome], min_samples: int, *, selected_club: str | None = None
) -> None:
    trained = skipped = empty = 0
    for outcome in outcomes:
        if not outcome.clubs:
            if outcome.club_filter_matched:
                empty += 1
                if selected_club is None:
                    print(f"{outcome.email}: no Carry shots stored")
                else:
                    print(f"{outcome.email}: no Carry shots for the selected club")
            continue
        for club in outcome.clubs:
            if club.trained:
                trained += 1
                print(
                    "{email}: trained {name} ({club_id}) - {samples} Carry shots, "
                    "miss rate {rate:.2f}, model {path}".format(
                        email=outcome.email,
                        name=club.club_name,
                        club_id=club.club_id,
                        samples=club.sample_count,
                        rate=club.miss_rate or 0.0,
                        path=club.model_path,
                    )
                )
            else:
                skipped += 1
                print(
                    "{email}: skipped {name} ({club_id}) - only {samples} Carry "
                    "shots, at least {minimum} required".format(
                        email=outcome.email,
                        name=club.club_name,
                        club_id=club.club_id,
                        samples=club.sample_count,
                        minimum=min_samples,
                    )
                )

    print(
        "done: {trained} model(s) trained, {skipped} club(s) skipped (too little "
        "data), {empty} user(s) without Carry shots".format(
            trained=trained, skipped=skipped, empty=empty
        )
    )


def _min_samples(text: str) -> int:
    try:
        value = int(text)
    except ValueError:
        raise argparse.ArgumentTypeError(f"'{text}' is not an integer") from None
    if value < 1:
        raise argparse.ArgumentTypeError("--min-samples must be at least 1")
    return value


def _threshold(text: str) -> float:
    try:
        value = float(text)
    except ValueError:
        raise argparse.ArgumentTypeError(f"'{text}' is not a number") from None
    if value <= 0:
        raise argparse.ArgumentTypeError("--threshold must be greater than 0")
    return value


def _epsilon(text: str) -> float:
    try:
        value = float(text)
    except ValueError:
        raise argparse.ArgumentTypeError(f"'{text}' is not a number") from None
    if not 0.0 <= value < 1.0:
        raise argparse.ArgumentTypeError("--epsilon must be in [0, 1)")
    return value


if __name__ == "__main__":  # pragma: no cover - module entry point
    raise SystemExit(main())
