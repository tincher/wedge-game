# Spec Delta

## ADDED Requirements

### Requirement: E2E suite covers the app-side sync flow

The Playwright E2E suite (`app/e2e/sync.spec.js`) SHALL test the sync against a mocked server: `page.route('**/api/health', …)` and `page.route('**/api/sync', …)` deliver controlled responses (200 + ACK lists or 401), so that no real server is needed. Checked are auto-sync at session end, keep-and-mark (no deletion), error paths and retention.

#### Scenario: All E2E tests run green
- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `sync.spec.js`

#### Scenario: Auto-sync at session end with ACK marking
- **WHEN** sync is enabled in the settings (URL + secret), `POST /api/sync` answers with 200 and ACK lists, 2 shots are recorded and the session is ended
- **THEN** exactly one `POST /api/sync` with `Authorization: Bearer <secret>` and the batch (clubs, sessions, shots) is sent; afterwards the shots are marked locally as `synced` and still visible in the history (nothing deleted); the status display shows the last successful sync

#### Scenario: No sync when deactivated or offline
- **WHEN** sync is deactivated or `context.setOffline(true)` is active and a session is ended
- **THEN** no request to `/api/sync` is sent; the shots stay `pending`

#### Scenario: 401 leaves all data unchanged
- **WHEN** `/api/sync` answers with 401
- **THEN** an understandable error message appears; all shots stay locally `pending` and visible; no deletion

#### Scenario: Server unreachable leaves data unchanged
- **WHEN** `/api/sync` does not answer (route aborted / offline)
- **THEN** an error message appears; the local data set is unchanged

#### Scenario: Connection test in the settings
- **WHEN** "Verbindung testen" is clicked in the sync settings and `/api/health` delivers `{"status":"ok"}` or is unreachable
- **THEN** the UI shows "erreichbar" or an error message

#### Scenario: "minimal local" removes old synced sessions after a successful sync
- **WHEN** the storage mode "minimal-local" with a period of 0 days is set, a session was synced and a successful sync runs afterwards
- **THEN** the synced session (incl. its shots) is removed from the local history; with "local first" or offline it is preserved

#### Scenario: Manual sync button
- **WHEN** the manual button "Jetzt synchronisieren" is clicked despite enabled sync
- **THEN** a sync is triggered (same request/ACK check as with auto-sync)
