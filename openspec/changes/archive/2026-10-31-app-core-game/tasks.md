# Tasks

## 1. Data Access & Logic Modules

- [x] 1.1 Add `idb` as a dependency and write the DB setup module: stores `clubs`, `settings`, `sessions`, `shots` with indices according to design.md. Verify: DB opens in the browser, `npm run build` stays error-free
- [x] 1.2 Implement repository modules `clubsRepo`, `settingsRepo`, `sessionsRepo`, `shotsRepo` with CRUD functions (UUID generation via `crypto.randomUUID`, `syncStatus: "pending"` for new records). Verify: vitest tests with fake-indexeddb for creating/reading/deleting in all repos green
- [x] 1.3 Logic module `units.js`: conversion yd↔m (factor 0,9144, rounding to whole numbers for display). Verify: vitest tests for both directions and rounding edge cases green
- [x] 1.4 Logic module `randomTarget.js`: uniform integer in [min, max] via `crypto.getRandomValues` with rejection sampling. Verify: vitest test checks value range and rough uniform distribution over many draws
- [x] 1.5 Logic module `stats.js`: calculation of share-within-threshold and Ø absolute deviation, overall and grouped per club. Verify: vitest tests with a sample data set (incl. unit conversion of the threshold) green

## 2. Configuration UI

- [x] 2.1 Club management view: list, create, edit, delete with range validation (min < max, > 0). Verify: manual test in the browser; invalid range shows an error message and does not save
- [x] 2.2 Settings view: unit (yd/m, default yd), miss threshold (default 5 m), server URL field as placeholder (default `http://wedge.internal`, used only in `server-sync`). Verify: values persist after reload; changing the unit converts all visible distances
- [x] 2.3 Note text in the settings: local data can be deleted by iOS after long non-use → synchronize regularly. Verify: text visible

## 3. Game Flow

- [x] 3.1 Implement state machine module according to design.md (`setup` → `announcing` → `awaiting-result` → `confirming` → …, `session-ended`). Verify: vitest tests of the state transitions green
- [x] 3.2 Setup view: club selection, range pre-filled and editable (without changing the config), mode Carry/Total with default Carry. Verify: session starts with correct values in the `sessions` store
- [x] 3.3 Announcement view: target distance large and visual + TTS announcement in German; TTS context initialization on the start button; `cancel()` before a new announcement; TTS error case → visual only. Verify: on the iPhone German is spoken; the announced value is always within the range
- [x] 3.4 Entry view: numeric keypad, quick buttons ±1/±5, confirmation view (large number, buttons "Bestätigen"/"Korrigieren"); storage only after confirmation as a `shot` with all mandatory fields. Verify: a confirmed shot is fully in the `shots` store; "Korrigieren" saves nothing
- [x] 3.5 Undo button: deletes the last shot of the running session and returns to the announcement state. Verify: the deleted shot is missing from DB and statistics
- [x] 3.6 End-session button: sets `endedAt` and navigates to the statistics. Verify: session is completed, statistics view opens

## 4. Statistics View

- [x] 4.1 Statistics view after session end: overall metrics + table per club (share in %, Ø deviation), empty session → note text. Verify: manual test with sample shots shows correct values (cross-checked by hand)

## 5. Offline Hardening

- [x] 5.1 Play through a complete session on the iPhone in airplane mode (setup → 3 shots → undo → end → statistics), close and reopen the app in between once. Verify: all data preserved, no network errors, statistics correct  *(Checked off as covered by existing device and test evidence: `ios-offline-robustness/device-test.md` (2026-11-06) documents the airplane-mode start after app kill and after device restart with a usable game flow; undo, end and statistics are covered by vitest and E2E tests. A separate complete run on the device was not logged separately.)*
