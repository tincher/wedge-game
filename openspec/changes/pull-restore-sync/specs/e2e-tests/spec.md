## ADDED Requirements

### Requirement: E2E suite covers the app-side restore flow

The Playwright spec `app/e2e/restore.spec.js` SHALL test the app-side pull and merge against a mocked server: `page.route('**/api/data', …)` delivers a controlled snapshot and `page.route('**/api/sync', …)` answers with ACK lists, so no real server is needed. Checked are: a sign-in on a fresh device pulls the snapshot and shows the restored history; an existing record is refreshed rather than duplicated; and locally-pending records are not deleted by the pull. The spec uses the shared helpers from `app/e2e/helpers/voiceMocks.js` and `app/e2e/helpers/settings.js`.

#### Scenario: Restore shows history on a fresh device

- **WHEN** the test signs in and `**/api/data` returns a snapshot with a session and its shots
- **THEN** the history view shows that session after the pull, with the records marked synced

#### Scenario: Pull does not duplicate or delete

- **WHEN** the snapshot contains a club ID already present locally and the device has a pending local record
- **THEN** the club is updated in place (no duplicate), and the pending record is retained

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `restore.spec.js`
