"""Optional ClearML experiment logging (capsule).

ClearML is deliberately **not** a project dependency (design decision 6): the
package is imported only when a training run is logged, and every failure path
is non-fatal. There are three of them:

- ``WEDGE_CLEARML=0`` – logging is switched off in the configuration; the run
  continues silently (an info line explains it);
- the package is not installed – a warning names the missing logging, the run
  continues with exit code 0;
- the ClearML SDK raises (no credentials, unreachable server, …) – a warning
  names the reason, the run continues.

Only a successful call returns ``True``; the caller never branches on it, it is
there for the tests and diagnostics.
"""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

from server.training.data import ClubData
from server.training.weights import Distribution

logger = logging.getLogger(__name__)

#: ClearML project the training runs are grouped under.
PROJECT_NAME = "Wedge Game"


def clearml_enabled() -> bool:
    """Whether the configuration allows ClearML logging (``WEDGE_CLEARML``)."""

    from server.env import ENV

    return bool(ENV.WEDGE_CLEARML)


def log_training(
    *,
    user_id: str,
    club: ClubData,
    distribution: Distribution,
    model: dict[str, Any],
    artifact_path: str | Path,
) -> bool:
    """Log parameters, per-distance miss rates and the model artifact.

    Returns ``False`` when logging was skipped or failed; the training itself
    has already succeeded at this point and is never rolled back for a logging
    problem.
    """

    if not clearml_enabled():
        logger.info("ClearML logging is disabled (WEDGE_CLEARML=0).")
        return False

    try:
        clearml = _import_clearml()
    except ImportError:
        logger.warning(
            "ClearML is not installed; the training run continues without experiment logging."
        )
        return False

    try:
        task = clearml.Task.init(
            project_name=PROJECT_NAME,
            task_name=f"train {club.club_name} ({club.club_id})",
        )
        task.connect(
            {
                "user_id": user_id,
                "club_id": club.club_id,
                "club_name": club.club_name,
                "threshold": model["threshold"],
                "epsilon": model["epsilon"],
                "sample_count": model["sample_count"],
                "miss_rate": round(distribution.miss_rate, 6),
            }
        )
        report = task.get_logger()
        for distance, plays, misses in zip(
            distribution.distances, distribution.plays, distribution.misses
        ):
            report.report_scalar(
                title="miss_rate",
                series="per distance",
                value=(misses / plays) if plays else 0.0,
                iteration=distance,
            )
        task.upload_artifact(name="model", artifact_object=str(artifact_path))
    except Exception as error:  # noqa: BLE001 - logging must never break training
        logger.warning(
            "ClearML logging failed (%s); the training run continues without it.", error
        )
        return False
    return True


def _import_clearml() -> Any:
    """Import the ClearML SDK; isolated so tests can simulate a missing package."""

    import clearml

    return clearml
