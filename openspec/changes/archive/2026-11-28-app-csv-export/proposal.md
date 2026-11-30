# Proposal

## Why

The training data should be exportable for external analysis (Excel, Numbers, pandas) and as a backup – fully offline, since the app is offline-first and the data lives locally in IndexedDB.

## What Changes

- **CSV export of a single session** via a button in the session summary
- **CSV export of all locally stored sessions** (one combined file) via a button in the settings
- **One row per shot**, session metadata repeated per row; identical schema for single and all-sessions export
- **Raw-value fidelity**: stored values and units without conversion/rounding; deviation as exact integer difference in the shot's unit
- **Self-describing schema** with the session's tolerance fields (`tolerance_mode`, `session_tolerance`, `tolerance_unit` – always filled) and `within_threshold`, computed from the session's own threshold (exact check)
- **Format**: comma-separated, dot decimal, ISO timestamp, UTF-8, header; file names `wedge-session-<datum>.csv` / `wedge-all-sessions-<datum>.csv`
- Export is fully offline (no server involved)

## Capabilities

### New Capabilities

- `e2e-tests`: Playwright E2E coverage of the change (see `specs/e2e-tests/spec.md`)

- `session-export`: app-side CSV export of single sessions and of all locally stored sessions – raw-value faithful, self-describing and offline

### Modified Capabilities

None. (The export buttons extend existing views without changing their requirements.)

## Impact

- **`app/`:** new CSV module (`logic/`), export service (reads sessions/shots from the repos), buttons in `statsView` (single export) and `configView` (export all), download via blob/anchor (iOS-Safari-compatible), tests
- **Dependency:** `session-tolerance` (session fields `toleranceMode`/`tolerance`/`toleranceUnit` and the exact within check); assumption: no legacy sessions without these fields
- **Composition:** `server-csv-export` uses the same schema server-side; together with the `server-sync` revision, the app export covers all unsynced sessions + synced sessions within the last retention period (with "minimal local"), and with "local first" the entire history
