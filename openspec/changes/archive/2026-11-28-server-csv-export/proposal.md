# Proposal

## Why

The complete history lies on the server (sync deletes nothing locally, but "minimal local" removes synced sessions after the retention period; several devices/users will be added later). A server-side CSV export makes the entire data set exportable independently of the device – with the same session-own tolerance information as the app export.

## What Changes

- **Server: export endpoint** `GET /api/export` – delivers all stored shots as CSV in the uniform schema (incl. the session's tolerance columns, `within_threshold` computed server-side from the stored session threshold)
- **Server: single export** `GET /api/export?session=<id>` – only the shots of this session; unknown ID → 404
- **Auth**: both endpoints are protected by the shared secret (`Authorization: Bearer`); without or with a wrong secret → 401; if no secret is configured server-side, every export is rejected (fail closed)
- **App: button "Vom Server exportieren"** in the settings (visible with configured sync), loads the all-sessions export via the endpoint (fetch with auth header → blob download); the single export remains API-only (no app UI for it)
- **Format** identical to the app export: comma/dot/ISO/UTF-8, header, one row per shot

## Capabilities

### New Capabilities

- `e2e-tests`: Playwright E2E coverage of the change (see `specs/e2e-tests/spec.md`)

- `server-export`: server-side, secret-protected CSV export of the entire data set or of a single session in the uniform, self-describing schema – plus an app button for the all-sessions export

### Modified Capabilities

None. (Auth requirements of the sync endpoint live in the `server-sync` change; this change uses the same secret check.)

## Impact

- **`server/`:** export module (CSV serialisation, query via the storage layer), endpoints in the API factory, shared secret check (from `server-sync`), pytest tests
- **`app/`:** export service extension (fetch with bearer header, blob download), button in `configView` (only with configured sync), error handling (offline/unreachable/401)
- **Dependencies:** `server-sync` revision (data + auth + tolerance fields in the session payload) and `session-tolerance` (schema fields); this change is explicitly the last in the chain
