# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E suite covers start failure classes, watchdog and status recovery

The Playwright spec `app/e2e/startup-recovery.spec.js` SHALL check the three start error classes, the full-surface watchdog error surface including escalation and safe area, the time-limited preparation status as well as its retry on the built bundle. The spec works without a microphone, TTS or ASR model: it specifically blocks the app bundle (`**/assets/*.js`), `window.indexedDB`, the service worker registration (`**/sw.js`) or delays responses; the voice mocks from `app/e2e/helpers/voiceMocks.js` are not needed. For the sync notice the spec uses the helpers `openSettings`, `openSync` and `readSettings` from `app/e2e/helpers/settings.js` and configures sync as in `app/e2e/sync.spec.js`. `page.clock` (install + `fastForward`) makes watchdog and status deadlines deterministic. The existing `app/e2e/startup.spec.js` SHALL be adapted to the new anatomy (heading plus cause line instead of a single `#boot-text` message, error state instead of permanent „Wird vorbereitet …“ with a blocked registration), without weakening its previous assurances.

#### Scenario: Start error names the storage class in German

- **WHEN** the spec removes `window.indexedDB` before loading and opens `/`
- **THEN** `section.boot-error` shows the heading „Die App konnte nicht gestartet werden.“, the cause line „Der Speicher der App ist nicht verfügbar.“, the action line „Schließe den Privatmodus oder gib Speicher frei und lade die App neu.“ and „Erneut laden“; „Technische Details“ is closed and the visible cause line contains no English engine text

#### Scenario: Full storage is named as such

- **WHEN** the spec makes `indexedDB.open` fail with a `QuotaExceededError`
- **THEN** the error surface shows „Der Gerätespeicher ist voll.“ and „Gib Speicher frei und lade die App neu.“

#### Scenario: Watchdog shows a surface with details

- **WHEN** the spec aborts the app bundle, installs `page.clock` and fast-forwards 10 100 ms
- **THEN** `#boot` has the class `boot-failed`, shows the heading „Die App konnte nicht geladen werden.“, the cause line, a `details` with „Details“, and `#boot-retry` is visible; „Wird geladen …“ is no longer visible

#### Scenario: Watchdog action lies in the lower third at 320 px

- **WHEN** the spec renders the watchdog surface at 320×568
- **THEN** `#boot-retry` is fully within the viewport and its top edge lies below 378 px

#### Scenario: Second failure escalates

- **WHEN** the watchdog surface appears, the spec clicks „Erneut laden“, the app does not render again and the deadline expires again
- **THEN** the cause line reads „Auch nach dem Neuladen wurde die App nicht geladen. Öffne sie mit Internetverbindung, damit sie sich speichern kann, und lade danach neu.“, and `sessionStorage` contains the incremented attempt number

#### Scenario: Successful start clears the attempt counter

- **WHEN** the spec sets the attempt number before loading and the app starts normally
- **THEN** the `sessionStorage` entry is removed

#### Scenario: Safe area keeps both actions clear

- **WHEN** the spec sets `--safe-bottom: 34px` and measures the watchdog as well as the start error surface at 390×844
- **THEN** `#boot-retry` or `.boot-error-retry` respectively ends at least 50 px above the viewport lower edge

#### Scenario: Rejected registration ends „Wird vorbereitet …“

- **WHEN** the spec aborts `**/sw.js` and opens `/`
- **THEN** `.status-bar.failed` shows „Offline-Modus konnte nicht eingerichtet werden.“, the notice „Die App funktioniert weiter, ist aber nicht offline verfügbar.“ and the button „Erneut versuchen“

#### Scenario: Hanging registration ends after 15 s

- **WHEN** the spec lets the `sw.js` response hang, installs `page.clock` and fast-forwards 15 100 ms
- **THEN** the status line switches to the error state

#### Scenario: Running installation stays in preparation

- **WHEN** the spec reports an installing registration after loading and fast-forwards 15 100 ms
- **THEN** the status line still shows „Wird vorbereitet …“ and no error class

