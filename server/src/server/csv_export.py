"""CSV-Serialisierung für den Server-Export (``GET /api/export``).

Das Schema ist exakt das des App-Exports (``app/src/logic/csv.js``): eine Zeile
pro Schlag, Session-Metadaten auf jeder Zeile, Komma-Trennung, CRLF nach
RFC 4180, UTF-8 ohne BOM und Punkt-Dezimal.

``within_threshold`` bildet ``isWithinTolerance`` aus
``app/src/logic/stats.js`` exakt nach (kein Runden): absolut vergleicht die
Abweichung mit der in Schlag-Einheit umgerechneten Session-Schwelle,
prozentual mit ``Ziel × Toleranz / 100``. Da der Server alle Rohwerte in der
gespeicherten Einheit hält, sind die Entscheidungen mit dem App-Export
identisch.

Die Zeilen kommen bereits mit Session-Kontext aus der Storage-Schicht
(``Storage.export_shots``); dieses Modul kennt kein SQL.
"""

from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any, Iterable, Mapping

#: Spalten-Reihenfolge des einheitlichen Exports (App und Server). Muss mit
#: ``CSV_COLUMNS`` in ``app/src/logic/csv.js`` übereinstimmen.
CSV_COLUMNS = [
    "session_started",
    "session_ended",
    "club",
    "mode",
    "range_min",
    "range_max",
    "tolerance_mode",
    "session_tolerance",
    "tolerance_unit",
    "shot_nr",
    "target",
    "actual",
    "deviation",
    "unit",
    "within_threshold",
    "synced",
]

# RFC 4180 uses CRLF between records; the trailing separator keeps the last
# row terminated as well (same as the app export).
CRLF = "\r\n"

# Same factor as app/src/logic/units.js (YD_TO_M).
_YD_TO_M = 0.9144

_EXPONENT_ZERO_PADDING = re.compile(r"e([+-])0+(\d+)$")


def convert(distance: float, from_unit: str | None, to_unit: str | None) -> float:
    """Convert a distance between ``yd`` and ``m`` like the app's ``convert``."""

    if from_unit == to_unit or not from_unit or not to_unit:
        return distance
    if from_unit == "yd" and to_unit == "m":
        return distance * _YD_TO_M
    if from_unit == "m" and to_unit == "yd":
        return distance / _YD_TO_M
    raise ValueError(f"Unsupported unit conversion: {from_unit} -> {to_unit}")


def format_number(value: float | int | None) -> str:
    """Render a stored number like JavaScript's ``String(number)``.

    Integral values lose the trailing ``.0`` (SQLite returns REAL columns as
    floats), other values use the shortest round-trip representation. Exponent
    forms are normalized to JavaScript's ``1e-7`` instead of Python's
    ``1e-07``.
    """

    if value is None:
        return ""
    if isinstance(value, int):
        return str(value)
    if value.is_integer():
        return str(int(value))
    return _EXPONENT_ZERO_PADDING.sub(r"e\1\2", repr(value))


def csv_field(value: Any) -> str:
    """Quote one field per RFC 4180 (comma, double quote or line break)."""

    if value is None:
        return ""
    if isinstance(value, bool):
        text = "true" if value else "false"
    elif isinstance(value, (int, float)):
        text = format_number(value)
    else:
        text = str(value)
    if any(char in text for char in ',"\r\n'):
        return '"' + text.replace('"', '""') + '"'
    return text


def to_csv(rows: Iterable[Iterable[Any]]) -> str:
    """Serialize rows into a CRLF-terminated CSV document."""

    return CRLF.join(",".join(csv_field(field) for field in row) for row in rows) + CRLF


def is_within_tolerance(row: Mapping[str, Any]) -> bool:
    """Exact session-tolerance check, mirroring ``isWithinTolerance``.

    ``row`` is one joined export row from ``Storage.export_shots``: shot unit,
    target/actual distances and the session's tolerance columns. No rounding is
    applied; the absolute threshold is converted into the shot's unit first.
    """

    target = row["target_distance"]
    actual = row["actual_distance"]
    shot_unit = row.get("shot_unit") or row.get("session_unit")
    deviation = abs(actual - target)

    tolerance = row.get("tolerance")
    if tolerance is None:
        # Legacy rows without tolerance behave like the app's JS coercion.
        tolerance = 0.0

    if row.get("tolerance_mode") == "percent":
        return deviation <= (target * tolerance) / 100

    tolerance_unit = row.get("tolerance_unit") or row.get("session_unit")
    threshold = convert(tolerance, tolerance_unit, shot_unit)
    return deviation <= threshold


def build_rows(rows: Iterable[Mapping[str, Any]]) -> list[list[Any]]:
    """Turn joined storage rows into CSV data rows (without header).

    ``rows`` arrive ordered session-newest-first and by ``created_at`` within a
    session (Storage does this). ``shot_nr`` restarts at 1 per session.
    """

    data_rows: list[list[Any]] = []
    shot_numbers: dict[str, int] = {}

    for row in rows:
        session_id = row["session_id"]
        shot_nr = shot_numbers.get(session_id, 0) + 1
        shot_numbers[session_id] = shot_nr

        target = row["target_distance"]
        actual = row["actual_distance"]
        data_rows.append(
            [
                row.get("started_at") or "",
                row.get("ended_at") or "",
                row.get("session_club_name") or row.get("shot_club_name") or "",
                row.get("session_mode") or row.get("shot_mode") or "",
                row.get("range_min"),
                row.get("range_max"),
                row.get("tolerance_mode"),
                row.get("tolerance"),
                row.get("tolerance_unit") or row.get("session_unit"),
                shot_nr,
                target,
                actual,
                abs(actual - target),
                row.get("shot_unit"),
                "yes" if is_within_tolerance(row) else "no",
                # Every stored server row was synced by definition.
                "yes",
            ]
        )

    return data_rows


def build_csv(rows: Iterable[Mapping[str, Any]]) -> str:
    """Build the full CSV document: header plus one row per shot."""

    return to_csv([CSV_COLUMNS, *build_rows(rows)])


def _date_part(value: str | None, fallback: datetime) -> str:
    """``YYYY-MM-DD`` from an ISO timestamp, otherwise the export day (UTC)."""

    if value and len(value) >= 10 and value[4] == "-" and value[7] == "-":
        return value[:10]
    return fallback.strftime("%Y-%m-%d")


def export_file_name(
    session: Mapping[str, Any] | None = None, now: datetime | None = None
) -> str:
    """Filename for the Content-Disposition header.

    All-export: ``wedge-server-all-sessions-<export-day>.csv``.
    Single session: ``wedge-server-session-<session-start-day>.csv``.
    """

    today = now or datetime.now(timezone.utc)
    if session is None:
        return f"wedge-server-all-sessions-{today.strftime('%Y-%m-%d')}.csv"
    return f"wedge-server-session-{_date_part(session.get('started_at'), today)}.csv"
