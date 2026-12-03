"""Tests for the server CSV export (``GET /api/export``).

Covers schema fidelity, raw values, tolerance decisions (absolute/percent),
sorting, the session filter, empty cases and the fail-closed secret check.
The schema parity with the app export is checked directly against
``app/src/logic/csv.js``.
"""

from __future__ import annotations

import csv
import io
import re
from datetime import datetime, timezone
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from server.api import auth, create_app
from server.csv_export import CSV_COLUMNS, csv_field, export_file_name, format_number
from server.db import IMPLICIT_USER_ID, Storage
from server.messages import MESSAGES

SECRET = "export-secret"

REPO_ROOT = Path(__file__).resolve().parents[2]

# `Accept-Language` is deliberately ignored: the detail text is English for all.
LANGUAGE_HEADERS = [
    pytest.param({"Accept-Language": "de-DE"}, id="de"),
    pytest.param({"Accept-Language": "en-US"}, id="en"),
    pytest.param({}, id="no-header"),
]


@pytest.fixture
def storage(tmp_path) -> Storage:
    store = Storage(tmp_path / "wedge.db")
    store.init_schema()
    return store


@pytest.fixture
def client(storage, monkeypatch) -> TestClient:
    monkeypatch.setattr(auth, "get_sync_secret", lambda: SECRET)
    return TestClient(create_app(storage=storage))


def session_payload(
    session_id: str,
    *,
    started_at: str,
    ended_at: str | None = None,
    club_name: str = "SW",
    mode: str = "carry",
    range_min: float = 60,
    range_max: float = 110,
    unit: str = "yd",
    tolerance_mode: str = "percent",
    tolerance: float = 10,
    tolerance_unit: str = "yd",
) -> dict:
    return {
        "id": session_id,
        "clubId": "club-1",
        "clubName": club_name,
        "mode": mode,
        "rangeMin": range_min,
        "rangeMax": range_max,
        "unit": unit,
        "toleranceMode": tolerance_mode,
        "tolerance": tolerance,
        "toleranceUnit": tolerance_unit,
        "startedAt": started_at,
        "endedAt": ended_at,
    }


def shot_payload(
    shot_id: str,
    session_id: str,
    *,
    created_at: str,
    target: float,
    actual: float,
    unit: str = "yd",
    club_name: str = "SW",
    mode: str = "carry",
) -> dict:
    return {
        "id": shot_id,
        "sessionId": session_id,
        "clubId": "club-1",
        "clubName": club_name,
        "targetDistance": target,
        "actualDistance": actual,
        "unit": unit,
        "mode": mode,
        "createdAt": created_at,
    }


def seed(storage: Storage, sessions: list[dict], shots: list[dict]) -> None:
    storage.store_batch(
        user_id=IMPLICIT_USER_ID, clubs=[], sessions=sessions, shots=shots
    )


def auth_headers(secret: str = SECRET) -> dict[str, str]:
    return {"Authorization": f"Bearer {secret}"}


def parse_csv(text: str) -> list[list[str]]:
    return list(csv.reader(io.StringIO(text)))


def get_export(client: TestClient, *, session: str | None = None, secret: str = SECRET):
    url = "/api/export" if session is None else f"/api/export?session={session}"
    return client.get(url, headers=auth_headers(secret))


# --- Requirement: Export-Endpunkt für den gesamten Bestand --------------------


def test_all_export_has_header_and_one_row_per_shot(client, storage) -> None:
    sessions = [
        session_payload("old", started_at="2026-11-20T08:00:00.000Z"),
        session_payload("mid", started_at="2026-11-25T08:00:00.000Z"),
        session_payload("new", started_at="2026-11-27T08:00:00.000Z"),
    ]
    shots = []
    for session, count in zip(sessions, (7, 8, 10)):
        shots.extend(
            shot_payload(
                f"{session['id']}-shot-{index}",
                session["id"],
                created_at=f"{session['startedAt'][:11]}{(index + 1):02d}:00.000Z",
                target=80,
                actual=76,
            )
            for index in range(count)
        )
    seed(storage, sessions, shots)

    response = get_export(client)

    assert response.status_code == 200
    assert response.headers["content-type"] == "text/csv; charset=utf-8"
    assert re.fullmatch(
        r'attachment; filename="wedge-server-all-sessions-\d{4}-\d{2}-\d{2}\.csv"',
        response.headers["content-disposition"],
    )

    rows = parse_csv(response.text)
    assert rows[0] == CSV_COLUMNS
    assert len(rows) == 26  # 25 shots + header

    # Sessions newest first, shot_nr restarts at 1 per session.
    assert [row[0] for row in rows[1:11]] == ["2026-11-27T08:00:00.000Z"] * 10
    assert [row[0] for row in rows[11:19]] == ["2026-11-25T08:00:00.000Z"] * 8
    assert [row[0] for row in rows[19:]] == ["2026-11-20T08:00:00.000Z"] * 7
    assert [row[9] for row in rows[1:11]] == [str(n) for n in range(1, 11)]
    assert [row[9] for row in rows[11:19]] == [str(n) for n in range(1, 9)]
    assert [row[9] for row in rows[19:]] == [str(n) for n in range(1, 8)]

    # Server rows are synced by definition.
    assert all(row[15] == "yes" for row in rows[1:])


