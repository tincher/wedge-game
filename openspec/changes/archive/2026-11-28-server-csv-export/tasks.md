# Tasks

## 1. Server: export module

- [x] 1.1 CSV serialisation in the uniform schema (columns/order as in `app-csv-export` design.md decision 4): session metadata, tolerance columns always filled, `deviation` exactly in shot unit, `within_threshold` from the stored session threshold (exact check, absolute/percentage), `synced`=yes, sorting newest first. Verify: pytest – schema, raw-value fidelity, percent/absolute decision (target 80/actual 74: 10 % yes, 5 yd no), RFC 4180 quoting
- [x] 1.2 Queries via the storage layer: all shots with session context; single export by session ID. Verify: pytest with temporary DB – correct row counts, unknown ID empty

## 2. Server: endpoints and auth

- [x] 2.1 `GET /api/export` and `GET /api/export?session=<id>` in the API factory; `text/csv; charset=utf-8`, Content-Disposition file name; 404 for an unknown session ID; header-only for a session without shots. Verify: pytest (TestClient) – 200 + CSV, 404, empty case
- [x] 2.2 Bearer check (reused from sync): missing/wrong secret → 401 without data; fail closed without a configured `WEDGE_SYNC_SECRET`. Verify: pytest – 401 cases and fail-closed green

## 3. App: server export

- [x] 3.1 Export service: fetch of the all-sessions export with bearer secret (15 s timeout), blob download with file name; error handling (network/401/404) with understandable messages. Verify: vitest with mocked fetch – header correct, download triggered, error cases show a message
- [x] 3.2 `configView`: button "Vom Server exportieren", visible only with configured sync; wired in `app.js`. Verify: vitest – visibility coupled to the sync configuration, click triggers the export

## 4. Verification

- [x] 4.1 Server suite (`uv run pytest`) and app suite (`npm test`) green. Verify: both runs without errors
- [x] 4.2 E2E: `app/e2e/server-csv-export.spec.js` (Playwright, `/api/export` via `page.route` mocks) according to the e2e-tests spec DELTA – button visible only with configured sync, all-sessions export with bearer header as download, 401 and offline error messages. Verify: `npm run test:e2e` green, incl. new spec
- [x] 4.3 End to end: record a session → sync → load the server export → compare structure and values with the app export of the same session. Verify: columns and values identical; single export via API delivers only this session; 401 without a secret
