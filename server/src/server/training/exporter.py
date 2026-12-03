"""Model export: format registry, JSON artifact and registry transaction.

The training logic calls :func:`export_and_register`; the concrete file format
sits behind :data:`EXPORTERS` (design decision: the export interface is the seam
where a future ONNX or tree exporter plugs in without touching weighting or the
CLI). v1 implements ``json`` only.

Layout and atomicity (design decision 4):

- the artifact is written to ``<models_dir>/<user_id>/<club_id>/<utc>.json`` —
  the user segment keeps two accounts with the same client-generated club id
  apart (models are per user and club);
- a partially written file is never visible: the exporter writes a temporary
  file next to the target and renames it into place;
- the registry row is the single pointer the API follows and is updated in one
  upsert after the file exists. If that write fails, the fresh file is removed
  again so no unreferenced artifact is left behind;
- an unknown format fails before anything is written.
"""

from __future__ import annotations

import json
import os
import re
import tempfile
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

from server.db import Storage
from server.training.data import BASE_UNIT, ClubData
from server.training.weights import Distribution

#: Default artifact directory (relative to the repo root, gitignored).
DEFAULT_MODELS_DIR = Path("server/models")

_UNSAFE_SEGMENT = re.compile(r"[^A-Za-z0-9._-]")


class UnknownFormatError(ValueError):
    """The requested export format is not implemented."""


@dataclass(frozen=True)
class Exporter:
    """One export format: file extension plus the writer for the model dict."""

    name: str
    extension: str
    write: Callable[[dict[str, Any], Path], None]


def _write_json(model: dict[str, Any], path: Path) -> None:
    """Write ``model`` as UTF-8 JSON with a stable key order and a final newline."""

    text = json.dumps(model, indent=2, ensure_ascii=False) + "\n"
    _atomic_write(path, text)


def _atomic_write(path: Path, text: str) -> None:
    """Write ``text`` so readers see either nothing or the complete file."""

    handle = tempfile.NamedTemporaryFile(
        mode="w",
        encoding="utf-8",
        dir=path.parent,
        prefix=f".{path.name}.",
        suffix=".tmp",
        delete=False,
    )
    temporary = Path(handle.name)
    try:
        with handle:
            handle.write(text)
        os.replace(temporary, path)
    except BaseException:
        temporary.unlink(missing_ok=True)
        raise


#: Implemented export formats. The registry is the public seam: adding a format
#: means adding one entry (and its writer), not changing the pipeline.
EXPORTERS: dict[str, Exporter] = {
    "json": Exporter(name="json", extension="json", write=_write_json),
}


def get_exporter(name: str) -> Exporter:
    """The exporter for ``name``; an unknown format raises :class:`UnknownFormatError`."""

    try:
        return EXPORTERS[name]
    except KeyError:
        known = ", ".join(sorted(EXPORTERS))
        raise UnknownFormatError(
            "unknown export format {name!r} (supported: {known})".format(
                name=name, known=known
            )
        ) from None


def utc_now_iso() -> str:
    """Current UTC timestamp in the registry/model format."""

    return datetime.now(timezone.utc).isoformat()


def build_model(
    club: ClubData,
    distribution: Distribution,
    *,
    threshold: float,
    epsilon: float,
    generated_at: str,
) -> dict[str, Any]:
    """The exported model document (field names are the app-facing contract)."""

    return {
        "club_id": club.club_id,
        "club_name": club.club_name,
        "unit": BASE_UNIT,
        "threshold": threshold,
        "epsilon": epsilon,
        "generated_at": generated_at,
        "sample_count": distribution.sample_count,
        "weights": [
            {"distance": distance, "weight": weight}
            for distance, weight in zip(distribution.distances, distribution.weights)
        ],
    }


def model_path(
    models_dir: str | Path, *, user_id: str, club_id: str, generated_at: str
) -> Path:
    """Target path ``<models_dir>/<user>/<club>/<utc timestamp>.json``.

    The timestamp carries microseconds so two runs in the same second do not
    overwrite each other's artifact.
    """

    directory = Path(models_dir) / _segment(user_id) / _segment(club_id)
    return directory / f"{_timestamp_stamp(generated_at)}.json"


def export_and_register(
    store: Storage,
    model: dict[str, Any],
    *,
    user_id: str,
    models_dir: str | Path = DEFAULT_MODELS_DIR,
    format: str = "json",
) -> Path:
    """Write the artifact and point the user's club registry entry at it.

    Returns the absolute path of the written file. Raises
    :class:`UnknownFormatError` before writing when ``format`` is unknown.
    """

    exporter = get_exporter(format)
    path = model_path(
        Path(models_dir).expanduser().resolve(),
        user_id=user_id,
        club_id=model["club_id"],
        generated_at=model["generated_at"],
    ).with_suffix(f".{exporter.extension}")
    path.parent.mkdir(parents=True, exist_ok=True)
    exporter.write(model, path)

    try:
        store.register_model(
            user_id=user_id,
            club_id=model["club_id"],
            club_name=model["club_name"],
            path=str(path),
            generated_at=model["generated_at"],
            sample_count=model["sample_count"],
            threshold=model["threshold"],
            epsilon=model["epsilon"],
            format=exporter.name,
        )
    except BaseException:
        # Keep "registry points at an existing file" true even on a failed write.
        path.unlink(missing_ok=True)
        raise
    return path


def _segment(value: str) -> str:
    """A safe single path segment (ids are opaque, but never trusted)."""

    cleaned = _UNSAFE_SEGMENT.sub("_", value).strip("._")
    return cleaned or "_"


def _timestamp_stamp(generated_at: str) -> str:
    moment = datetime.fromisoformat(generated_at)
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=timezone.utc)
    return moment.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
