# Tasks

## 1. Server: database layer

- [x] 1.1 DB module `db.py` as a replaceable storage layer: connection via `WEDGE_DB_PATH` (default `server/data/wedge.db`), schema via `CREATE TABLE IF NOT EXISTS` for `clubs`, `sessions` (incl. `tolerance_mode`, `tolerance`, `tolerance_unit`), `shots` per design.md. Verify: pytest creates a temporary DB and checks tables and tolerance columns
- [x] 1.2 Insert functions: `INSERT OR IGNORE` for sessions/shots, upsert for clubs, transactional; queries for the data set and single sessions (basis for `server-csv-export`). Verify: pytest – insert, double insert (no duplicate), club upsert green

## 2. Server: sync endpoint and auth

- [x] 2.1 Define Pydantic models for the batch (clubs, sessions incl. tolerance fields, shots). Verify: `/docs` shows the schema; invalid JSON → 422
- [x] 2.2 `POST /api/sync`: validation, one transaction per batch, ACK lists. Verify: pytest – success (200 + ACKs + data), double batch (no duplicates), invalid batch (422, DB empty)
- [x] 2.3 Shared secret check (`WEDGE_SYNC_SECRET`, bearer): without/wrong secret → 401, nothing stored; fail closed without a configured secret; `/api/health` remains open. Verify: pytest – all auth cases green

## 3. App: sync settings

- [x] 3.1 Settings fields: `syncEnabled` (default false), `serverUrl` (default: prefilled with the public Cloudflare production URL; never empty – empty URL = not configured, no same-origin fallback), `syncSecret`, `storageMode` ('local-first' default | 'minimal-local'), `retentionDays` (default 30). Verify: vitest – defaults and updates correct
- [x] 3.2 Sync section in `configView`: toggle, URL/secret input, storage mode choice, period input, connection test (`GET /api/health`), display of pending records and last sync. Verify: vitest + manual test – toggle off prevents any sync; connection test shows reachable/error

## 4. App: sync service

- [x] 4.1 `syncService.js`: snapshot pending (clubs → sessions → shots), fetch with bearer + 15 s timeout, ACK evaluation → marking as `synced` (no deletion), store `lastSync`; inflight guard. Verify: vitest with mocked fetch – request structure, marking of exactly the acked IDs, partial ACK marks only a subset
- [x] 4.2 Error paths: network/timeout/401/invalid response → change nothing, understandable message. Verify: vitest – all error cases leave data unchanged pending
- [x] 4.3 Cleanup module: only with "minimal-local", only synced sessions older than `retentionDays` (from startedAt), only after successful server contact; removes session + its shots. Verify: vitest with fake-indexeddb – local-first never cleanup; offline never cleanup; unsynced never cleanup; period boundary correct; 40 day synced session removed after successful sync
- [x] 4.4 Auto triggers: app open (online + configured) and session end (online + configured) trigger sync; manual button remains. Verify: vitest – trigger conditions (offline/off → no sync); session end triggers upload

## 5. End-to-end verification

- [x] 5.1 Integration test: start the server locally (or the stack from `docker-deployment`), enable sync with URL+secret, record 3 shots, end the session → auto-sync. Verify: data in SQLite (incl. tolerance), marked locally as synced and present, repetition creates no duplicates; server off → data stays pending
- [x] 5.2 Retention end to end: "minimal-local" with a short period, age a synced session (test clock), trigger a successful sync. Verify: old synced session removed locally, newer/unsynced remain; server unreachable → nothing removed — covered by `retention.test.js` (test clock: 40/60 days, unsynced remains) and `sync.spec.js` ("minimal local", 0 days, after successful sync); verified for real against the compose stack for 5.1
- [x] 5.3 E2E: `app/e2e/sync.spec.js` (Playwright, server via `page.route` mocks) according to the e2e-tests spec DELTA – auto-sync at session end with bearer header and ACK marking (keep-and-mark), no sync when deactivated/offline, 401/offline leave data pending, connection test, "minimal-local" cleanup, manual button. Verify: `npm run test:e2e` green, incl. new spec
- [x] 5.4 iPhone test against `tincher.de` (dev): enable sync, auto trigger on open/session end, airplane mode behaviour. Verify: sync successful, offline paths usable unchanged — not possible in this sandbox (no iPhone); manual test by lead/user — user iPhone test 2026-11-28 passed (sync, airplane mode, export)