def test_percent_tolerance_decision_matches_spec(client, storage) -> None:
    seed(
        storage,
        [session_payload("s1", started_at="2026-11-27T10:00:00.000Z", tolerance=10)],
        [
            shot_payload(
                "hit",
                "s1",
                created_at="2026-11-27T10:01:00.000Z",
                target=80,
                actual=74,
            ),
            shot_payload(
                "miss",
                "s1",
                created_at="2026-11-27T10:02:00.000Z",
                target=80,
                actual=70,
            ),
        ],
    )

    rows = parse_csv(get_export(client).text)[1:]

    assert rows[0][6:9] == ["percent", "10", "yd"]
    assert [row[14] for row in rows] == ["yes", "no"]
    assert rows[0][12] == "6"  # deviation 80 - 74, raw


def test_absolute_tolerance_uses_stored_threshold(client, storage) -> None:
    seed(
        storage,
        [
            session_payload(
                "s1",
                started_at="2026-11-27T10:00:00.000Z",
                tolerance_mode="absolute",
                tolerance=5,
                tolerance_unit="yd",
            )
        ],
        [
            shot_payload("in", "s1", created_at="2026-11-27T10:01:00.000Z", target=80, actual=77),
            shot_payload("edge", "s1", created_at="2026-11-27T10:02:00.000Z", target=80, actual=75),
            shot_payload("out", "s1", created_at="2026-11-27T10:03:00.000Z", target=80, actual=74),
        ],
    )

    rows = parse_csv(get_export(client).text)[1:]

    assert [row[6] for row in rows] == ["absolute"] * 3
    assert [row[7] for row in rows] == ["5"] * 3
    assert [row[14] for row in rows] == ["yes", "yes", "no"]


def test_absolute_tolerance_is_converted_into_the_shot_unit(client, storage) -> None:
    # Session/threshold in meters, shots in yards: 5 m = 5.468 yd. The app
    # converts the threshold into the shot unit before comparing.
    seed(
        storage,
        [
            session_payload(
                "s1",
                started_at="2026-11-27T10:00:00.000Z",
                unit="yd",
                tolerance_mode="absolute",
                tolerance=5,
                tolerance_unit="m",
            )
        ],
        [
            shot_payload(
                "in", "s1", created_at="2026-11-27T10:01:00.000Z", target=80, actual=74.6
            ),
            shot_payload(
                "out", "s1", created_at="2026-11-27T10:02:00.000Z", target=80, actual=74
            ),
        ],
    )

    rows = parse_csv(get_export(client).text)[1:]

    assert rows[0][7:9] == ["5", "m"]
    assert [row[14] for row in rows] == ["yes", "no"]


def test_raw_values_are_not_rounded(client, storage) -> None:
    seed(
        storage,
        [session_payload("s1", started_at="2026-11-27T10:00:00.000Z")],
        [
            shot_payload(
                "s1-shot", "s1", created_at="2026-11-27T10:01:00.000Z", target=80.1, actual=74.3
            )
        ],
    )

    row = parse_csv(get_export(client).text)[1]

    assert row[10] == "80.1"
    assert row[11] == "74.3"
    # No rounding: the exact binary subtraction, rendered like JS String().
    assert row[12] == format_number(abs(80.1 - 74.3))
    assert row[12] != "5.8"


def test_rfc4180_quoting_of_text_fields(client, storage) -> None:
    seed(
        storage,
        [
            session_payload(
                "s1", started_at="2026-11-27T10:00:00.000Z", club_name='SW, "Pro"'
            )
        ],
        [shot_payload("s1-shot", "s1", created_at="2026-11-27T10:01:00.000Z", target=80, actual=76)],
    )

    text = get_export(client).text

    assert '"SW, ""Pro"""' in text
    assert parse_csv(text)[1][2] == 'SW, "Pro"'


def test_csv_field_unit_quoting() -> None:
    assert csv_field("plain") == "plain"
    assert csv_field("a,b") == '"a,b"'
    assert csv_field('a"b') == '"a""b"'
    assert csv_field("a\nb") == '"a\nb"'
    assert csv_field(None) == ""
    assert csv_field(80.0) == "80"
    assert csv_field(74.25) == "74.25"


def test_header_is_identical_to_the_app_export_schema() -> None:
    source = (REPO_ROOT / "app" / "src" / "logic" / "csv.js").read_text(encoding="utf-8")
    block = re.search(r"CSV_COLUMNS\s*=\s*\[(.*?)\]", source, re.S)
    assert block is not None, "CSV_COLUMNS not found in app/src/logic/csv.js"
    app_columns = re.findall(r"'([^']+)'", block.group(1))

    assert app_columns == CSV_COLUMNS


# --- Requirement: Einzel-Export per Query-Parameter --------------------------