#### Scenario: Retry resets the status

- **WHEN** the spec clicks „Erneut versuchen“ in the error state and lets the second `sw.js` response hang
- **THEN** the status line shows „Wird vorbereitet …“ again, and another `sw.js` request was started

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `startup-recovery.spec.js` and the adapted `startup.spec.js`

### Requirement: E2E suite covers the quiet sync notice

The Playwright spec `app/e2e/startup-recovery.spec.js` SHALL check the sync error banner on the built bundle: grid instead of edge-to-edge, neutral surface with amber accent instead of danger red, `role="alert"`, German message without HTTP code, dismiss and „Erneut synchronisieren“. The spec mocks `/api/health` and `/api/sync` via `page.route` like `app/e2e/sync.spec.js` and uses `openSettings`, `openSync` and `readSettings` from `app/e2e/helpers/settings.js` to configure sync. The 401 copy assertion in `app/e2e/sync.spec.js` SHALL be switched to the new message (still „Sync abgelehnt“, „Secret“ and „Daten bleiben lokal“, additionally no „401“ in the message text), without changing the data assurances.

#### Scenario: Notice sits in the grid and is not red

- **WHEN** sync is configured, `/api/sync` answers with 401 and a session is ended
- **THEN** `.error-banner-sync` lies at least 16 px away from the left and right viewport edge, and its computed background color is not `--danger`

#### Scenario: Message leads with the action

- **WHEN** the sync notice appears
- **THEN** its text reads „Sync abgelehnt: Server-URL und Secret prüfen. Daten bleiben lokal.“ and contains neither „401“ nor an English error message

#### Scenario: Contrast of the notice meets AA

- **WHEN** the spec calculates the foreground and background color of the sync notice
- **THEN** the contrast ratio is at least 4.5:1

#### Scenario: Dismiss removes only the notice

- **WHEN** the spec clicks „Schließen“
- **THEN** `.error-banner-sync` is no longer in the DOM, the setup stays visible and the shots remain stored unchanged

#### Scenario: Resync sends another sync

- **WHEN** the spec clicks „Erneut synchronisieren“
- **THEN** exactly one more `POST /api/sync` with `Authorization: Bearer <secret>` goes to the server

#### Scenario: New error appears after dismissal

- **WHEN** the notice was dismissed and another sync rejects with 401
- **THEN** `.error-banner-sync` appears again with the same message

#### Scenario: Data error stays red

- **WHEN** a data/load error (not a sync error) appears as a banner
- **THEN** the banner still uses the danger background color and not the sync styling

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `startup-recovery.spec.js`, `sync.spec.js` and `startup.spec.js`

### Requirement: E2E suite proves stable live regions

The Playwright spec `app/e2e/startup-recovery.spec.js` SHALL prove that status line and error banner are not rebuilt on renders and navigation without a state change. It compares the node identity across a screen change (setup → settings → setup) and observes the text node of the status line with a `MutationObserver`; for the banner it counts the `[role="alert"]` nodes after an unrelated render. The spec sets the viewport to 390×844 and uses `openSettings` from `app/e2e/helpers/settings.js`.

#### Scenario: Status line stays the same node

- **WHEN** the spec notes the `.status-bar` node before the navigation, opens the settings and returns
- **THEN** `document.querySelector('.status-bar')` is the same node

#### Scenario: Unchanged status triggers no text change

- **WHEN** the status line shows „Offline-fähig“ and the spec performs a screen change without a status change
- **THEN** the `MutationObserver` has recorded no text change at the status line

#### Scenario: The same error is not announced twice

- **WHEN** a sync error is displayed and the spec triggers an unrelated render (e.g. open a view and go back)
- **THEN** exactly one `[role="alert"]` node exists, and it is the same node as before

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `startup-recovery.spec.js`, `startup.spec.js`, `sync.spec.js` and `navigation.spec.js`
