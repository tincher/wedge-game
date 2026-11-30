## ADDED Requirements

### Requirement: E2E suite proves that a stored markup payload is not executed

The Playwright suite SHALL carry its own security regression in `app/e2e/security.spec.js`. It SHALL create a club with a markup payload directly in IndexedDB (via the existing helpers in `app/e2e/helpers/`), reload the app and open all views that render the club name: setup (`/`), running session (`#/session/<id>`), sessions list (`#/sessions`) and session statistics (`#/statistik/<id>`). The spec MUST run without a real microphone and without TTS and use `app/e2e/helpers/voiceMocks.js` when a session with voice input is needed. It SHALL check for `window.__xss` markers that an injected `onerror` or `onfocus` handler would set.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/security.spec.js`

#### Scenario: Payload club is not executed on any view

- **WHEN** `app/e2e/security.spec.js` creates a club with `<img src=x onerror="window.__xss=1">` and opens setup, session, sessions list and statistics
- **THEN** `window.__xss` remains undefined on every view, and no view reports a page error

#### Scenario: Literal stays visible

- **WHEN** the sessions list renders the payload club
- **THEN** the row contains the complete name as text and no additional `img` or `svg` element

#### Scenario: Attributes hold the name

- **WHEN** a club name contains quotation marks and `onfocus=`
- **THEN** `window.__xss` remains undefined and the accessible name of the row button contains the complete name

#### Scenario: CSP blocks inline handlers

- **WHEN** the test injects an `<img onerror>` element into the page
- **THEN** a CSP violation appears in the console and no handler runs
