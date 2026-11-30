# Design

## Context

Data lives locally in IndexedDB (`sessionsRepo`, `shotsRepo`); `session-tolerance` provides the session's own tolerance fields and the exact within check. The app is offline-first; iOS Safari is the target platform. See proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Raw-value faithful, self-describing CSV export (single + all), offline
- Identical schema for app and server export (reuse of the column definition)

**Non-Goals:**
- Server-side export (change `server-csv-export`)
- ZIP/multi-file export, other formats (JSON etc.)
- Export of the global settings (session data only)

## Decisions

1. **One row per shot, session metadata repeated.** Flat, analysis-friendly (Excel/pandas pivots). *Alternatives:* one row per session (rejected – loss of raw data); two files summary+detail (rejected – two downloads on iOS, unnecessary).

2. **Raw values in the stored unit, no rounding.** Target/actual as stored, `unit` per row (mixed units possible – user decision). `deviation` = |actual − target|, exact integer arithmetic in the shot unit. *Alternative:* display unit as in the statistics – rejected (user wants maximum precision).

3. **Self-describing tolerance columns, always filled.** `tolerance_mode`, `session_tolerance`, `tolerance_unit` (filled with the session unit also in percent mode – user decision). `within_threshold` is computed from the session threshold (exact check from `session-tolerance`), not from the current settings. *Alternative:* global threshold at export time – rejected (not reproducible).

4. **Uniform column set as a shared definition.** Order: `session_started, session_ended, club, mode, range_min, range_max, tolerance_mode, session_tolerance, tolerance_unit, shot_nr, target, actual, deviation, unit, within_threshold, synced`. Booleans as `yes`/`no`. `shot_nr` = order within the session by `createdAt`. The all-sessions export sorts sessions newest first (consistent with `session-history`). The same column definition is mirrored by the server export (design there).

5. **Format:** comma, dot decimal, ISO 8601 timestamps (as stored), UTF-8 without BOM, header; RFC 4180 quoting for fields containing comma/quote/newline. *Alternative:* semicolon for German Excel – rejected (standard CSV; user has confirmed the format).

6. **Download as blob + anchor click** (`URL.createObjectURL`, `download` attribute), iOS-Safari-compatible; one file per export (no ZIP). File names with date (`wedge-session-2026-11-27.csv`).

7. **UI placement (user decision):** "Alle exportieren" in the settings; single-export button in the session summary. No export button in the sessions overview.

8. **No legacy sessions** (user decision): sessions without tolerance fields do not exist; no fallback.

9. **Empty cases:** session without shots → header-only file; no sessions → notice, no file.

## Risks / Trade-offs

- [Mixed units in one file] → deliberate (raw-value fidelity); the `unit` column makes it unambiguous
- [iOS download behaviour (share sheet instead of file download)] → blob+anchor is the established path; manual iPhone test as verification
- [Large history in the all-sessions export] → small data volume (a few hundred bytes per shot); in-memory generation uncritical
- [Schema drift between app and server export] → shared column definition/documentation; both changes reference the same order

## Migration Plan

1. CSV module + export service with tests
2. Buttons in statsView/configView
3. Manual iPhone test (download/share, airplane mode)
4. Rollback: remove buttons; no data change