def test_session_export_contains_only_that_sessions_shots(client, storage) -> None:
    seed(
        storage,
        [
            session_payload("a", started_at="2026-11-26T10:00:00.000Z"),
            session_payload("b", started_at="2026-11-27T10:00:00.000Z"),
        ],
        [
            shot_payload("a1", "a", created_at="2026-11-26T10:01:00.000Z", target=80, actual=74),
            shot_payload("a2", "a", created_at="2026-11-26T10:02:00.000Z", target=80, actual=70),
            shot_payload("b1", "b", created_at="2026-11-27T10:01:00.000Z", target=60, actual=60),
        ],
    )

    response = get_export(client, session="a")

    assert response.status_code == 200
    assert re.fullmatch(
        r'attachment; filename="wedge-server-session-2026-11-26\.csv"',
        response.headers["content-disposition"],
    )
    rows = parse_csv(response.text)
    assert rows[0] == CSV_COLUMNS
    assert [row[11] for row in rows[1:]] == ["74", "70"]
    assert [row[9] for row in rows[1:]] == ["1", "2"]


def test_unknown_session_is_404_without_csv(client, storage) -> None:
    response = get_export(client, session="does-not-exist")

    assert response.status_code == 404
    assert "session_started" not in response.text
    assert "not found" in response.json()["detail"]


@pytest.mark.parametrize("language_headers", LANGUAGE_HEADERS)
def test_unknown_session_404_detail_is_english(client, language_headers) -> None:
    response = client.get(
        "/api/export?session=does-not-exist",
        headers={**auth_headers(), **language_headers},
    )

    assert response.status_code == 404
    assert response.headers["content-type"] == "application/json"
    assert response.json() == {
        "detail": MESSAGES["session_not_found"].format(session="does-not-exist")
    }


def test_export_content_and_headers_do_not_depend_on_language(client, storage) -> None:
    seed(
        storage,
        [session_payload("s1", started_at="2026-11-27T10:00:00.000Z")],
        [shot_payload("s1-shot", "s1", created_at="2026-11-27T10:01:00.000Z", target=80, actual=74)],
    )

    german = client.get("/api/export", headers={**auth_headers(), "Accept-Language": "de"})
    english = client.get("/api/export", headers={**auth_headers(), "Accept-Language": "en"})

    assert german.status_code == english.status_code == 200
    # CSV stays English (shared schema) regardless of the request language.
    assert german.text == english.text
    assert german.headers["content-type"] == english.headers["content-type"]
    assert german.headers["content-disposition"] == english.headers["content-disposition"]


def test_known_session_without_shots_is_header_only(client, storage) -> None:
    seed(storage, [session_payload("empty", started_at="2026-11-27T10:00:00.000Z")], [])

    response = get_export(client, session="empty")

    assert response.status_code == 200
    assert response.text == ",".join(CSV_COLUMNS) + "\r\n"
    assert re.fullmatch(
        r'attachment; filename="wedge-server-session-2026-11-27\.csv"',
        response.headers["content-disposition"],
    )


def test_empty_database_is_header_only(client, storage) -> None:
    response = get_export(client)

    assert response.status_code == 200
    assert response.text == ",".join(CSV_COLUMNS) + "\r\n"


# --- Requirement: Secret-Schutz und Fail-Closed ------------------------------


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer wrong"}])
def test_export_without_or_with_wrong_secret_is_401(client, storage, headers) -> None:
    seed(
        storage,
        [session_payload("s1", started_at="2026-11-27T10:00:00.000Z")],
        [shot_payload("s1-shot", "s1", created_at="2026-11-27T10:01:00.000Z", target=80, actual=74)],
    )

    response = client.get("/api/export", headers=headers)

    assert response.status_code == 401
    assert "session_started" not in response.text
    assert "74" not in response.text


def test_export_session_filter_is_also_protected(client, storage) -> None:
    seed(storage, [session_payload("s1", started_at="2026-11-27T10:00:00.000Z")], [])

    response = client.get("/api/export?session=s1", headers={"Authorization": "Bearer wrong"})

    assert response.status_code == 401


def test_export_fails_closed_without_configured_secret(storage, monkeypatch) -> None:
    monkeypatch.setattr(auth, "get_sync_secret", lambda: None)
    client = TestClient(create_app(storage=storage))
    seed(
        storage,
        [session_payload("s1", started_at="2026-11-27T10:00:00.000Z")],
        [shot_payload("s1-shot", "s1", created_at="2026-11-27T10:01:00.000Z", target=80, actual=74)],
    )

    response = client.get("/api/export", headers=auth_headers(SECRET))

    assert response.status_code == 401
    assert "session_started" not in response.text


def test_health_stays_open_without_secret(storage, monkeypatch) -> None:
    monkeypatch.setattr(auth, "get_sync_secret", lambda: None)
    client = TestClient(create_app(storage=storage))

    assert client.get("/api/health").status_code == 200


# --- Filename helper ----------------------------------------------------------


def test_export_file_name_uses_session_start_for_single_export() -> None:
    now = datetime(2026, 12, 1, tzinfo=timezone.utc)
    session = {"started_at": "2026-11-27T23:30:00.000Z"}

    assert export_file_name(session, now) == "wedge-server-session-2026-11-27.csv"
    assert export_file_name(None, now) == "wedge-server-all-sessions-2026-12-01.csv"
