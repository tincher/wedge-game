# Tasks

## 1. CSV logic

- [x] 1.1 Module `logic/csv.js`: RFC 4180 quoting, header + rows, comma/dot/ISO/UTF-8. Verify: vitest – quoting of comma/quote/newline, empty fields, decimal numbers
- [x] 1.2 Build export rows according to schema (design.md decision 4): session metadata, tolerance columns (always filled), `deviation` exactly in the shot unit, `within_threshold` from the session's own threshold (exact check, reused from `session-tolerance`), `synced` yes/no, `shot_nr` by createdAt. Verify: vitest – schema order, raw-value fidelity with mixed units, percent/absolute decision (target 80/actual 74: 10 % yes, 5 yd no)

## 2. Export service

- [x] 2.1 `exportSessionCsv(sessionId)`: reads session + shots from the repos, produces the file content; session without shots → header-only. Verify: vitest with fake-indexeddb – correct row count and contents
- [x] 2.2 `exportAllSessionsCsv()`: all local sessions (newest first), combined file; no sessions → notice instead of a file. Verify: vitest – 3 sessions/25 shots → 25 rows; empty case correct
- [x] 2.3 Download helper: blob + anchor click with file name `wedge-session-<datum>.csv` / `wedge-all-sessions-<datum>.csv`. Verify: vitest (jsdom) – blob type text/csv, download attribute set

## 3. UI

- [x] 3.1 `statsView`: button "CSV exportieren" (single export of the displayed session), wired in `app.js`. Verify: vitest – button present, click triggers export with the correct session ID
- [x] 3.2 `configView`: button "Alle exportieren" in the settings section, wired in `app.js`; notice when there are no sessions. Verify: vitest – click triggers the all-sessions export, empty case shows notice

## 4. Verification

- [x] 4.1 App suite green (`npm test`); open the export file in a spreadsheet (columns, header, umlauts). Verify: suite green; file valid
- [x] 4.2 E2E: `app/e2e/csv-export.spec.js` (Playwright) according to the e2e-tests spec DELTA – single export in the summary and all-sessions export in the settings as download events with file-name pattern and CSV content (header + one row per shot), offline operation, empty case. Verify: `npm run test:e2e` green, including the new spec
- [x] 4.3 Manual iPhone test: single and all-sessions export in airplane mode, check download/share behaviour. Verify: files arrive completely, offline operation works — user iPhone test 2026-11-28 passed
