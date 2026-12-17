## ADDED Requirements

### Requirement: E2E suite covers the in-app privacy notice

The Playwright spec `app/e2e/privacy.spec.js` SHALL cover the privacy notice end to end using the shared language fixture (`app/e2e/helpers/lang.js`) and settings helpers (`app/e2e/helpers/settings.js`): the settings index footer link (`#open-privacy`) is visible and opens the notice at `#/datenschutz`; the German notice shows the title „Datenschutzerklärung“, key sections (local storage, no cookies/tracking, on-device audio, sync recipients, erasure by email, supervisory authority) and the `[PLATZHALTER:` markers when no runtime config is available; back returns to the settings index; the English notice shows “Privacy Notice”, the corresponding key statements and the `[PLACEHOLDER:` markers after pinning the browser language to English; a mocked `GET /api/legal-config` response renders the configured operator identity instead of placeholders and is cached locally for an offline reload; a deep link to `#/datenschutz` works and back falls back to setup.

#### Scenario: Footer link opens the German notice

- **WHEN** the test opens the settings index in the German UI and clicks `#open-privacy`
- **THEN** the URL fragment is `#/datenschutz`, the heading is „Datenschutzerklärung“ and the notice content with the `[PLATZHALTER:` markers is visible

#### Scenario: Runtime identity is rendered and cached offline

- **WHEN** the test intercepts `GET /api/legal-config` with a configured identity, loads the app, waits for the service worker and then reloads offline
- **THEN** the notice shows the configured identity instead of the placeholder markers, online and after the offline reload

#### Scenario: Back returns to the settings index

- **WHEN** the test opens the notice from the settings index and clicks `#privacy-back`
- **THEN** the settings index is visible again and the fragment reads `#/einstellungen`

#### Scenario: English notice

- **WHEN** the test loads the notice in the English UI
- **THEN** the heading is “Privacy Notice”, the key statements and the `[PLACEHOLDER:` markers are visible

#### Scenario: Deep link falls back to setup on back

- **WHEN** the test opens `/#/datenschutz` directly and clicks `#privacy-back`
- **THEN** the setup screen is visible and the URL has no privacy fragment

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `privacy.spec.js`
