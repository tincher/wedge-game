# Spec Delta

## ADDED Requirements

### Requirement: E2E suite covers the server export button in the app

The Playwright E2E suite (`app/e2e/server-csv-export.spec.js`) SHALL test the app-side part of the server export: `page.route('**/api/export', …)` delivers a controlled CSV response or 401, so that no real server is needed. The server-side endpoint itself is covered via pytest (TestClient) (`server-csv-export` tasks 2.x).

#### Scenario: All E2E tests run green
- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `server-csv-export.spec.js`

#### Scenario: Button visible only with configured sync
- **WHEN** the app is opened
- **THEN** "Vom Server exportieren" (`#export-server-csv`) is not visible in the settings as long as no sync (URL + secret) is configured; after configuring it, the button is visible

#### Scenario: All-sessions export loads CSV with bearer header
- **WHEN** sync is configured, `GET /api/export` answers with a CSV and "Vom Server exportieren" is clicked
- **THEN** exactly one request with `Authorization: Bearer <secret>` goes to `/api/export`; a download event fires with CSV content (header + data rows); the request header is checkable in the route handler

#### Scenario: 401 shows an error message
- **WHEN** `/api/export` answers with 401 and the export button is clicked
- **THEN** an understandable error message appears (e.g. "nicht autorisiert"); no download is triggered

#### Scenario: Offline shows an error message
- **WHEN** `context.setOffline(true)` is active and the export button is clicked
- **THEN** an error message appears (server unreachable); no download, no data change
