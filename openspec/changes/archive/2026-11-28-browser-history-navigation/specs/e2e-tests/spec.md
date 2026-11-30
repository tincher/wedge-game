# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E suite covers browser history, deep links and in-app back

The Playwright spec `app/e2e/navigation.spec.js` SHALL check routing against the built bundle: URL per screen, browser back/forward, settings subpages in the history, deep-link reload (also offline after an active service worker), in-app back without duplicate entries, draft safety as well as the restoration of session and statistics from the URL. The spec uses the helpers from `app/e2e/helpers/settings.js` (`openSettings`, `openUnit`, `openSync`, `addClub`, `readSettings`) and, for session tests, `installVoiceMocks`/`startSession` from `app/e2e/helpers/voiceMocks.js`; it sets the viewport to 390×844 like the other settings specs.

#### Scenario: Open settings, change URL, back

- **WHEN** the test opens the settings from the setup and executes `page.goBack()`
- **THEN** the fragment before the back is `#/einstellungen`, afterwards the setup is visible and the fragment empty

#### Scenario: Open sessions, change URL, back

- **WHEN** the test opens the sessions list from the setup and executes `page.goBack()`
- **THEN** the fragment before the back is `#/sessions`, afterwards the setup is visible again

#### Scenario: Forward restores the screen

- **WHEN** the test executes `page.goForward()` after the back
- **THEN** the previously left screen including fragment is visible again

#### Scenario: Browser back during a session

- **WHEN** the test starts a session, executes `page.goBack()` and then `page.goForward()`
- **THEN** the setup is visible after the back, and after the forward the session with numpad under the same `#/session/<id>` URL

#### Scenario: Settings subpage is in the history

- **WHEN** the test opens „Einheit und Schwelle“ from the index and executes `page.goBack()` twice
- **THEN** the index (`#/einstellungen`) is visible after the first back and the setup (`/`) after the second

#### Scenario: Deep-link reload restores the subpage

- **WHEN** the test opens `/#/einstellungen/sync` and reloads the page
- **THEN** the sync subpage is visible and the fragment unchanged

#### Scenario: Deep link works offline

- **WHEN** the service worker is active, the test goes offline and loads or reloads `/#/sessions`
- **THEN** the sessions list is visible (app shell from the precache)

#### Scenario: In-app back works with the history

- **WHEN** the test opens a subpage and taps `#config-back`
- **THEN** the index is visible, the fragment is `#/einstellungen`, and a subsequent browser back leads to the setup (no duplicate entry)

#### Scenario: Draft survives index and subpage

- **WHEN** the test taps a threshold on „Einheit und Schwelle“ and navigates to the index and back again
- **THEN** the tapped value is still in the field

#### Scenario: Browser back from the settings discards the draft

- **WHEN** the test types a URL on the sync subpage and then executes `page.goBack()` twice
- **THEN** the draft is preserved after the first back (index) and removed from the sessionStorage mirror after the second back (setup)

#### Scenario: No history entry from in-place renders

- **WHEN** the test saves on the sync subpage and compares the history length before/after
- **THEN** it is unchanged and the fragment the same

#### Scenario: Session reload resumes the session

- **WHEN** the test starts a session and reloads the session URL
- **THEN** the numpad is visible, the URL still shows `#/session/<id>` and the session is open

#### Scenario: Statistics reload loads from IndexedDB

- **WHEN** the test ends a session and reloads the statistics URL
- **THEN** the statistics show the same session and the same shots

#### Scenario: Existing flow without regression

- **WHEN** the test creates a club via the settings and leaves the page
- **THEN** the flow works as before and the URL follows the screens

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `navigation.spec.js` and the existing specs, without any existing spec having been weakened
