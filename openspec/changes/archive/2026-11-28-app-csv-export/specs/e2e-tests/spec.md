# Spec Delta

## ADDED Requirements

### Requirement: E2E suite covers the app CSV export

The Playwright E2E suite (`app/e2e/csv-export.spec.js`) SHALL ensure that the single export in the session summary and the all-sessions export in the settings trigger a download with the correct file name and CSV content in a real browser against the built bundle – fully offline (service worker active, `context.setOffline(true)`). Downloads are caught via `page.waitForEvent('download')` and the content is checked via `download.createReadStream()` or as text.

#### Scenario: All E2E tests run green
- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `csv-export.spec.js`

#### Scenario: Single export in the session summary
- **WHEN** a session with 2 shots is played and ended and "CSV exportieren" (`#export-session-csv`) is clicked in the summary
- **THEN** a download event fires with the file-name pattern `wedge-session-<datum>.csv`; the content starts with the header row of the uniform schema and contains exactly 2 data rows (one per shot) with session metadata, tolerance columns and `within_threshold`

#### Scenario: All-sessions export in the settings
- **WHEN** "Alle exportieren" (`#export-all-csv`) is clicked in the settings
- **THEN** a download event fires with the file-name pattern `wedge-all-sessions-<datum>.csv`; the content contains one row per recorded shot of all local sessions

#### Scenario: Export works offline
- **WHEN** the service worker is active, `context.setOffline(true)` is set and a CSV export is triggered
- **THEN** the download is still delivered completely (no server involved)

#### Scenario: Empty case without sessions
- **WHEN** no sessions are stored locally and "Alle exportieren" is clicked
- **THEN** a notice appears (instead of a download) that no data is present
