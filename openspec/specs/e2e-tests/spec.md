# E2E Tests Specification

## Purpose

The Playwright E2E suite (`app/e2e/`) is the executable regression net for the offline-first hands-free session flow of the PWA: It ensures that the flow specified in `voice-shot-entry` and `practice-session` (auto-listening after the target announcement, `confirming-countdown` with auto-confirmation, manual override, "Beenden" in all states) works in a real browser against the built bundle – without a real microphone, without TTS and without a downloaded ASR model.

## Requirements

### Requirement: E2E suite fully covers the hands-free flow

The E2E suite SHALL cover the complete session flow according to the archived change `hands-free-voice-input`: session start automatically switches into input mode (`awaiting-result`) and starts continuous listening; a value recognized by voice appears in the `confirming-countdown` state and is stored automatically after the countdown expires; manual numpad entries overwrite recognized voice values; "Beenden" is available in every session state and ends the session. No E2E test may expect the old push-to-talk UI (`#voice-input` button, explicit "Eingeben" click after session start, `confirming` state without countdown).

#### Scenario: All E2E tests run green
- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including the voice specs

#### Scenario: Session start lands directly in input mode
- **WHEN** the E2E test starts a session (create club, click "Session starten")
- **THEN** the numpad (`.numpad`) is visible without a further click and, with voice enabled, the status "Hört zu …" (`.voice-status`) is shown

#### Scenario: Voice value recognized and auto-confirmed without button press
- **WHEN** the voice mock delivers a transcript such as "dreiundsiebzig" and the session runs
- **THEN** the value 73 appears in the `confirming-countdown` state (`.confirm-value`, label "Erkannte Distanz", `.countdown`) and after the countdown expires (5 s) the shot is stored (header counts "1 Schläge") and the next target shown

#### Scenario: Manual input overwrites the voice value
- **WHEN** a voice value is shown in the countdown and the test taps numpad keys and clicks "Weiter"
- **THEN** the manual value is shown in the `confirming-countdown` state and stored after countdown/"Bestätigen"

#### Scenario: "Beenden" in every session state
- **WHEN** the test clicks "Beenden" (`#end-session`) in `awaiting-result` or `confirming-countdown`
- **THEN** the app switches into the session summary (stats view)

### Requirement: Deterministic voice/TTS mocks without external resources

The E2E suite SHALL fully mock the microphone, the ASR pipeline and the speech output, so that tests run offline, fast and deterministically: `window.__E2E_VOICE_MOCK__` skips model loading, `window.__e2eTranscribe` delivers the transcript (as a single value or a queue for several recognitions per session), `navigator.mediaDevices.getUserMedia` delivers a fake stream, `MediaRecorder` is mocked as a class with `start(timeslice)`/`requestData()`/`stop()` that periodically delivers growing audio chunks to `ondataavailable`, and `speechSynthesis`/`SpeechSynthesisUtterance` are mocked so that `speak()` fires `onend` immediately (so that TTS announcements do not delay the countdown beyond the watchdog). The `MediaRecorder` mock and the other mocks SHALL lie in a shared helper file (e.g. `app/e2e/helpers/voiceMocks.js`) and be imported by all voice specs.

#### Scenario: No network access in the voice test
- **WHEN** a voice E2E test runs
- **THEN** no ASR model is downloaded and no real microphone/TTS API is used (all accesses go through the installed mocks)

#### Scenario: Several speech recognitions per session
- **WHEN** the mock receives a transcript queue (e.g. ["dreiundsiebzig", "fünfundachtzig"])
- **THEN** every received audio chunk sequence delivers the next transcript of the queue, so that correction by voice during the countdown is testable

#### Scenario: TTS announcement does not block the countdown
- **WHEN** the app outputs a target announcement or value announcement via `speechSynthesis.speak()` in the test
- **THEN** the mock fires `onend` immediately, so that `isSpeaking` is reset and the countdown expires deterministically after 5 s (or per test configuration)

### Requirement: Voice-disabled fallback is E2E-tested

The E2E suite SHALL cover that with voice input disabled no listening starts, no voice status is shown and manual input (numpad, ±, "Weiter", "Bestätigen"/countdown, "Beenden") works fully.

#### Scenario: Numpad flow without enabled voice
- **WHEN** voice input is disabled in the settings and the test starts a session
- **THEN** the numpad is visible, no `.voice-status` with "Hört zu" appears, and a numpad entry with "Weiter" lands in the `confirming-countdown` state and is stored

### Requirement: E2E suite stays maintainable and fast

The voice specs SHALL use shared setup helpers (create club, enable voice, start session), so that changes to the setup are maintained in only one place. The countdown duration (`CONFIRM_DELAY_MS`, 5000 ms) SHALL not be strained by long real waiting times in the tests – either the countdown is skipped via "Bestätigen" click or the waiting time is explicitly and generously timed out (Playwright default timeouts raised where necessary).

#### Scenario: Setup helpers maintained centrally
- **WHEN** the setup UI changes (e.g. new button text)
- **THEN** only the shared helper file has to be adjusted, not every spec individually

#### Scenario: Countdown tests are not flaky
- **WHEN** a test waits for the auto-confirmation after the countdown
- **THEN** it uses `expect(...).toHaveCount(..., { timeout: ... })` with sufficient buffer (countdown 5 s + TTS mock + rendering) and is stable in repeated runs

### Requirement: E2E suite stays green with a varlock-configured server

Since `varlock-env-config` intends no app code change, the existing Playwright suite SHALL ensure that the app runs with a server that was started via `varlock run --` with validated, typed configuration. The E2E aspect is a smoke test (`app/e2e/env-config.spec.js`, optionally as a CI step): server via `varlock run -- uv run uvicorn …`, app build via `vite preview`; it is checked that health check and a sync/export endpoint are reachable via the server configured this way and that sensitive values do not land in logs.

#### Scenario: All E2E tests run green
- **WHEN** the server is started via `varlock run --` and `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures)

#### Scenario: Server starts only with valid configuration
- **WHEN** `varlock run -- uv run uvicorn server.api:create_app --factory …` is executed with an invalid value (e.g. non-numeric `WEDGE_PORT`)
- **THEN** the start aborts with an error message naming the variable and the expected type; without the `varlock run` prefix the start likewise fails (no silent defaults) – checked as a shell/CI step, not as a Playwright test

#### Scenario: Secret redaction in server logs
- **WHEN** the server runs via `varlock run --` and a process outputs the value of `WEDGE_SYNC_SECRET`
- **THEN** the redacted value appears in the log output, not the secret (shell/CI step)

#### Scenario: App behavior unchanged
- **WHEN** the app runs against the varlock-configured server (health check green)
- **THEN** session flow and offline operation work as specified in the rest of the E2E suite

### Requirement: E2E suite covers the session's own failure threshold

The Playwright E2E suite (`app/e2e/session-tolerance.spec.js`) SHALL ensure that the mode/threshold from the settings is correctly prefilled into the session setup, can be overridden there per session (without changing the settings) and that the session summary calculates the hit quality according to the session's own, exact threshold. All tests run against the built bundle with the voice mocks from `app/e2e/helpers/voiceMocks.js`.

#### Scenario: All E2E tests run green
- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `session-tolerance.spec.js`

#### Scenario: Settings mode is prefilled into the setup
- **WHEN** the threshold mode is set to "prozentual" with value 10 and saved in the settings and a session is started afterwards
- **THEN** the session setup (`.setup-view`) shows the mode "prozentual" and the value 10 prefilled

#### Scenario: Setup override changes only the session, not the settings
- **WHEN** the threshold value is changed to 5 in the session setup and the session is started
- **THEN** the session uses the threshold 5; after the session end the settings still show the value 10

#### Scenario: Percentage threshold decides the hit quality exactly
- **WHEN** a club with range 70–90 is configured, the session runs with percentage threshold 10 %, shots are entered via the numpad (e.g. target 80, actual 74 → within at 10 %, actual 70 → outside) and the session is ended
- **THEN** the session summary shows the hit rate exactly according to the percentage rule (74 at target 80 counts as a hit, 70 does not), without rounding

#### Scenario: Absolute threshold follows the session unit
- **WHEN** the display unit is yards, the absolute threshold is 5 in the display unit and a session is started
- **THEN** the session stores the threshold as 5 yd (no conversion needed); the summary evaluates with this value

#### Scenario: Session threshold survives reload
- **WHEN** a session with an overridden threshold is ended and the app is reloaded
- **THEN** the reopened session summary shows the same threshold and the same hit rate as before the reload

### Requirement: E2E suite checks the production build behind the Caddy proxy

The Playwright E2E suite (`app/e2e/deployment.spec.js`) SHALL run against the near-production stack: `docker compose up -d` (Caddy on a test port, e.g. 8080, proxies `/api/*` to the FastAPI container), Playwright `baseURL` overridden to this port via env. This ensures that the production build (service worker, precache incl. Vosk model, same-origin `/api`) works in the container setup – not only under `vite preview`.

#### Scenario: All E2E tests run green
- **WHEN** the stack runs and `E2E_BASE_URL=http://localhost:8080 npx playwright test e2e/deployment.spec.js` is executed
- **THEN** all tests pass (0 failures)

#### Scenario: App shell and service worker from the container
- **WHEN** the app is loaded under the Caddy port and the service worker is activated
- **THEN** app shell, `sw.js` and the Vosk model zips are reachable via Caddy (no 404, correct MIME type); after `context.setOffline(true)` + reload the app works (offline-first also in the deployment)

#### Scenario: Same-origin API routing via Caddy
- **WHEN** `GET /api/health` is called via the Caddy port
- **THEN** the FastAPI container answers with `{"status": "ok"}` (proxy rule `/api/*` applies, no CORS needed)

#### Scenario: Persistence across container restart
- **WHEN** data is stored via the API, `docker compose up -d --force-recreate` is executed and it is queried again
- **THEN** the data set is unchanged (SQLite volume)

Note: This spec runs only when the stack is started locally (guard via `process.env.E2E_BASE_URL` or `test.skip`), so that `npm run test:e2e` stays green unchanged without Docker.

### Requirement: E2E suite covers the app-side sync flow

The Playwright E2E suite (`app/e2e/sync.spec.js`) SHALL test the sync against a mocked server: `page.route('**/api/health', …)` and `page.route('**/api/sync', …)` deliver controlled responses (200 + ACK lists or 401), so that no real server is needed. Checked are auto-sync at session end, keep-and-mark (no deletion), error paths and the retention.

#### Scenario: All E2E tests run green
- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `sync.spec.js`

#### Scenario: Auto-sync at session end with ACK marking
- **WHEN** sync is enabled in the settings (URL + secret), `POST /api/sync` answers with 200 and ACK lists, 2 shots are recorded and the session is ended
- **THEN** exactly one `POST /api/sync` with `Authorization: Bearer <secret>` and the batch (clubs, sessions, shots) is sent; afterwards the shots are marked locally as `synced` and still visible in the history (nothing deleted); the status display shows the last successful sync

#### Scenario: No sync when disabled or offline
- **WHEN** sync is disabled or `context.setOffline(true)` is active and a session is ended
- **THEN** no request to `/api/sync` is sent; the shots stay `pending`

#### Scenario: 401 leaves all data unchanged
- **WHEN** `/api/sync` answers with 401
- **THEN** an understandable error message appears; all shots stay locally `pending` and visible; no deletion

#### Scenario: Server not reachable leaves data unchanged
- **WHEN** `/api/sync` does not answer (route aborted / offline)
- **THEN** an error message appears; the local data set is unchanged

#### Scenario: Connection test in the settings
- **WHEN** "Verbindung testen" is clicked in the sync settings and `/api/health` delivers `{"status":"ok"}` or is not reachable
- **THEN** the UI shows "erreichbar" or an error message

#### Scenario: "minimal local" removes old synced sessions after a successful sync
- **WHEN** storage mode "minimal-local" with a period of 0 days is set, a session was synced and a successful sync runs afterwards
- **THEN** the synced session (incl. its shots) is removed from the local history; with "local first" or offline it is retained

#### Scenario: Manual sync button
- **WHEN** the manual button "Jetzt synchronisieren" is clicked despite enabled sync
- **THEN** a sync is triggered (same request/ACK check as with auto-sync)

### Requirement: E2E suite covers the app CSV export

The Playwright E2E suite (`app/e2e/csv-export.spec.js`) SHALL ensure that the single export in the session summary and the all-export in the settings trigger a download with the correct file name and CSV content in a real browser against the built bundle – fully offline (service worker active, `context.setOffline(true)`). Downloads are intercepted via `page.waitForEvent('download')` and the content is checked via `download.createReadStream()` or as text.

#### Scenario: All E2E tests run green
- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `csv-export.spec.js`

#### Scenario: Single export in the session summary
- **WHEN** a session with 2 shots is played and ended and "CSV exportieren" (`#export-session-csv`) is clicked in the summary
- **THEN** a download event fires with the file name pattern `wedge-session-<datum>.csv`; the content begins with the header row of the uniform schema and contains exactly 2 data rows (one per shot) with session metadata, tolerance columns and `within_threshold`

#### Scenario: All-export in the settings
- **WHEN** "Alle exportieren" (`#export-all-csv`) is clicked in the settings
- **THEN** a download event fires with the file name pattern `wedge-all-sessions-<datum>.csv`; the content contains one row per recorded shot of all local sessions

#### Scenario: Export works offline
- **WHEN** the service worker is active, `context.setOffline(true)` is set and a CSV export is triggered
- **THEN** the download is nevertheless delivered completely (no server involved)

#### Scenario: Empty case without sessions
- **WHEN** no sessions are stored locally and "Alle exportieren" is clicked
- **THEN** a hint appears (instead of a download) that no data is present

### Requirement: E2E suite covers the server export button in the app

The Playwright E2E suite (`app/e2e/server-csv-export.spec.js`) SHALL test the app-side part of the server export: `page.route('**/api/export', …)` delivers a controlled CSV response or 401, so that no real server is needed. The server-side endpoint itself is covered via pytest (TestClient) (`server-csv-export` Tasks 2.x).

#### Scenario: All E2E tests run green
- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `server-csv-export.spec.js`

#### Scenario: Button visible only with configured sync
- **WHEN** the app is opened
- **THEN** "Vom Server exportieren" (`#export-server-csv`) is not visible in the settings as long as no sync (URL + secret) is configured; after configuring, the button is visible

#### Scenario: All-export loads CSV with bearer header
- **WHEN** sync is configured, `GET /api/export` answers with a CSV and "Vom Server exportieren" is clicked
- **THEN** exactly one request with `Authorization: Bearer <secret>` goes to `/api/export`; a download event fires with CSV content (header + data rows); the request header is checkable in the route handler

#### Scenario: 401 shows an error message
- **WHEN** `/api/export` answers with 401 and the export button is clicked
- **THEN** an understandable error message appears (e.g. "nicht autorisiert"); no download is triggered

#### Scenario: Offline shows an error message
- **WHEN** `context.setOffline(true)` is active and the export button is clicked
- **THEN** an error message appears (server not reachable); no download, no data change

### Requirement: CI smoke covers the encryption boundary

Since `env-config-encryption-scope` only changes spec/schema comments and the env module generated from them, the coverage SHALL happen as a CI/smoke step; no new browser-visible Playwright spec is needed and `app/e2e/env-config.spec.js` stays unchanged. Checked are: schema validation and regeneration of the generated module, the server test suite under `varlock run --`, the unchanged blocking of plaintext secrets by the pre-commit hook as well as the unchanged app suite. The existing Playwright helpers (`app/e2e/helpers/voiceMocks.js`) and all other specs stay untouched.

#### Scenario: All E2E tests run green
- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `env-config.spec.js`, without a spec having had to be adjusted

#### Scenario: Schema and generated module are consistent
- **WHEN** `varlock load` is executed from the repo root after the comment adjustment
- **THEN** the `.env.schema` validates without errors, and `server/src/server/env.py` is regenerated deterministically (only doc strings change)

#### Scenario: Server suite stays green
- **WHEN** `varlock run -- uv run --project server pytest -q` is executed
- **THEN** all tests run green, and the generated env module still loads without errors

#### Scenario: Hook still blocks plaintext
- **WHEN** a value declared as sensitive in the schema is staged in plaintext into a file and is to be committed
- **THEN** the pre-commit hook blocks the commit with a reference to the finding (shell/CI step, no Playwright spec)

#### Scenario: Container override stays without a repo secret
- **WHEN** `git check-ignore .env.local` and a commit attempt with a plaintext `.env.local` in the working directory are checked
- **THEN** the file is ignored, is not committed, and the container mode needs no code change

### Requirement: Club units are regression-tested in the browser

The Playwright spec `app/e2e/club-units.spec.js` SHALL check the display and storage of the club unit on the built app bundle. It uses `openSettings` and `addClub` from `app/e2e/helpers/voiceMocks.js`; clubs are created via the UI for the tests.

#### Scenario: Unchanged editing preserves a yards range

- **WHEN** the test creates PW 100–135 yd via the UI, sets meters as display unit and saves the club unchanged
- **THEN** the row stays at 91–123 m, switching back shows 100–135 yd, and IndexedDB contains unit `yd` as well as minDistance 100 and maxDistance 135

#### Scenario: A new club takes over the meter unit

- **WHEN** the test sets meters as display unit and creates a club with 60–110
- **THEN** IndexedDB contains the club with unit `m`, minDistance 60 and maxDistance 110

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `club-units.spec.js` as well as the existing `clubs.spec.js`, `settings.spec.js`, `settings-model-download.spec.js`, `sync.spec.js` and `offline.spec.js`

### Requirement: E2E suite covers the settings index

The Playwright spec `app/e2e/settings-index.spec.js` SHALL check the index: group rows with value summary and chevron, no save button, subpage navigation, back target, autosave feedback and that an invalid threshold retains the input. It runs at 390×844 using `app/e2e/helpers/settings.js`, checks the absolute threshold in the display unit, the unchanged value on unit change and the old-meter migration, and seeds the existing entry with `writeSettings`. Row and title read „Einheit und Toleranz“.

#### Scenario: Index shows groups and summaries

- **WHEN** the test opens the settings
- **THEN** the group rows (clubs, unit and tolerance, voice input, data, sync) are visible with summary and chevron, without a save button

#### Scenario: Back target from the statistics

- **WHEN** the test opens the settings from the statistics and taps back
- **THEN** it lands back in the statistics

#### Scenario: Invalid threshold retains input

- **WHEN** the test enters an empty or 0 threshold in the German UI
- **THEN** the input stays in the field, an English inline error appears while the field label stays German, and aria-invalid is set

#### Scenario: Threshold is labeled and stored in the display unit

- **WHEN** the test opens the unit-and-tolerance page with display unit yards, enters 7 and reads IndexedDB
- **THEN** the label reads `Toleranz (Yards)`, the hint names yards, a converted equivalent is missing, and `threshold: 7` with `thresholdUnit: 'yd'` is stored

#### Scenario: Unit change keeps the threshold value

- **WHEN** the test switches the display unit to meters after saving 7
- **THEN** the field stays at 7, `threshold: 7` and `thresholdUnit: 'm'` are stored, and the label reads `Toleranz (Meter)`

#### Scenario: Old meter threshold moves into the display unit without conversion

- **WHEN** the test seeds an existing setting with display unit yards and absolute threshold 5 m before the app start and opens the page
- **THEN** the field shows `Toleranz (Yards)` with 5, and IndexedDB contains `threshold: 5` with `thresholdUnit: 'yd'`

### Requirement: E2E suite covers the clubs page

The Playwright spec `app/e2e/bag-screen.spec.js` SHALL check the clubs page: ascending order, creation behind `+ Hinzufügen`, explicit edit mode (title/cancel/highlighted row), deleting with confirmation and undo, empty state, truncation of long names (`document.scrollWidth === document.clientWidth`), hit areas via `boundingBox()` and accessible names. A computed contrast pair (white on primary or danger) SHALL be asserted with at least 4.5:1. Clubs are created deterministically via the UI or IndexedDB, never via random UUID order.

#### Scenario: Order and creation

- **WHEN** the test creates clubs with different minimum distances
- **THEN** the list is sorted ascending and the form appears only after `+ Hinzufügen`

#### Scenario: Edit mode visible

- **WHEN** the test taps a row
- **THEN** a panel appears with the title „Schläger bearbeiten – <Name>“, cancel and „Änderungen speichern“, the row is highlighted and the name field focused

#### Scenario: Deleting with undo

- **WHEN** the test deletes a club and taps undo
- **THEN** the club is back in the list

#### Scenario: No horizontal scroll and large hit areas

- **WHEN** the test creates a long name and measures the rows at 390 px
- **THEN** `document.scrollWidth === document.clientWidth`, the row buttons are ≥44×44 px with ≥12 px spacing and the accessible name contains the club name

#### Scenario: Contrast pair meets AA

- **WHEN** the test checks the computed foreground/background color of a primary or danger button
- **THEN** the contrast ratio is at least 4.5:1

### Requirement: E2E suite covers the save paths

The Playwright spec `app/e2e/settings-saves.spec.js` SHALL check that no silent draft loss occurs: saving a club discards no threshold draft, a unit change deletes no new club draft, and back drops no change. In addition, a unit change SHALL write `settings.unit` and `settings.thresholdUnit`, leave the threshold value unchanged and leave stored sessions/tolerances unchanged.

#### Scenario: Saving a club keeps the threshold draft

- **WHEN** the test types a threshold and saves a club
- **THEN** the threshold draft is retained

#### Scenario: Unit change keeps the club draft

- **WHEN** the test types a new club and changes the unit
- **THEN** the club draft is retained

#### Scenario: Unit change moves the threshold along with the unit

- **WHEN** the test changes the unit and reads IndexedDB
- **THEN** `settings.unit` and `settings.thresholdUnit` are set to the new unit, the threshold value is unchanged, and sessions and tolerances stay unchanged

### Requirement: E2E suite covers build stamp and reload drafts

The Playwright specs `app/e2e/settings-build-stamp.spec.js` and `app/e2e/settings-reload-drafts.spec.js` SHALL check the ported device fix: the build stamp is visible in the index footer and logged once at startup; a settings draft survives a full reload, the sync secret is never persisted, and the mirror is cleared after saving as well as when leaving the settings area. Both specs use `app/e2e/helpers/settings.js` for navigation and set 390×844. The secret, clear-on-save and clear-on-leave assertions MUST be retained.

#### Scenario: Build stamp visible

- **WHEN** the test opens the settings
- **THEN** `#build-stamp` in `#settings-footer` shows „Build: <HEAD> <UTC-Zeit>“ and the console contains exactly one build line

#### Scenario: Draft survives reload without secret

- **WHEN** the test types URL and threshold, types the secret and reloads the page
- **THEN** URL and threshold are back, the secret stands at the stored value and the sessionStorage entry contains neither the secret value nor the secret field ID

#### Scenario: Saving and leaving clear the mirror

- **WHEN** the test saves or leaves the settings area
- **THEN** the sessionStorage entry is empty and a reload shows the stored values

### Requirement: Settings helpers are maintained centrally

The E2E suite SHALL bundle the settings helpers in `app/e2e/helpers/settings.js`: `openSettings(page)`, `openBag(page)`, `addClub(page, {name,min,max})`, `readClubRows(page)`. The existing imports from `app/e2e/helpers/voiceMocks.js` SHALL continue to work (re-export or deliberate update of all importers); voice mocks stay in `voiceMocks.js`.

#### Scenario: Helpers maintained centrally

- **WHEN** the settings UI changes
- **THEN** only the shared helper file has to be adjusted, not every spec individually

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including the new specs `settings-index.spec.js`, `bag-screen.spec.js`, `settings-saves.spec.js`

### Requirement: Existing settings specs are migrated to the new pages

The E2E suite SHALL migrate the existing settings specs to index + subpages, without weakening assertions: `settings.spec.js`, `clubs.spec.js`, `offline.spec.js`, `sync.spec.js`, `session-tolerance.spec.js`, `csv-export.spec.js`, `server-csv-export.spec.js`, `settings-model-download.spec.js`, `voice-settings.spec.js`, `voice-input.spec.js`, `voice-session.spec.js`, `session-flow.spec.js`, `session-input.spec.js` and `club-units.spec.js`. Selectors move to the new pages (e.g. `#settings-unit`/`#settings-threshold` to unit and threshold, the sync IDs to sync, `#export-all-csv`/`#export-server-csv` to data); the club IDs and `.club-list` stay on the clubs page. The three sync scenarios of the other lead („the first connection test on a freshly opened settings view keeps the typed URL“, „tapping the connection test with a finger keeps the typed URL“, „a finishing auto-sync keeps a settings draft typed while it was running“) SHALL remain verbatim and pass on the new pages.

#### Scenario: Migrated specs stay green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all migrated specs pass (0 failures), without assertions having been weakened

#### Scenario: Sync draft scenarios remain verbatim

- **WHEN** the sync specs run on the new pages
- **THEN** the three draft scenarios pass with unchanged titles and assertions (URL, node identity, focus, nothing persisted)

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including all migrated specs

### Requirement: E2E suite covers the sync draft and the save confirmation

The Playwright spec `app/e2e/settings-index.spec.js` SHALL check the explicit sync save path as a coherent sequence: toggling the switch without saving, visible draft hint and unlocked save button in the viewport, then saving with „Gespeichert“ confirmation in an `aria-live="polite"` line and subsequent index state. The spec uses the helpers from `app/e2e/helpers/settings.js` (`openSettings`, `openSync`, `readSettings`) and the viewport 390×844. The assertions MUST prove that the switch alone persists nothing (IndexedDB stays at the old value) and that the index summary names the stored state.

#### Scenario: Toggling marks the draft without saving

- **WHEN** the test opens the sync subpage, toggles `#settings-sync-enabled` and reads `readSettings`
- **THEN** `#sync-saved` shows „Ungespeicherte Änderungen“, the save button `#save-sync` lies fully within the 844-px viewport and IndexedDB still contains `syncEnabled: false`

#### Scenario: Index names the stored state plus draft hint

- **WHEN** the test returns to the index after toggling and opens the sync subpage again
- **THEN** the sync row shows „Aus“ and „Ungespeicherte Änderung“, and the switch stands at „An“ due to the draft

#### Scenario: Saving confirms and updates the index

- **WHEN** the test clicks `#save-sync`
- **THEN** `#sync-saved` shows „Gespeichert“, `document.activeElement` is `#sync-saved`, IndexedDB contains `syncEnabled: true`, and after back the sync row shows „An“ without draft hint

#### Scenario: Connection test result is a live region

- **WHEN** the test renders the sync subpage
- **THEN** `#sync-test-result` carries `role="status"` and `aria-live="polite"`

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `settings-index.spec.js`

### Requirement: E2E suite checks header geometry, switch hit areas and focus

At 390×844, the Playwright spec `app/e2e/settings-index.spec.js` SHALL measure the header of every settings screen (height 57 px ±1 px, title center ±1 px around the viewport center, back chevron single-line), check the toggle rows for at least 44 px height and `role="switch"` with matching `aria-checked` and assert focus after navigation and sync saving. The measurements happen via `boundingBox()` and `getBoundingClientRect()` in the built bundle; the spec uses `app/e2e/helpers/settings.js`.

#### Scenario: Header stays stable on all five screens

- **WHEN** the test opens the five groups and measures the header and the title each time
- **THEN** the header is 57 px (±1 px) high, the title center lies within 1 px around 195, and the back button is 44×44 px without wrapping

#### Scenario: Switch rows are 44 px high and report as switch

- **WHEN** the test opens voice input and sync
- **THEN** every `.toggle-row` is at least 44 px high, and `getByRole('switch')` finds the switch with matching `aria-checked`

#### Scenario: Navigation sets focus to the heading

- **WHEN** the test opens the group unit and threshold from the index and then goes back
- **THEN** `document.activeElement` is the visible `h1` each time

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `settings-index.spec.js`

### Requirement: E2E suite checks delete dialog, edit actions and build stamp

The Playwright specs `app/e2e/bag-screen.spec.js` and `app/e2e/settings-build-stamp.spec.js` SHALL cover the remaining points of criticism: Escape closes the delete confirmation without deletion and returns focus to the row button; an open edit and a delete confirmation do not coexist; the edit actions are each at least 44 px high and single-line; the build stamp is at least 12 px large. The bag spec uses `openSettings`, `addClub` and `readClubRows` from `app/e2e/helpers/settings.js`, the build spec `openSettings`.

#### Scenario: Escape closes the delete confirmation

- **WHEN** the test taps delete for a club and presses Escape
- **THEN** `#delete-confirm` is closed, the club is still in the list, and `document.activeElement` is the delete button of the row

#### Scenario: Delete confirmation closes the editing

- **WHEN** the test opens an edit and taps delete for another club
- **THEN** `#club-form` is closed and only the confirmation for the tapped club is visible

#### Scenario: Edit actions are single-line and 44 px high

- **WHEN** the test opens the edit at 390 px
- **THEN** `#cancel-club` and `#save-club` are each at least 44 px high, and their labels fit in one line

#### Scenario: Build stamp is at least 12 px

- **WHEN** the test opens the settings
- **THEN** the browser computes a font size of at least 12 px for `#build-stamp`

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `bag-screen.spec.js` and `settings-build-stamp.spec.js`

### Requirement: Build smoke checks the stamp in the built bundle

Since `docker-build-stamp-guard` only changes build configuration (no new browser-visible behavior), the coverage happens as a CI/smoke step instead of a new Playwright spec.

The documented smoke check SHALL prove that `WEDGE_BUILD_STAMP` arrives in the built bundle: build with a set stamp, then grep for the stamp in `app/dist/assets/*.js`; in addition a build without an env value whose stamp corresponds to the short Git HEAD. In addition, the same smoke check SHALL check the build rejection without a stamp by executing `scripts/check-build-stamp.sh` (the guard logic called by the Dockerfile, no duplicate of the message) directly with POSIX `sh`: without a stamp exit 1 with the message, with a stamp exit 0, with an empty stamp and `WEDGE_ALLOW_UNSTAMPED=1` exit 0 with a warning. Where Docker is available, a `docker compose build` without `WEDGE_BUILD_STAMP` MUST also fail; in environments without Docker, the direct guard run replaces this proof.

The existing Playwright spec `app/e2e/settings-build-stamp.spec.js` (uses `app/e2e/helpers/settings.js`, viewport 390×844) covers unchanged the display in the footer and the single console line; the voice mocks from `app/e2e/helpers/voiceMocks.js` stay untouched. No new Playwright spec is needed, because no browser behavior is added.

#### Scenario: Build stamp lands in the bundle

- **WHEN** `WEDGE_BUILD_STAMP="deadbeef 2026-11-28T00:00:00Z" npm run build` is executed and `app/dist/assets/*.js` is searched for `deadbeef`
- **THEN** the stamp is present in the bundle

#### Scenario: Build without env value stamps the checkout

- **WHEN** `npm run build` is executed without `WEDGE_BUILD_STAMP`
- **THEN** the bundle contains the short HEAD of the current checkout (`git rev-parse --short HEAD`)

#### Scenario: Guard rejects a build without a stamp

- **WHEN** `sh scripts/check-build-stamp.sh` is executed without `WEDGE_BUILD_STAMP` and without `WEDGE_ALLOW_UNSTAMPED=1`
- **THEN** the run ends with exit 1, and the message names `sh scripts/docker-build.sh`, `WEDGE_ALLOW_UNSTAMPED=1` as well as „Build: unknown“ and the no longer distinguishable outdated precaches

#### Scenario: Guard accepts a stamped build

- **WHEN** `WEDGE_BUILD_STAMP="e1c4be2 2026-11-28T00:00:00Z" sh scripts/check-build-stamp.sh` is executed
- **THEN** the run ends with exit 0 without a warning

#### Scenario: Guard permits the deliberately unstamped build

- **WHEN** `WEDGE_BUILD_STAMP="" WEDGE_ALLOW_UNSTAMPED=1 sh scripts/check-build-stamp.sh` is executed
- **THEN** the run ends with exit 0 and a warning that the footer shows „Build: unknown“

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures, 79 passed/3 skipped), including `settings-build-stamp.spec.js`, without a spec having had to be adjusted

### Requirement: E2E suite covers browser history, deep links and in-app back

The Playwright spec `app/e2e/navigation.spec.js` SHALL check the routing on the built bundle: URL per screen, browser back/forward, settings subpages in the history, deep-link reload (also offline after an active service worker), in-app back without double entries, draft safety as well as the restoration of session and statistics from the URL. The spec uses the helpers from `app/e2e/helpers/settings.js` (`openSettings`, `openUnit`, `openSync`, `addClub`, `readSettings`) and for session tests `installVoiceMocks`/`startSession` from `app/e2e/helpers/voiceMocks.js`; it sets the viewport to 390×844 like the other settings specs.

#### Scenario: Open settings, change URL, back

- **WHEN** the test opens the settings from the setup and executes `page.goBack()`
- **THEN** the fragment reads `#/einstellungen` before the back, afterwards the setup is visible and the fragment empty

#### Scenario: Open sessions, change URL, back

- **WHEN** the test opens the sessions list from the setup and executes `page.goBack()`
- **THEN** the fragment reads `#/sessions` before the back, afterwards the setup is visible again

#### Scenario: Forward restores the screen

- **WHEN** the test executes `page.goForward()` after the back
- **THEN** the previously left screen including fragment is visible again

#### Scenario: Browser back during a session

- **WHEN** the test starts a session, executes `page.goBack()` and then `page.goForward()`
- **THEN** after the back the setup is visible, after the forward the session with numpad under the same `#/session/<id>` URL

#### Scenario: Settings subpage lies in the history

- **WHEN** the test opens „Einheit und Toleranz“ from the index and executes `page.goBack()` twice
- **THEN** after the first back the index (`#/einstellungen`) is visible and after the second the setup (`/`)

#### Scenario: Deep-link reload restores the subpage

- **WHEN** the test opens `/#/einstellungen/sync` and reloads the page
- **THEN** the sync subpage is visible and the fragment unchanged

#### Scenario: Deep link works offline

- **WHEN** the service worker is active, the test goes offline and loads or reloads `/#/sessions`
- **THEN** the sessions list is visible (app shell from the precache)

#### Scenario: In-app back works with the history

- **WHEN** the test opens a subpage and taps `#config-back`
- **THEN** the index is visible, the fragment is `#/einstellungen`, and a subsequent browser back leads to the setup (no double entry)

#### Scenario: Draft survives index and subpage

- **WHEN** the test types a threshold on „Einheit und Toleranz“, navigates to the index and back again
- **THEN** the typed value still stands in the field

#### Scenario: Browser back out of the settings discards the draft

- **WHEN** the test types a URL on the sync subpage and then executes `page.goBack()` twice
- **THEN** the draft is retained on the first back (index) and removed from the sessionStorage mirror after the second back (setup)

#### Scenario: No history entry from in-place renders

- **WHEN** the test saves on the sync subpage and compares the history length before/after
- **THEN** it is unchanged and the fragment the same

#### Scenario: Session reload continues the session

- **WHEN** the test starts a session and reloads the session URL
- **THEN** the numpad is visible, the URL still shows `#/session/<id>` and the session is open

#### Scenario: Statistics reload loads from IndexedDB

- **WHEN** the test ends a session and reloads the statistics URL
- **THEN** the statistics shows the same session and the same shots

#### Scenario: Existing flow without regression

- **WHEN** the test creates a club via the settings and leaves the page
- **THEN** the flow works as before and the URL follows the screens

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `navigation.spec.js` and the existing specs, without an existing spec having been weakened

### Requirement: E2E suite proves that stored markup payload is not executed

The Playwright suite SHALL run its own security regression in `app/e2e/security.spec.js`. It SHALL create a club with a markup payload directly in IndexedDB (via the existing helpers in `app/e2e/helpers/`), reload the app and open all views that render the club name: setup (`/`), running session (`#/session/<id>`), sessions list (`#/sessions`) and session statistics (`#/statistik/<id>`). The spec MUST run without a real microphone and without TTS and use `app/e2e/helpers/voiceMocks.js` when a session with voice input is needed. It SHALL check for `window.__xss` markers that an injected `onerror` or `onfocus` handler would set.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/security.spec.js`

#### Scenario: Payload club is executed on no view

- **WHEN** `app/e2e/security.spec.js` creates a club with `<img src=x onerror="window.__xss=1">` and opens setup, session, sessions list and statistics
- **THEN** `window.__xss` stays undefined on every view, and no view reports a page error

#### Scenario: Literal stays visible

- **WHEN** the sessions list renders the payload club
- **THEN** the row contains the full name as text and no additional `img` or `svg` element

#### Scenario: Attributes hold the name

- **WHEN** a club name contains quotation marks and `onfocus=`
- **THEN** `window.__xss` stays undefined and the accessible name of the row button contains the full name

#### Scenario: CSP blocks inline handlers

- **WHEN** the test injects an `<img onerror>` element into the page
- **THEN** a CSP violation appears in the console and no handler runs

### Requirement: E2E suite covers the pre-shot card

The Playwright suite SHALL check the setup pre-shot card as its own browser regression in `app/e2e/setup-card.spec.js`. It SHALL use the shared helpers `app/e2e/helpers/settings.js` (create club, settings) and – for the start with voice input – `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `enableVoice`, `startSession`), so that no real microphone, no TTS and no ASR model are needed. The spec SHALL prove: one-tap start with the club of the last session, a saved club range replacing the last session's range, prefill without history, range disclosure with „angepasst · zurücksetzen“, tolerance disclosure with the exact display value, inline validation without `window.alert`, first-start path without clubs, hit areas ≥44 px, thumb-anchored start action as well as reflow at 320 px and 200 % text size. Existing specs that use setup selectors or header actions SHALL be adapted to the new footer actions and disclosure selectors, without losing their previous guarantees.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/setup-card.spec.js`

#### Scenario: One-tap start repeats the last session

- **WHEN** `app/e2e/setup-card.spec.js` ends a session via the card and opens the setup again
- **THEN** the card shows the last session's club, mode and tolerance with the club's saved range and „Wie letzte Session“, and a tap on the primary action starts the session with exactly these values

#### Scenario: A saved club range reaches the new-session card

- **WHEN** the test ends a session for a club, saves a wider range for that club in the settings and returns to the setup
- **THEN** the card shows the saved range instead of the last session's range, and the next session stores the saved range

#### Scenario: Validation error appears inline and blocks the start

- **WHEN** the test enters min 200 and max 150 and taps the primary action
- **THEN** an error text appears in the card, no native dialog opens, and the URL stays `/`

#### Scenario: First start leads to the clubs screen

- **WHEN** the test opens the setup without a configured club and taps the primary action
- **THEN** `#/einstellungen/schlaeger` opens

#### Scenario: Hit areas and footer anchoring

- **WHEN** the test opens the setup at 390×844 and 320×700
- **THEN** `#open-sessions`, `#open-config`, the segment options and „Toleranz ändern“ are at least 44 px high, and the primary action lies at the bottom end of the column

#### Scenario: No overflow at 320 px and 200 % text

- **WHEN** the test opens the setup at 320 px width with 32 px root font size
- **THEN** `document.documentElement.scrollWidth` is not larger than `clientWidth`, and the title „Neue Session“ is fully visible

### Requirement: E2E suite covers startup and startup weight

The Playwright suite SHALL run its own regression in `app/e2e/startup.spec.js` that checks the visible start and the startup weight. It SHALL run without a real microphone, TTS and model and use `app/e2e/helpers/voiceMocks.js` when needed. It SHALL check: the loading line appears before or with the first render and disappears afterwards, the watchdog replaces it after the waiting time expires with the error message including „Erneut laden“, a rejected `initApp` start renders the error surface, the `pending` status reads „Wird vorbereitet …“, and the setup with voice disabled triggers no request to the `vosk-browser` bundle or the model file.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/startup.spec.js`

#### Scenario: Loading line and first screen

- **WHEN** the test opens the app and waits for the first screen
- **THEN** the loading line was visible before the first render (`#boot`) and is no longer in the DOM afterwards

#### Scenario: Watchdog shows retry

- **WHEN** the test blocks the app module and lets the waiting time pass
- **THEN** `#boot` shows „Die App konnte nicht geladen werden.“ and an action „Erneut laden“

#### Scenario: Setup loads no Vosk

- **WHEN** the test opens the setup with voice disabled and logs all requests
- **THEN** the list contains no request whose URL contains `vosk-browser` or the model file

#### Scenario: Status line names no technical state

- **WHEN** the test opens the setup before service worker readiness
- **THEN** the status text reads „Wird vorbereitet …“

### Requirement: E2E suite covers truth and safe checking of the summary

The Playwright spec `app/e2e/summary-payoff.spec.js` SHALL check on the built bundle that the session summary shows the right numbers in every display unit, gives every shot a verdict, permits deleting only via the edit state with undo, keeps the editor in the design system and stays readable at 320 px and 200 % text without horizontal overflow. The spec uses `installVoiceMocks`, `startSession` from `app/e2e/helpers/voiceMocks.js`; `openSettings`, `addClub`, `readStore` from `app/e2e/helpers/settings.js`; `seedSecurityData` from `app/e2e/helpers/securityData.js` for sessions and shots stored in meters (load the app once, then seed, then open `#/statistik/<id>`). It sets the viewport to 390 × 844 per test and measures via `boundingBox()`/`getComputedStyle()`; the font size scenarios set `document.documentElement.style.fontSize` like `app/e2e/setup-card.spec.js`.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `summary-payoff.spec.js`

#### Scenario: Meter session in yards and back

- **WHEN** a session with `unit: 'm'`, target 60 m, actual 70 m and absolute threshold 5 m is seeded and opened with display unit yards
- **THEN** the rows show „66 yd“ and „77 yd“ (not „60 yd“/„70 yd“), the tolerance line „Toleranz: ±5 m · 5,5 yd“ and the meta line „Entfernungen in Yards“; after switching to meters the same rows show „60 m“/„70 m“, the tolerance line „Toleranz: ±5 m“ and the meta line „Entfernungen in Metern“

#### Scenario: Verdict decides exactly at the rounded threshold

- **WHEN** a session with absolute threshold 5 m and two shots stored in yards with target 59.7 yd as well as exact deviations of 5.4 yd and 5.6 yd is opened with display unit yards
- **THEN** the first result cell carries the hit mark `✓` and the second the miss mark `×`, although both actual values appear as „65 yd“

#### Scenario: Resting row without deleting, undo restores

- **WHEN** a session with 12 shots is opened, the test checks the resting rows for actions, then opens „Bearbeiten“ of shot 4, taps „Löschen“ and then taps „Rückgängig“
- **THEN** every resting row has exactly one visible action („Bearbeiten“, ≥44 × 44 px) and no delete action, after deleting the snackbar „„Schlag 4“ gelöscht.“ with „Rückgängig“ and 11 rows appears, and after „Rückgängig“ 12 rows with the same shot ID and the same key figures are present again

#### Scenario: Editor keeps metric, unit and validation

- **WHEN** the test taps „Bearbeiten“, measures the field metrics, empties the field and taps „Speichern“
- **THEN** the field is at least 44 px high, has a non-white surface and at least 1 rem font, shows the suffix „yd“, the data row keeps its height, and the empty save attempt shows „Bitte eine Distanz größer als 0 eingeben.“ with `aria-invalid="true"` without a write to IndexedDB

#### Scenario: Valid editor value is converted into the stored unit

- **WHEN** a session stored in meters is shown in yards and the test enters and saves 77 in the editor
- **THEN** the shot in IndexedDB contains `actualDistance` ≈ 70.41 m (tolerance ±0.05) and the key figures are updated

#### Scenario: No overflow and no shrinking at 320 px and 200 % text

- **WHEN** the test measures the summary at 320 × 568 with 16 px root font as well as at 390 × 844 with 32 px root font
- **THEN** `document.documentElement.scrollWidth === clientWidth` each time, every number stands with its unit in one line, and the computed font size of the table cells is at least 24 px with 32 px root

### Requirement: E2E suite covers live continuation and KPI scope

The Playwright spec `app/e2e/history-resume.spec.js` SHALL check the P0 contract on the built bundle: an open session is marked as `Läuft` in the hub, its click and the banner open `#/session/<id>` instead of the statistics, and the key figures still count only completed sessions, but state the open one via `N abgeschlossen · M offen`. The spec sets the viewport to 390×844, uses `installVoiceMocks` and `startSession` from `app/e2e/helpers/voiceMocks.js`, `openSettings`, `addClub` and `readStore` from `app/e2e/helpers/settings.js` as well as `readSession` from `app/e2e/helpers/sessionData.js`. The live session is started via the real UI and provided with a shot; completed sessions are ended via the UI or created deterministically via the fixture helper in `sessionData.js`. The assertions MUST prove that the session still has `endedAt == null` in IndexedDB and that no statistics view appears.

#### Scenario: Open row continues the session

- **WHEN** the test starts a session, stores a shot, returns to the overview and taps the live row
- **THEN** the fragment reads `#/session/<id>`, the numpad is visible, `.stats-view` has the count 0, and `readSession` delivers `endedAt: null`

#### Scenario: Banner continues the newest open session

- **WHEN** only one open session exists and the test opens the overview
- **THEN** `#history-live-banner` is visible, its text matches `Session läuft seit \d{2}:\d{2} · Fortsetzen`, and a click opens the same `#/session/<id>` URL as the live row

#### Scenario: KPI counts completed sessions and states the open one

- **WHEN** two sessions are ended and a third is open and the test opens the overview
- **THEN** the cards show `Abgeschlossen` 2, `Schläge` 2 and `Trefferquote` 100 %, above the cards reads `2 abgeschlossen · 1 offen`, and the open row shows `Läuft · 1 Schlag`

#### Scenario: Completed row still opens the summary

- **WHEN** the test taps a row with `endedAt`
- **THEN** `.stats-view` is visible and the fragment reads `#/statistik/<id>`

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `history-resume.spec.js`

### Requirement: E2E suite covers KPI basis, threshold, row result, grouping and empty state

The Playwright spec `app/e2e/history-resume.spec.js` SHALL check the P1 information architecture: the hit rate names `X von Y Schlägen` and a uniform threshold (`± <Wert> <Einheit>`) or `Schwellen je Session`; every completed row carries `X von Y in Schwelle`; the list groups by day by default and can be regrouped via `Neueste` / `Schläger`; the empty state teaches the next step and leads to the clubs page without clubs. For deterministic thresholds and shot counts, the spec uses the fixture helper in `app/e2e/helpers/sessionData.js`; the live/UI helpers remain `installVoiceMocks`, `startSession`, `openSettings`, `addClub` and `readStore`.

#### Scenario: Hit rate names basis and uniform threshold

- **WHEN** a completed session with two assessable shots, one hit and the threshold 5 yd is shown in the hub
- **THEN** the card `Trefferquote` shows `50 %`, the basis `1 von 2 Schlägen` and the threshold `± 5 yd`

#### Scenario: Mixed thresholds are named as such

- **WHEN** two completed sessions with different thresholds are shown in the hub
- **THEN** the card `Trefferquote` shows `Schwellen je Session` instead of a single threshold value

#### Scenario: Every completed row carries its result

- **WHEN** a completed session with two assessable shots and one hit stands in the list
- **THEN** its row contains `1 von 2 in Schwelle`

#### Scenario: Neueste groups by day, Schläger groups by club

- **WHEN** sessions from today, yesterday, this week and older with the clubs `9i` and `PW` exist and the test opens the overview
- **THEN** `Neueste` is active and the groups `Heute`, `Gestern`, `Diese Woche`, `Älter` appear in this order; after a click on `Schläger`, group headings with `9i` and `PW` appear, and the group with the newest session stands on top

#### Scenario: Empty state with clubs explains the first start

- **WHEN** no session, but a club exists and the test opens the overview
- **THEN** `Noch keine Sessions`, the sentence `Eine Session trainiert die Ziel-Distanzen eines Schlägers. Danach siehst du hier Trefferquote und Verlauf.`, the sentence `Starte deine erste Session – die App sagt die Distanz an.` and the primary action `Neue Session` stand on the screen

#### Scenario: Empty state without clubs leads to the clubs page

- **WHEN** neither session nor clubs exist and the test opens the overview
- **THEN** `Lege zuerst einen Schläger an. Ohne Schläger kann keine Session starten.` stands, `Neue Session` is missing, and a click on `Ersten Schläger anlegen` opens `#/einstellungen/schlaeger`

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `history-resume.spec.js` and the updated `navigation-hub.spec.js`

### Requirement: E2E suite covers 200 % text size in the hub

The Playwright spec `app/e2e/history-resume.spec.js` SHALL check the hub at 390×844 and root font size 32 px. It measures the header with `boundingBox()`/`getBoundingClientRect()` (title text and chevron must not overlap, the title stays fully visible), checks the single-column stacked key figures and renders at least nine sessions to prove `document.scrollWidth === document.clientWidth`. The nine sessions are created via the fixture helper in `app/e2e/helpers/sessionData.js`; the UI helpers from `voiceMocks.js` and `settings.js` stay unchanged.

#### Scenario: Title does not overlap the chevron at 200 %

- **WHEN** the test opens the sessions overview at 390 px and root 32 px
- **THEN** the back chevron ends before the visible title text, the title is fully visible and single-line, and the page has no horizontal overflow

#### Scenario: Key figures stack at 200 %

- **WHEN** the test renders the key figure row at 390 px and root 32 px
- **THEN** the three cards stand one below the other, every card lies within the 16-px inner margin, and no label is truncated

#### Scenario: Nine rows stay without horizontal overflow

- **WHEN** the test renders nine sessions at 390 px and root 32 px
- **THEN** `document.scrollWidth` equals `document.clientWidth`, and the rows overlap neither title nor key figures

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `history-resume.spec.js`

### Requirement: E2E suite covers target context, shot verdict and undo

The Playwright spec `app/e2e/session-target.spec.js` SHALL check the session flow as a browser regression: the persistent target row in numpad and countdown, the named prefill, the verdict after every stored shot, `#undo-shot` with deletion and restoration as well as the visibility of voice status and primary action at small viewports and with large text. The spec uses the shared helpers `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `enableVoice`, `startSession`) and `app/e2e/helpers/settings.js` (`openSettings`, `addClub`, `readStore`), so that no real microphone, no TTS and no ASR model are needed. Shots are entered deterministically via the numpad; database assertions read the `shots` store via `readStore`. The spec sets 390×844 as default and additionally checks 375×667, 320×568 as well as 390×844 with 32 px root font size. Existing specs that assume the old one-slot display or „no undo“ (`app/e2e/navigation-hub.spec.js`, `app/e2e/session-input.spec.js`, `app/e2e/session-flow.spec.js`) SHALL be adapted to the new contract, without weakening other guarantees.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/session-target.spec.js`, `session-flow.spec.js`, `session-input.spec.js`, `voice-input.spec.js` and `navigation-hub.spec.js`

#### Scenario: Target stays visible while typing

- **WHEN** the spec starts a session, reads the target row, taps the digits 8 and 0 and reads again
- **THEN** the text of `.target-line` is unchanged (`Ziel <ziel> yd`), `.input-display` shows `80`, and `.display-label` reads `Ist`

#### Scenario: Target stays visible in the countdown

- **WHEN** the spec triggers the transcript `dreiundsiebzig` with the voice mock and the `confirming-countdown` appears
- **THEN** `.target-line` still shows the previously read target, `.confirm-value` shows `73`, and `.confirm-label` names `Erkannte Distanz`

#### Scenario: Prefill is named

- **WHEN** the spec starts a session and reads the display before the first input
- **THEN** `.input-display` shows the target value, `.display-label` `Ist`, and below the number reads `Ziel übernommen`

#### Scenario: Verdict and undo after storing

- **WHEN** the spec stores the prefilled target with `Weiter` and `#confirm-shot`
- **THEN** `.shot-verdict` shows `✓ Innerhalb · genau`, `#undo-shot` is visible and at least 44 px high, and the header shows `1 Schläge`

#### Scenario: Undo removes exactly one shot

- **WHEN** the spec stores two shots, taps `#undo-shot` and reads `readStore('shots')`
- **THEN** the header shows `1 Schläge`, `.shot-verdict` has disappeared, the URL is still `#/session/<id>`, and the store contains exactly one shot

#### Scenario: Undo restores target and prefill

- **WHEN** the spec stores a shot with an actual value deviating from the target, taps `#undo-shot` and reads the display
- **THEN** `.target-line` again shows the target of the deleted shot, and `.input-display` is prefilled with its actual value

#### Scenario: No undo before the first shot or in the countdown

- **WHEN** the spec renders the session before the first storing and during the `confirming-countdown`
- **THEN** `#undo-shot` has the count 0 each time

#### Scenario: Voice status lies in the display block and above the fold

- **WHEN** the spec opens a session with voice enabled at 390×844, 375×667 and 320×568
- **THEN** `.voice-status` lies below the large number, above the primary action and fully within the viewport; at 390×844 it shows `Hört zu …` and carries `role="status"` with `aria-live="polite"`

#### Scenario: Voice off and voice on are distinguishable

- **WHEN** the spec opens a session without voice and one with voice enabled
- **THEN** `.voice-status` is fully missing with voice disabled, and with voice enabled a state line from `Hört zu …`, `Erkennt …`, `Modell wird geladen …`, `Fehler` or `Sprache bereit` stands

The idle state „Sprache bereit“ is not reachable via the interface in the running session (recording starts with the session and ends with it); that is why the unit test of the view secures it, not the browser spec.

#### Scenario: Primary action stays visible at small viewports

- **WHEN** the spec measures the session at 375×667, at 320×568 and at 390×844 with 32 px root font size
- **THEN** `#submit-input` lies fully within the viewport each time and is at least 44 px high, and `document.documentElement.scrollWidth` is not larger than `clientWidth`

### Requirement: E2E suite covers history hub, navigation paths and the stored shot

This requirement replaces the removed requirement „E2E suite covers history hub and navigation paths“; all scenarios are retained, only the earlier guarantee „no undo“ is dropped, because `session-target-context` introduces an undo bound to the last stored shot (behavior checked by `app/e2e/session-target.spec.js`).

This requirement deliberately does not check the card labels of the key figure row: the capability `session-history` defines them and its own E2E requirement measures them. Only the values count here, so that the renaming of the cards does not set two changes against each other.

The Playwright spec `app/e2e/navigation-hub.spec.js` SHALL check the new navigation flow at 390×844. It uses the shared helpers `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `startSession`) and `app/e2e/helpers/settings.js` (`openSettings`, `addClub`, `readStore`) and creates the history data exclusively via the real UI (start session, confirm prefilled target, end). For the auto-close case, the spec moves `startedAt` of the session and `createdAt` of its shots into the past via IndexedDB and reloads the page. The spec MUST prove that the key figure row (`.history-stats`) counts only completed sessions, that a 25-hour-old open session is closed on reload and is no longer continuable, that a fresh open session stays open, that back from the summary (`#stats-back`) into the sessions list creates no history entry, that the settings index knows its origin, that a deep link to the summary falls back to the setup via replace, that the heading has focus after navigation, that „Beenden“ (`#end-session`) lies in the session header instead of the lower action block and that `#undo-shot` appears after a stored shot in the `.shot-feedback` block of the shot loop. `app/e2e/session-tolerance.spec.js` SHALL replace the previous `#open-sessions` click after a reload of the summary with `#stats-back`; `app/e2e/navigation.spec.js` SHALL still leave the sessions list via `#open-sessions` in the setup and `#back-to-setup`.

#### Scenario: Key figure row counts completed sessions

- **WHEN** the test starts two sessions, confirms the prefilled target each time, ends both and opens the sessions overview
- **THEN** `.history-stats` shows three cards with the values 2 (completed sessions), 2 (shots) and 100 % (hit rate)

#### Scenario: Open session does not change the key figures

- **WHEN** the test starts a third session without ending it and returns to the sessions overview
- **THEN** the cards stay at 2 sessions and 2 shots, while the list shows three entries

#### Scenario: 25-hour-old session is closed on reload

- **WHEN** the test sets the timestamps of an open session to 25 hours ago via IndexedDB and reloads the page
- **THEN** the session counts as completed in `.history-stats`, and `#/session/<id>` redirects to `#/statistik/<id>` instead of showing the numpad

#### Scenario: Undo belongs to the shot loop

- **WHEN** the test stores a shot and measures the running session
- **THEN** `#undo-shot` exists within `.shot-feedback` (not in the header and not in the lower action block), and the URL stays `#/session/<id>`

#### Scenario: Header geometry on sessions and summary

- **WHEN** the test opens the sessions overview and a summary
- **THEN** the header is 57 px (±1 px) high each time, the back chevron 44×44 px without wrapping and the title center within 1 px around the viewport center

#### Scenario: Setup header stays single-line at 320 px

- **WHEN** the test opens the setup at 320×700
- **THEN** the header is 57 px (±1 px) high, the title occupies one line, both actions are visible and the accessible name of the heading is „Neue Session“

#### Scenario: Back from the summary without a new entry

- **WHEN** the test opens a session in the sessions list, reads the history length and taps `#stats-back`
- **THEN** the sessions list is visible again and the history length unchanged

#### Scenario: Settings know their origin

- **WHEN** the test opens the settings from the sessions list and taps `#config-back` in the index
- **THEN** the sessions list is visible again; opened from the summary, the same way leads back into the summary

#### Scenario: Deep link to the summary falls back to setup

- **WHEN** the test opens `#/statistik/<id>` directly and taps `#stats-back`
- **THEN** the setup is visible and the history length unchanged

#### Scenario: End lies in the session header

- **WHEN** the test starts a session and measures the header as well as the lower action block
- **THEN** `#end-session` lies in the header, is at least 44 px high, and the lower action block contains only the shot loop („Weiter“)

#### Scenario: Focus after navigation

- **WHEN** the test switches from the setup into the sessions overview or from the list into a summary
- **THEN** the visible `h1` is the focused element each time

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `navigation-hub.spec.js`, `navigation.spec.js`, `session-tolerance.spec.js`, `session-target.spec.js` and the voice specs

### Requirement: E2E suite covers start error classes, watchdog and status recovery

The Playwright spec `app/e2e/startup-recovery.spec.js` SHALL check the three start error classes, the full-surface watchdog error surface including escalation and safe area, the time-limited preparing status as well as its retry on the built bundle. The spec works without microphone, TTS or ASR model: It deliberately blocks the app bundle (`**/assets/*.js`), `window.indexedDB`, the service worker registration (`**/sw.js`) or delays responses; the voice mocks from `app/e2e/helpers/voiceMocks.js` are not needed. For the sync notice, the spec uses the helpers `openSettings`, `openSync` and `readSettings` from `app/e2e/helpers/settings.js` and configures sync like in `app/e2e/sync.spec.js`. `page.clock` (install + `fastForward`) makes watchdog and status deadlines deterministic. The existing `app/e2e/startup.spec.js` SHALL be adapted to the new anatomy (heading plus cause line instead of a single `#boot-text` message, error state instead of permanent „Wird vorbereitet …“ with blocked registration), without weakening its previous guarantees.

#### Scenario: Start error names the storage class in German

- **WHEN** the spec removes `window.indexedDB` before loading and opens `/`
- **THEN** `section.boot-error` shows the heading „Die App konnte nicht gestartet werden.“, the cause line „Der Speicher der App ist nicht verfügbar.“, the action line „Schließe den Privatmodus oder gib Speicher frei und lade die App neu.“ and „Erneut laden“; „Technische Details“ is closed and the visible cause line contains no English engine text

#### Scenario: Full storage is named as such

- **WHEN** the spec makes `indexedDB.open` fail with a `QuotaExceededError`
- **THEN** the error surface shows „Der Gerätespeicher ist voll.“ and „Gib Speicher frei und lade die App neu.“

#### Scenario: Watchdog shows a surface with details

- **WHEN** the spec aborts the app bundle, installs `page.clock` and advances by 10 100 ms
- **THEN** `#boot` has the class `boot-failed`, shows the heading „Die App konnte nicht geladen werden.“, the cause line, a `details` with „Details“, and `#boot-retry` is visible; „Wird geladen …“ is no longer visible

#### Scenario: Watchdog action lies in the lower third at 320 px

- **WHEN** the spec renders the watchdog surface at 320×568
- **THEN** `#boot-retry` is fully within the viewport and its top edge lies below 378 px

#### Scenario: Second failure escalates

- **WHEN** the watchdog surface appears, the spec clicks „Erneut laden“, the app does not render again and the deadline expires again
- **THEN** the cause line reads „Auch nach dem Neuladen wurde die App nicht geladen. Öffne sie mit Internetverbindung, damit sie sich speichern kann, und lade danach neu.“, and `sessionStorage` contains the increased attempt count

#### Scenario: Successful start clears the attempt counter

- **WHEN** the spec sets the attempt count before loading and the app starts normally
- **THEN** the `sessionStorage` entry is removed

#### Scenario: Safe area keeps both actions clear

- **WHEN** the spec sets `--safe-bottom: 34px` and measures the watchdog as well as the start error surface at 390×844
- **THEN** `#boot-retry` or `.boot-error-retry` ends at least 50 px above the viewport bottom edge each time

#### Scenario: Rejected registration ends „Wird vorbereitet …“

- **WHEN** the spec aborts `**/sw.js` and opens `/`
- **THEN** `.status-bar.failed` shows „Offline-Modus konnte nicht eingerichtet werden.“, the hint „Die App funktioniert weiter, ist aber nicht offline verfügbar.“ and the button „Erneut versuchen“

#### Scenario: Hanging registration ends after 15 s

- **WHEN** the spec leaves the `sw.js` response hanging, installs `page.clock` and advances by 15 100 ms
- **THEN** the status line switches into the error state

#### Scenario: Ongoing installation stays in preparing

- **WHEN** the spec reports an installing registration after loading and advances by 15 100 ms
- **THEN** the status line still shows „Wird vorbereitet …“ and no error class

#### Scenario: Retry resets the status

- **WHEN** the spec clicks „Erneut versuchen“ in the error state and leaves the second `sw.js` response hanging
- **THEN** the status line shows „Wird vorbereitet …“ again, and a further `sw.js` request was started

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `startup-recovery.spec.js` and the adapted `startup.spec.js`

### Requirement: E2E suite covers the calm sync notice

The Playwright spec `app/e2e/startup-recovery.spec.js` SHALL check the sync error banner on the built bundle: grid instead of edge to edge, neutral surface with amber accent instead of danger red, `role="alert"`, German message without HTTP code, closing and „Erneut synchronisieren“. The spec mocks `/api/health` and `/api/sync` via `page.route` like `app/e2e/sync.spec.js` and uses `openSettings`, `openSync` and `readSettings` from `app/e2e/helpers/settings.js` to configure sync. The 401 copy assertion in `app/e2e/sync.spec.js` SHALL be converted to the new message (still „Sync abgelehnt“, „Secret“ and „Daten bleiben lokal“, additionally no „401“ in the message text), without changing the data guarantees.

#### Scenario: Notice sits on the grid and is not red

- **WHEN** sync is configured, `/api/sync` answers with 401 and a session is ended
- **THEN** `.error-banner-sync` lies at least 16 px away from the left and right viewport edge, and its computed background color is not `--danger`

#### Scenario: Message leads with the action

- **WHEN** the sync notice appears
- **THEN** its text reads „Sync abgelehnt: Server-URL und Secret prüfen. Daten bleiben lokal.“ and contains neither „401“ nor an English error message

#### Scenario: Contrast of the notice meets AA

- **WHEN** the spec computes foreground and background color of the sync notice
- **THEN** the contrast ratio is at least 4.5:1

#### Scenario: Closing removes only the notice

- **WHEN** the spec clicks „Schließen“
- **THEN** `.error-banner-sync` is no longer in the DOM, the setup stays visible and the shots stay stored unchanged

#### Scenario: Sync again sends a further sync

- **WHEN** the spec clicks „Erneut synchronisieren“
- **THEN** exactly one further `POST /api/sync` with `Authorization: Bearer <secret>` goes to the server

#### Scenario: New error appears after closing

- **WHEN** the notice was closed and another sync rejects with 401
- **THEN** `.error-banner-sync` appears again with the same message

#### Scenario: Data error stays red

- **WHEN** a data/load error (no sync error) appears as a banner
- **THEN** the banner still uses the danger background color and not the sync styling

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `startup-recovery.spec.js`, `sync.spec.js` and `startup.spec.js`

### Requirement: E2E suite proves stable live regions

The Playwright spec `app/e2e/startup-recovery.spec.js` SHALL prove that status line and error banner are not rebuilt on renders and navigation without a state change. It compares the node identity across a screen change (setup → settings → setup) and observes the text node of the status line with a `MutationObserver`; for the banner it counts the `[role="alert"]` nodes after an unrelated render. The spec sets the viewport to 390×844 and uses `openSettings` from `app/e2e/helpers/settings.js`.

#### Scenario: Status line remains the same node

- **WHEN** the spec notes the `.status-bar` node before the navigation, opens the settings and returns
- **THEN** `document.querySelector('.status-bar')` is the same node

#### Scenario: Unchanged status triggers no text change

- **WHEN** the status line shows „Offline-fähig“ and the spec executes a screen change without status change
- **THEN** the `MutationObserver` has recorded no text change on the status line

#### Scenario: The same error is not announced twice

- **WHEN** a sync error is shown and the spec triggers an unrelated render (e.g. open a view and go back)
- **THEN** exactly one `[role="alert"]` node exists, and it is the same node as before

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `startup-recovery.spec.js`, `startup.spec.js`, `sync.spec.js` and `navigation.spec.js`

### Requirement: E2E suite covers the explained hit rate

The Playwright spec `app/e2e/tolerance-explanation.spec.js` SHALL check on the built bundle that the session summary names the second card `Trefferquote`, shows the session's own threshold in the display unit, renders the explanation sentence visibly only on the first display and keeps it afterwards as the accessible description. It uses `installVoiceMocks` and `startSession` from `app/e2e/helpers/voiceMocks.js` and `seedSecurityData` from `app/e2e/helpers/securityData.js` (load the app once, then seed, then open `#/statistik/<id>`). It sets the viewport to 390 × 844 per test and measures via `boundingBox()`, `getComputedStyle()` and `document.documentElement.scrollWidth`; for 200 % text it sets `document.documentElement.style.fontSize` like `app/e2e/setup-card.spec.js`.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `tolerance-explanation.spec.js` as well as the existing `summary-payoff.spec.js`, `navigation-hub.spec.js`, `session-tolerance.spec.js` and `csv-export.spec.js`

#### Scenario: Hit rate names the converted threshold

- **WHEN** a session with absolute threshold 5 m is opened with display unit yards
- **THEN** the label of the second card reads `Trefferquote` and the threshold line `innerhalb 5,5 yd`

#### Scenario: Explanation only the first time, afterwards for screen readers

- **WHEN** the summary is opened in a fresh browser context and subsequently reloaded
- **THEN** the sentence „Sie zählt die Schläge, die innerhalb der Schwelle am Ziel liegen.“ is visible on the first display, after the reload no longer visually visible, but still content of the `aria-describedby` target of the card

#### Scenario: Legacy data without threshold show no invented rate

- **WHEN** a session without a stored threshold is opened
- **THEN** the card shows `Trefferquote`, the value `–` and `ohne Schwelle`, but neither an explanation sentence nor `0 %`

#### Scenario: No overflow at 320 px and 200 % text

- **WHEN** the summary is opened at 320 × 568 with 16 px root font as well as at 390 × 844 with 32 px root font
- **THEN** `document.documentElement.scrollWidth === clientWidth` each time, and the card stays fully visible

### Requirement: E2E suite covers the session identity of the summary

The Playwright spec `app/e2e/summary-identity.spec.js` SHALL check on the built bundle that the session summary names the viewed session with club, German date and rounded duration, that these details match the tapped history row, that legacy data and special cases stay honest and that the row stays readable at 320 px as well as 200 % text without horizontal overflow. The spec uses `installVoiceMocks` and `startSession` from `app/e2e/helpers/voiceMocks.js`, `openSettings`, `addClub` and `readStore` from `app/e2e/helpers/settings.js` as well as `seedSecurityData` from `app/e2e/helpers/securityData.js` (load the app once, then seed, then open `#/statistik/<id>` or `#/sessions`). It sets the viewport to 390 × 844 per test, measures via `boundingBox()`/`getComputedStyle()` and sets the root font size for the 200 % scenario like `app/e2e/setup-card.spec.js`.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `summary-identity.spec.js`

#### Scenario: Meta line matches the tapped history row

- **WHEN** the test opens a completed session with club, start and end time in the history hub and compares the meta line of the summary with the previously tapped row
- **THEN** the meta line names the same club, the same local date and the duration rounded from the stored timestamps, and the history row names the same session

#### Scenario: Open session and legacy data invent nothing

- **WHEN** a session without `endedAt` is opened via `#/statistik/<id>` and a second session without `clubName` and without a valid `startedAt` is opened
- **THEN** the duration segment is missing for the open session (no `0 min`), and the legacy data session shows `Unbekannter Schläger` without date and without duration

#### Scenario: No overflow at 320 px and 200 % text

- **WHEN** the test measures the summary with a long club name at 320 × 568 with 16 px root font as well as at 390 × 844 with 32 px root font
- **THEN** `document.documentElement.scrollWidth === clientWidth` each time, the meta line wraps within the page, and the header stays single-line (about 57 px high at 320 px, with the larger font at 200 % text, but without a second line)

#### Scenario: Heading is described by the meta line

- **WHEN** the test checks the accessible description of the heading and the role of the meta line
- **THEN** the heading carries `aria-describedby="summary-identity"`, the meta line is a group with a fully spelled-out description (`Samstag`, `November`, `12 Minuten`), and no additional live region exists for the same details

### Requirement: E2E suite proves the real ASR pipeline end to end

Because the deterministic suite mocks the whole voice stack including model
loading (`window.__E2E_VOICE_MOCK__`), a recognizer worker that never starts
shipped unnoticed. The opt-in Playwright spec `app/e2e/voice-model.spec.js`
(own config `app/playwright.voice-model.config.js`, run via
`cd app && npm run test:e2e:voice-model`) SHALL therefore exercise the real
pipeline: production build served by `vite preview`, the real `vosk-browser`
bundle and `/models/vosk-model-small-de-0.15.zip`, and only the device side
mocked – `navigator.mediaDevices.getUserMedia`, `MediaRecorder`,
`AudioContext.decodeAudioData` and `speechSynthesis`/`SpeechSynthesisUtterance`.
It MUST NOT set `window.__E2E_VOICE_MOCK__`.

The spec SHALL replay the committed fixture
`app/e2e/fixtures/dreiundsiebzig.wav` (16 kHz mono, generated by
`app/e2e/fixtures/generate-dreiundsiebzig.sh` with espeak-ng, followed by ~3 s
of silence so Vosk emits its final result) through the recorder mock. Shared
navigation and setup stay in `app/e2e/helpers/voiceMocks.js` and
`app/e2e/helpers/settings.js`; the WAV decoding lives in
`app/e2e/helpers/voiceFixture.js`.

The spec SHALL be excluded from the default `cd app && npm run test:e2e` run so
CI stays fast and hermetic, and MUST be reachable by its own npm script.

#### Scenario: Real worker recognises a spoken distance

- **WHEN** `cd app && npm run test:e2e:voice-model` runs against the production
  build made from the committed `app/index.html` (no `dist/` patch)
- **THEN** the voice settings status reaches „Bereit“, the session calls
  `getUserMedia` at least once, and the spoken „dreiundsiebzig“ appears as the
  confirm value `73`

#### Scenario: The suite does not mock the pipeline away

- **WHEN** the spec loads the app
- **THEN** `window.__E2E_VOICE_MOCK__` is undefined, and the model archive is
  served from the app host rather than replaced by a transcript queue

#### Scenario: A recognizer that cannot start is visible

- **WHEN** the effective policy blocks the worker's generated code (a policy
  without `'unsafe-eval'`, e.g. a build whose CSP was "tightened" back)
- **THEN** the spec fails on the settings status: it shows the actionable error
  within the bounded model wait, `getUserMedia` is never called, and the app
  does not claim to listen

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including the existing
  voice specs, and `app/e2e/voice-model.spec.js` is not part of that run

### Requirement: E2E suite is language-deterministic and covers i18n

The E2E suite SHALL control the display language deterministically: all existing specs run with the language fixed to German (for example through a shared helper function that sets the language before the first render), so that their German string assertions stay stable. In addition, the spec `app/e2e/i18n.spec.js` SHALL verify language switching and the local formats against the built bundle: switching to English in the settings with a visible change without a reload, the document's `lang` attribute, the English date/number format and the bilingual option label ("Deutsch" / "English"). Shared helpers SHALL live in `app/e2e/helpers/` (voice mocks such as `app/e2e/helpers/voiceMocks.js` stay untouched; a language-pinning helper is structured the same way).

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `i18n.spec.js`

#### Scenario: Switching to English is visible

- **WHEN** the i18n test sets the language to "English" in the settings
- **THEN** the settings labels are English without a page reload and the document carries `lang="en"`

#### Scenario: Existing specs stay deterministically German

- **WHEN** an existing spec (e.g. `app/e2e/sync.spec.js`) runs, although its browser language in the runner would be English
- **THEN** the language-pinning helper enforces German, and the spec's German string assertions still hold

#### Scenario: Formats in English

- **WHEN** the i18n test opens a session history with a stored date after switching
- **THEN** the date appears in the English Intl format and a decimal distance uses a period as the separator

### Requirement: E2E proves English errors in the German interface

The Playwright suite SHALL prove in the interface pinned to German that error messages are English: a failed server export in `app/e2e/server-csv-export.spec.js` (or the existing settings spec) shows an English error text and no German error fragment, while the surrounding labels stay German. `app/e2e/sync.spec.js` checks the same principle for a failed sync in the German interface. The existing German assertions for labels, success and status messages stay unchanged; language pinning via `app/e2e/helpers/lang.js` remains.

#### Scenario: Server export fails in the German interface

- **WHEN** the spec pinned to German triggers the server export against an unreachable server
- **THEN** the export message contains the English text (e.g. "Export failed: … unreachable …") and no German error fragment such as „nicht erreichbar", and the surrounding settings texts stay German

#### Scenario: Sync fails in the German interface

- **WHEN** the spec pinned to German triggers a sync against an unreachable server
- **THEN** the error banner text is English, while buttons and status lines of the interface stay German

### Requirement: English server messages are CI/E2E-verified

The English message rule SHALL be secured in two stages: (1) pytest tests against the app factory (test client) assert identical status codes, headers and English `detail` texts for every cataloged error case with `Accept-Language: de`, `en` and without a header; (2) the deployment spec `app/e2e/deployment.spec.js` checks as a smoke step against the started stack that the same rejection case (401 without/wrong secret) returns the same status and the same English message text with and without `Accept-Language`. In addition, a client-side Playwright spec proves that the German-pinned interface shows English error texts when a server export fails (see `ui-internationalization`). No test may need real user data for this.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), and the smoke block of the deployment spec contains the language check (skipped without `E2E_BASE_URL` as before)

#### Scenario: pytest ignores the language header

- **WHEN** `varlock run -- uv run --project server pytest` is executed
- **THEN** tests with `Accept-Language: de`, `en` and without a header exist for auth 401 and export 404 cases, each asserting identical status codes and the same English text

#### Scenario: Smoke against the live stack

- **WHEN** the deployment spec sends the same unauthorized request against `E2E_BASE_URL` with and without `Accept-Language: de`
- **THEN** the status is 401 both times, the `WWW-Authenticate` header is identical and the message is the same English text both times

#### Scenario: German client shows an English export error

- **WHEN** the German-pinned interface triggers a server export against an unreachable server or with a wrong secret
- **THEN** the message shows an English error text without a German error fragment

### Requirement: E2E suite simulates model status without a network

The E2E suite SHALL simulate the state of the voice model list deterministically without a real model download: the existing mock `window.__E2E_VOICE_MOCK__` (helper `app/e2e/helpers/voiceMocks.js`) is extended by a configurable model availability (loaded model keys, simulated download progress), so that specs can check loaded, partially loaded and empty states without a network. No spec may trigger the download of a real model. New spec `app/e2e/voice-models.spec.js`: UI English with the English model (mock transcript "seventy three" → 73), UI English with only the German model (mock transcript "dreiundsiebzig" → 73, parsing follows the model), and a missing model (error message with link → navigation to the settings, download action simulates success).

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `voice-models.spec.js`, without any model download

#### Scenario: English recognition with the English model

- **WHEN** the UI is set to English, the English model is mocked as loaded and the test feeds the transcript "seventy three"
- **THEN** the value 73 appears in the confirmation countdown (`.confirm-value`)

#### Scenario: A missing model leads into the settings

- **WHEN** no model is loaded and the user triggers speech recognition in the session
- **THEN** the English error message appears with a localized link/button, the test navigates by click into the settings to the model list, and the simulated download completes successfully

#### Scenario: Download does not block the session flow

- **WHEN** a simulated model download runs and the user makes numpad entries in parallel
- **THEN** manual entry works unchanged (manual entry takes precedence)

### Requirement: E2E suite covers the app-side account flow

The Playwright spec `app/e2e/account.spec.js` SHALL test the app-side sign-in and account behaviour against a mocked server: `page.route('**/api/auth/mode', …)` reports `multi` (or `single`), and the auth/sync endpoints deliver controlled responses (a session token, 401, 429, or a magic-link/WebAuthn handshake), so no real server is needed. The WebAuthn ceremony SHALL be covered by mocking `navigator.credentials.create/get` in the page (or the CDP virtual authenticator), not by `page.route` alone. Checked are: in `multi` mode the sync area shows the sign-in flow instead of the secret field (and vice versa in `single` mode); a successful sign-in shows the account email and a sign-out action; opening the app with `#verify=<code>` in the URL calls the verify endpoint once at boot, stores the token and strips the fragment; the sync upload carries `Authorization: Bearer <session-token>` (not the shared secret); sign-out with pending records warns first and clears the local data only after confirmation. Server-side user scoping (a user cannot read another's data) is covered by the server pytest suite, not here. The spec uses the shared helpers from `app/e2e/helpers/voiceMocks.js` and `app/e2e/helpers/settings.js`.

#### Scenario: Multi mode shows sign-in instead of the secret field

- **WHEN** the test configures sync against a server whose `**/api/auth/mode` reports `multi`
- **THEN** the sync area shows the email/passkey sign-in flow and no `#settings-sync-secret` field

#### Scenario: Single mode keeps the secret field

- **WHEN** the test configures sync against a server whose `**/api/auth/mode` reports `single`
- **THEN** the sync area shows the shared-secret field and no sign-in flow

#### Scenario: Magic-link deep link signs in at boot

- **WHEN** the test opens the app with `#verify=<code>` and the verify endpoint answers with a session token
- **THEN** exactly one verify request is sent, the account is signed in (email shown) and the URL no longer contains the code; a 401/429 verify response shows the English error and leaves the user signed out

#### Scenario: Sync carries the session token

- **WHEN** the user signs in and a sync runs
- **THEN** `POST /api/sync` is sent with `Authorization: Bearer <session-token>` and not the shared secret

#### Scenario: Sign-out warns about pending data, then clears

- **WHEN** the signed-in user has unsynced pending records and taps sign-out
- **THEN** a warning about the pending data appears first; after confirmation the local clubs/sessions/shots are cleared and the sign-in flow is shown again

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `account.spec.js`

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

### Requirement: E2E suite covers the immediate multi sign-in on connect

The Playwright spec `app/e2e/account.spec.js` SHALL prove in the built bundle that a `multi` server's sign-in flow appears without a secret and without a connection test, both while typing the URL and at boot with a stored configuration, and that a device without a known auth mode shows neither credential until the user connects. It uses the mocked server from `app/e2e/helpers/accountMocks.js` (`page.route` for `**/api/auth/mode` and the auth endpoints), the navigation helpers from `app/e2e/helpers/settings.js` (`openSettings`, `openSync`, `readSettings`, `writeSettings`) and the language fixture from `app/e2e/helpers/lang.js` (German UI). The existing `single`-mode scenarios SHALL stay unchanged in behaviour: URL, secret field, connection test and save as before.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/account.spec.js`

#### Scenario: A fresh sync screen is neutral

- **WHEN** the test opens the sync screen on a fresh installation (no stored auth mode, sync off)
- **THEN** `#sync-credentials` carries `data-auth-mode="unknown"`, neither `#settings-sync-secret` nor `#auth-send-link` exists, `#auth-mode-status` is visible, and no `/api/auth/mode` request was made

#### Scenario: Typed multi URL switches to sign-in without a secret step

- **WHEN** the test opens sync, types the URL of the mocked `multi` server and pauses
- **THEN** `GET /api/auth/mode` was requested, `#auth-send-link` is visible, `#settings-sync-secret` has a count of 0, the same `#settings-server` node still holds the typed URL, and IndexedDB still contains the previously stored URL and its unknown mode (nothing was saved)

#### Scenario: Boot discovery is the sign-in gate

- **WHEN** a device with sync enabled, a stored `single` mode and the URL of the mocked `multi` server is reloaded online and the sync screen is opened
- **THEN** the stored mode becomes `multi`, the sign-in flow is visible without any secret field and without a connection test

#### Scenario: Saving an untouched prefilled URL gates without a restart

- **WHEN** the test starts sync with a stored `multi` server URL while sync is off, switches sync on and clicks `#save-sync` without typing a URL or reloading
- **THEN** the mode probe runs, `#sync-credentials` switches to `multi`, `#auth-send-link` is visible, `#settings-sync-secret` has a count of 0, `#sync-test-result` contains „Anmeldung erforderlich“, and a following `#sync-now` shows the sign-in gate with no `/api/sync` request and no error banner

#### Scenario: Switching sync on reveals the account flow without a save

- **WHEN** the test starts with a stored `multi` server URL, no known auth mode and sync off, opens the sync screen and switches `#settings-sync-enabled` on
- **THEN** one mode request is made, `#sync-credentials` switches to `multi`, `#auth-send-link` is visible, `#settings-sync-secret` has a count of 0, the stored `syncEnabled` is still `false`, and `authMode` becomes `multi` without a save or reload

#### Scenario: An unreachable server keeps the credential area neutral

- **WHEN** the mode endpoint fails, the sync screen is opened with no known mode and sync is switched on
- **THEN** `#sync-credentials` stays `unknown`, `#auth-mode-status` names the unreachable server, `#auth-mode-retry` is visible, neither credential field exists, and no error banner appears

#### Scenario: Single mode stays byte-for-byte the old flow

- **WHEN** the test types the URL of the mocked `single` server
- **THEN** the mode is discovered without a secret, `#settings-sync-secret` stays visible, no account UI appears, and the connection test still reports reachable

#### Scenario: Offline boot stays local and silent

- **WHEN** the app is reloaded offline with a stored `multi` configuration
- **THEN** the setup is usable, no auth-mode request is made, and the sync screen still shows the sign-in flow from the stored mode without a secret field

### Requirement: E2E suite covers passkey sign-in after sign-out

The Playwright spec `app/e2e/passkey-signin.spec.js` SHALL prove in the built
bundle that a passkey is offered again after sign-out. The WebAuthn ceremony
SHALL run against Chrome's CDP virtual authenticator (added per page context,
`browserName === 'chromium'` only) instead of the `navigator.credentials` double
of `account.spec.js`, because only a real authenticator models discoverability:
a credential created with `hasResidentKey: false` is invisible to a request
whose `allowCredentials` is empty. The mocked server SHALL come from
`app/e2e/helpers/accountMocks.js` (`mockAuthServer`, `REGISTRATION_OPTIONS`),
navigation from `app/e2e/helpers/settings.js` (`openSettings`, `openSync`,
`writeSettings`, `readStore`) and the German UI from
`app/e2e/helpers/lang.js`.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/passkey-signin.spec.js`

#### Scenario: A non-discoverable passkey is offered after sign-out

- **WHEN** a passkey is registered with a virtual authenticator that cannot create resident credentials, the test signs out, reloads the app and presses „Mit Passkey anmelden“
- **THEN** the email field still holds the account email (also after the reload), `POST /api/auth/passkey/assert/options` carries it, `allowCredentials` names the registered credential, `POST /api/auth/passkey/assert/verify` follows and the account is signed in again

#### Scenario: A discoverable passkey signs in without an email

- **WHEN** the registration options request `residentKey: "required"`, the virtual authenticator can create resident credentials, the test signs out, clears the email field and presses „Mit Passkey anmelden“
- **THEN** the authenticator holds a resident credential, the request carries `{ email: null }` with an empty `allowCredentials` list, and the account is signed in again

#### Scenario: The spec is sensitive to the regression

- **WHEN** the app stops keeping the account email across sign-out
- **THEN** the first scenario fails on the empty email field (it did before the fix)

### Requirement: Deployment smoke covers the dev tunnel profile and derived auth

E2E coverage SHALL combine the Playwright deployment smoke `app/e2e/deployment.spec.js` (compose model via `docker compose --profile dev-tunnel config --format json`, no live Cloudflare connection, existing production tunnel checks unchanged) with server pytest coverage in `server/tests/test_dev_tunnel_auth.py`. No shared Playwright helper is needed because no app screen changes.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), and `app/e2e/deployment.spec.js` remains skipped without `E2E_BASE_URL` as before

#### Scenario: Dev tunnel service is in the compose model

- **WHEN** `app/e2e/deployment.spec.js` reads `docker compose --profile dev-tunnel config --format json`
- **THEN** the model contains `cloudflared-dev` with profile `dev-tunnel`, a pinned `cloudflare/cloudflared` image tag (not `latest`), no published ports, `restart: unless-stopped`, no token requirement and the internal target `http://web:80`

#### Scenario: Dev tunnel profile stays out of default and production starts

- **WHEN** the spec reads `docker compose config --services`
- **THEN** `cloudflared-dev` is absent from the default services, while `cloudflared` remains exclusive to the `tunnel` profile and the existing production tunnel scenarios pass unchanged

#### Scenario: Server tests cover host-derived auth

- **WHEN** `varlock run -- uv run --project server pytest` is executed from the repo root
- **THEN** `server/tests/test_dev_tunnel_auth.py` passes and proves that `*.trycloudflare.com` hosts derive magic-link base, WebAuthn `rpId` and expected origin, while non-tunnel and lookalike hosts keep the configured values

### Requirement: E2E suite covers code sign-in without any link

The Playwright spec `app/e2e/signin-code.spec.js` SHALL prove in the built bundle that a `multi` account signs in by typing the emailed code, with no deep link and no WebAuthn involved: email entry, code request, code entry, signed-in state. The server SHALL be mocked through `app/e2e/helpers/accountMocks.js` (`mockAuthServer`, `sessionPayload`; its route set covers the code request and verify endpoints), navigation through `app/e2e/helpers/settings.js` and the German UI through the auto fixture in `app/e2e/helpers/lang.js`, so the spec needs neither a real server nor SMTP. The existing boot-deep-link coverage in `app/e2e/account.spec.js` SHALL be kept and updated to the new copy.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/signin-code.spec.js` and the updated `app/e2e/account.spec.js`

#### Scenario: Passkey is the primary sign-in action

- **WHEN** the mocked server reports `multi` mode and the sync area renders the signed-out block
- **THEN** the passkey sign-in button is present as the primary action and the email field with the code-request button is present below it, with no shared-secret field anywhere

#### Scenario: Typing the code signs the account in

- **WHEN** the user enters the account email, requests a code, types the code the mocked verify endpoint expects (in lowercase, without the separator) and confirms
- **THEN** `POST /api/auth/verify` carries the normalized code, the returned session is stored (the signed-in block shows the account email) and the next sync request uses the session token bearer

#### Scenario: A wrong code stays signed out with the server error

- **WHEN** the user submits a code the mocked server rejects as unknown/expired
- **THEN** the server's English error is shown in the block, the account stays signed out and the code field remains editable

#### Scenario: Code sign-in offers passkey registration

- **WHEN** a code sign-in completes on a device where the mocked WebAuthn support is present
- **THEN** the signed-in block shows the passkey offer and pressing it starts the registration ceremony against the mocked server

#### Scenario: The deep link still signs in at boot

- **WHEN** `app/e2e/account.spec.js` opens the app freshly with `/#verify=<valid-code>`
- **THEN** the app verifies the code once at boot, stores the session and strips the fragment (the kept behavior of the previous change)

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

### Requirement: E2E suite covers responsive settings reflow

`app/e2e/settings-responsive.spec.js` SHALL verify the settings screens at 320×568 and 390×844 with root 32 px, using the German fixture from `app/e2e/helpers/lang.js` and helpers from `app/e2e/helpers/settings.js` (no real microphone or model download). It SHALL measure overflow via `document.documentElement.scrollWidth <= clientWidth` and boxes via `boundingBox()`/`getBoundingClientRect()`, keeping the 390×844 header guarantees (57 px ±1, centered title, 44×44 chevron) green.

#### Scenario: No horizontal overflow on any settings screen

- **WHEN** the spec opens the settings index, clubs, unit and tolerance, voice input, data and sync at 320×568 and at 390×844 with root font size 32 px
- **THEN** `document.documentElement.scrollWidth` equals `document.documentElement.clientWidth` on each screen

#### Scenario: Index rows stack without losing the chevron

- **WHEN** the spec renders the settings index at 320×568 and at 390×844 with root font size 32 px
- **THEN** label and summary wrap or stack inside each row, the chevron's right edge stays within the row's right edge, and no row widens the document

#### Scenario: Club names stay visible in the bag

- **WHEN** the spec adds clubs with short and long names and opens the bag at 320×568 and at 390×844 with root font size 32 px
- **THEN** every `.club-row-name` has a visible width greater than zero and a non-zero height, long names wrap or show an ellipsis inside the row, range and delete sit inside the row without overlap, and the accessible name of edit/delete contains the full club name

#### Scenario: Header title is not overlapped and action wraps

- **WHEN** the spec opens the bag and the unit screen at 320×568 and at 390×844 with root font size 32 px
- **THEN** the title's bounding box does not intersect the back chevron or the `#add-club` action, the chevron remains 44×44 px, and `#add-club` moves into its own line below the title instead of overlapping it

#### Scenario: Unit title and voice model info are not clipped

- **WHEN** the spec opens the unit screen and the voice screen at 320×568 and at 390×844 with root font size 32 px
- **THEN** the „Einheit und Toleranz“ heading's `scrollWidth` fits its `clientWidth`, and every voice model name/status fits inside its row without overflowing the document

#### Scenario: Existing 390 px header guarantees hold

- **WHEN** the spec opens all five settings screens at 390×844 with normal text size
- **THEN** the header stays 57 px (±1 px) high, the title center is within 1 px of the viewport center, and the back chevron is 44×44 px

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/settings-responsive.spec.js`, `app/e2e/settings-index.spec.js`, `app/e2e/bag-screen.spec.js` and `app/e2e/settings-build-stamp.spec.js`

### Requirement: E2E suite covers settings system controls

The Playwright spec `app/e2e/settings-controls.spec.js` SHALL check the settings design-system controls at 390×844 via computed styles and bounding boxes on the built bundle, using `app/e2e/helpers/settings.js` and `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `VOICE_MODEL_KEYS`). Existing bag specs and helpers SHALL adapt to the single empty-state add action without weakening assertions.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `settings-controls.spec.js` and the adapted `clubs.spec.js`, `bag-screen.spec.js`, `settings-saves.spec.js`, `settings-index.spec.js`, `voice-settings.spec.js`, `settings-model-download.spec.js` and `sync.spec.js`

#### Scenario: Settings controls use the system font and 44 px height

- **WHEN** the spec opens the settings index, clubs, unit and threshold, voice input, data and sync screens at 390×844
- **THEN** every visible button, input and select computes the body `system-ui` font stack with `line-height: 1.4`, and every one has a height of at least 44 px, including the borderless primary buttons and the voice „Herunterladen“ buttons

#### Scenario: One primary action where scoped and single empty-state CTA

- **WHEN** the spec opens the voice screen with both models not loaded and the empty clubs screen
- **THEN** the voice screen shows two secondary „Herunterladen“ buttons and zero `.btn-primary`, the empty clubs screen shows exactly one visible „+ Hinzufügen“ button and no header duplicate, and each non-sync settings view has at most one visible `.btn-primary`

#### Scenario: Form field grouping is measured on unit and sync

- **WHEN** the spec measures the unit and threshold screen and the sync screen at 390×844
- **THEN** every label sits 6 px (±1 px) above its own control, and consecutive fields are separated by at least 16 px

#### Scenario: Loading state, color scheme and progress are dark and readable

- **WHEN** the spec starts a speech model download with a stalled model stream and observes the loading state
- **THEN** the loading status computes Sight Green (`rgb(74, 222, 128)`) with contrast of at least 4.5:1 against the row surface, the root computes `color-scheme: dark`, `<meta name="color-scheme" content="dark">` exists, and the progress element computes dark color scheme with a Sight-Green accent

#### Scenario: Switches are accessible system switches with visible focus

- **WHEN** the spec opens voice input and sync, toggles each switch and tabs to a control
- **THEN** every toggle row is at least 44 px high, the switch is found by `role="switch"` with matching `aria-checked` after toggling, it renders with the designed switch styling instead of a platform checkbox, and keyboard focus draws a solid 2 px Sight-Green outline

#### Scenario: Failed model download focuses the English error banner

- **WHEN** the spec triggers a failing model download through `installVoiceMocks` with a `{ fail: true }` download plan
- **THEN** the `role="alert"` error banner shows the English message from `errors.json`, `document.activeElement` is the banner (not `BODY`), and the model row returns to „Nicht geladen“ with the secondary „Herunterladen“ action

#### Scenario: Existing bag and settings specs remain unweakened

- **WHEN** the adapted `clubs.spec.js`, `bag-screen.spec.js`, `settings-saves.spec.js` and the shared `addClub` helper run against the empty bag
- **THEN** they open the add form through the single empty-state CTA (or the header action when clubs exist) and keep all previous assertions unchanged

### Requirement: E2E suite covers sync disclosure and guided flow

The Playwright spec `app/e2e/settings-sync-disclosure.spec.js` SHALL cover the progressive sync screen on the built bundle at 390×844. It SHALL use `app/e2e/helpers/settings.js` (`openSettings`, `openSync`, `expandSyncAdvanced`, `readSettings`, `addClub`) and `app/e2e/helpers/accountMocks.js` (`mockAuthServer`, `mockAuthMode`, `writeSettings`, `installWebAuthnMock`). It MUST run without a real server and assert geometry with `boundingBox()` and focus with `document.activeElement`.

#### Scenario: Default sync-off screen is compact and reveals advanced fields

- **WHEN** the test opens the sync screen with sync off and presses „Erweitert“
- **THEN** the start state shows only the toggle, status/hint, server URL and closed disclosure without credentials or action buttons; expanding reveals storage mode and retention and focuses storage mode; no values were persisted

#### Scenario: Typed URL while sync is off probes without showing credentials

- **WHEN** the test types a mocked `multi` server URL into `#settings-server` on the compact sync-off screen, waits for the debounced probe, then checks `#sync-credentials` and toggles `#settings-sync-enabled` on without saving
- **THEN** exactly one `/api/auth/mode` request was made without secret/save/test, the URL node, value and focus are retained, `#sync-credentials` stayed hidden while sync was off, and once sync is on it becomes visible with `data-auth-mode="multi"` and the sign-in flow

#### Scenario: Guided steps follow the discovered auth mode

- **WHEN** the test enables sync against a mocked `single` or `multi` server
- **THEN** in unknown mode only the mode-status block with inline `#auth-mode-retry` shows and no `#test-connection`/`#sync-now`; in `single` mode secret and final actions appear; in `multi` signed-out account flow appears with final actions hidden; after sign-in the final actions appear; each visible `.sync-actions .btn` is at least 44 px high and its label stays on one line

#### Scenario: One primary action and dirty-only save bar

- **WHEN** the test toggles sync on at 390×844 and later saves
- **THEN** while dirty `#save-sync` is the sole primary action, sits in the sticky bar within the viewport (height ≥44 px), and is visible without scrolling; clicking it shows „Gespeichert“ in `#sync-saved`, retains focus there, hides the save button and removes the sticky bar; in a clean multi code-entry state `#auth-verify-code` is primary and `#auth-passkey-signin` is secondary

#### Scenario: Hidden invalid retention opens disclosure with focused error

- **WHEN** the test types an invalid retention, closes the disclosure and presses „Speichern“
- **THEN** the disclosure opens, `#settings-retention-error` is visible, `#settings-retention-days` has `aria-invalid="true"` and focus, and IndexedDB is unchanged

#### Scenario: Code request and sign-out focus

- **WHEN** the test requests a code and later opens sign-out confirmation as a signed-in user with a pending record
- **THEN** after the code request `document.activeElement` is `#settings-auth-code`; after `#auth-sign-out` `#auth-signout-warning` is visible and focused, `#auth-signout-confirm` is danger-styled, and no `.btn-primary` or `#sync-save-bar` is visible; cancel returns focus to `#auth-sign-out`

#### Scenario: Failed manual sync shows a focused banner in view

- **WHEN** the test scrolls the sync screen, clicks `#sync-now` against a failing `/api/sync` route and then dismisses the banner
- **THEN** `.error-banner-sync` lies within the 390×844 viewport and `document.activeElement` is the banner root with `#error-banner-retry` and `#error-banner-dismiss` visible; dismissing removes the banner and returns focus to `#sync-now`

#### Scenario: All E2E tests run green via `npm run test:e2e`

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/settings-sync-disclosure.spec.js`

### Requirement: Existing sync and settings specs are migrated without weakening

Existing Playwright specs touching sync controls (`app/e2e/{sync,settings-index,settings-controls,settings,settings-reload-drafts,navigation,account,signin-code,passkey-signin,startup-recovery,server-csv-export,restore}.spec.js`) SHALL migrate to the compact/guided screen. Fields behind „Erweitert“ SHALL open via `expandSyncAdvanced` (`app/e2e/helpers/settings.js`); the three sync draft scenarios MUST stay verbatim and assertions intact.

#### Scenario: Advanced field specs expand the disclosure through the helper

- **WHEN** a migrated spec sets storage mode or retention days
- **THEN** it calls `expandSyncAdvanced(page)` first, the disclosure is expanded and the existing value assertions remain unchanged

#### Scenario: Three sync draft scenarios remain verbatim

- **WHEN** the migrated sync specs run
- **THEN** the scenarios „the first connection test on a freshly opened settings view keeps the typed URL“, „tapping the connection test with a finger keeps the typed URL“ and „a finishing auto-sync keeps a settings draft typed while it was running“ pass with unchanged titles, URL value, node identity, focus and nothing persisted

#### Scenario: Settings-controls spec migrates its sync save-bar assertion

- **WHEN** `app/e2e/settings-controls.spec.js` reaches the sync screen after change 3
- **THEN** in the clean state it asserts `#save-sync` is hidden and `#sync-save-bar` is not sticky; after toggling `#settings-sync-enabled` (dirty) it asserts `#save-sync` is visible, `.btn-primary` and ≥44 px, and `#sync-save-bar` is sticky within the viewport; the spec's sync font, height and field-grouping assertions remain; the assertion was migrated, not deleted or weakened

#### Scenario: Responsive spec needs no sync assertion change

- **WHEN** `app/e2e/settings-responsive.spec.js` from change 1 runs with the compact sync start state
- **THEN** its sync header and overflow assertions pass unchanged (no sync-control or sticky-bar assumption), and no assertion is deleted or weakened

#### Scenario: All E2E tests run green via `npm run test:e2e`

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `settings-sync-disclosure.spec.js`, migrated specs and unchanged `settings-responsive.spec.js`

### Requirement: E2E suite covers settings copy and terminology

The Playwright spec `app/e2e/settings-copy.spec.js` SHALL verify the settings copy in the built bundle using `app/e2e/helpers/lang.js` (German fixture and English pinning), `app/e2e/helpers/settings.js` (navigation), `app/e2e/helpers/accountMocks.js` (auth-mode mock) and `app/e2e/helpers/voiceMocks.js` (`VOICE_MODEL_KEYS`): consistent tolerance terminology, English threshold errors in the German UI, jargon-free sync copy and speech-model rows without locale codes.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/settings-copy.spec.js` and the updated existing settings specs

#### Scenario: German settings terminology is consistent

- **WHEN** the test opens the settings index and the unit and tolerance subpage in the German UI
- **THEN** the index row and heading read „Einheit und Toleranz“, the mode label reads „Toleranz-Modus“, the value label reads „Toleranz (Yards)“, the index summary names „Toleranz“, and „Schwellen-Modus“ is absent

#### Scenario: English settings terminology is consistent

- **WHEN** the test pins the browser language to English and opens the settings index and the unit and tolerance subpage
- **THEN** the index row and heading read "Unit and tolerance", the mode label reads "Tolerance mode", the value label reads "Tolerance (Yards)", the index summary names "Tolerance", and "Threshold mode" is absent

#### Scenario: Invalid threshold shows English errors in the German UI

- **WHEN** the test enters 0 and then 7.5 as absolute threshold in the German UI
- **THEN** the inline errors read "The tolerance must be greater than 0." and "The absolute tolerance must be a whole number.", no German error fragment appears, the field label stays „Toleranz (Yards)“, aria-invalid is true and focus stays in the field

#### Scenario: German sync copy avoids jargon

- **WHEN** the test opens the sync subpage in the German UI, expands „Erweitert“ with `expandSyncAdvanced`, first enables sync with an unknown mode and then uses a mocked `single` auth mode
- **THEN** the neutral status reads „Noch unbekannt, ob dieser Server Konten nutzt – das wird beim Verbinden geprüft.“, the credential label reads „Server-Geheimnis (Shared Secret)“ with placeholder „Geheimnis aus der Server-Konfiguration“, the minimal storage option reads „Minimal lokal (alte synchronisierte Sessions entfernen)“, and „Anmeldeart“, „Bearer-Secret“ and „synced“ appear nowhere

#### Scenario: English sync copy avoids jargon

- **WHEN** the test pins the browser language to English and opens the sync subpage, expands the sync disclosure with `expandSyncAdvanced`, first enables sync with an unknown mode and then uses a mocked `single` auth mode
- **THEN** the neutral status reads "Not known yet whether this server uses accounts – it is checked on connect.", the credential label reads "Server secret (shared secret)" with placeholder "Secret from the server configuration", the minimal storage option reads "Minimal local (remove old synchronized sessions)", and "sign-in method", "bearer secret" and "old synced sessions" appear nowhere

#### Scenario: Speech model rows show endonyms without locale codes

- **WHEN** the test opens the voice settings in the German UI and then in the English UI
- **THEN** the rows name the languages „Deutsch“ and „English“ in both languages, no `.voice-model-code` element exists, and no row shows a separate „DE“/„EN“ or „de“/„en“ tag

#### Scenario: New specs from changes 1 to 3 follow the rename without losing change 3 labels

- **WHEN** `cd app && npm run test:e2e` runs `settings-responsive.spec.js`, `settings-controls.spec.js` and `settings-sync-disclosure.spec.js` after the copy migration
- **THEN** every assertion on the renamed group title or mode label uses „Einheit und Toleranz“ / „Toleranz-Modus“, the sync disclosure label („Erweitert“ in German) and its step labels remain unchanged, and no assertion was weakened or removed

### Requirement: E2E suite covers the 450 voice range and 5-second countdown

The Playwright specs `app/e2e/setup-card.spec.js` and `app/e2e/voice-input.spec.js` SHALL prove voice input accepts a range up to 450 and rejects values above 450, and that the correction countdown lasts 5 seconds. They use `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `enableVoice`, `startSession`) and `app/e2e/helpers/settings.js` without real microphone, TTS or ASR model.

#### Scenario: All E2E tests run green via `npm run test:e2e`

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/setup-card.spec.js` and `app/e2e/voice-input.spec.js`

#### Scenario: Setup accepts a range of 450 with voice input

- **WHEN** `app/e2e/setup-card.spec.js` enables voice input, opens „Range anpassen“ and enters max 450
- **THEN** the hint reads values from 1 to 450, the session starts, and the stored session carries rangeMax 450

#### Scenario: Setup rejects a range above 450 with voice input

- **WHEN** the spec enters max 500 with voice input enabled and taps „Session starten“
- **THEN** `#range-error` names the limit 450, no numpad appears, the URL stays `/`, and no session is stored

#### Scenario: Recognized value waits out the 5-second countdown

- **WHEN** `app/e2e/voice-input.spec.js` voices "dreiundsiebzig" and the confirming countdown appears
- **THEN** `#confirm-countdown` reads „Wird in 5 Sekunden gespeichert …“, the shot count stays at 0 after 3.5 seconds, and after the countdown expires the header shows "1 Schläge" and the numpad is visible again

### Requirement: E2E suite covers the settings footer build stamp minutes and GitHub link

The Playwright specs `app/e2e/settings-build-stamp.spec.js` and `app/e2e/settings-footer.spec.js` SHALL verify the footer on the built bundle: minute build stamp format in footer and console, and the localized GitHub link next to the privacy link with href, new-tab attributes and localized labels. Both use `app/e2e/helpers/settings.js` and the German fixture from `app/e2e/helpers/lang.js`; `app/e2e/helpers/voiceMocks.js` stays untouched.

#### Scenario: All E2E tests run green via `npm run test:e2e`

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/settings-build-stamp.spec.js` and `app/e2e/settings-footer.spec.js`

#### Scenario: Build stamp shows minutes in footer and console

- **WHEN** `app/e2e/settings-build-stamp.spec.js` opens the settings index and collects console output
- **THEN** `#build-stamp` matches `^Build: [0-9a-f]{7,40} \d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$`, stays at least 12 px, and the single `[wedge] build …` console line matches the same minute stamp format

#### Scenario: GitHub link sits next to the privacy notice

- **WHEN** `app/e2e/settings-footer.spec.js` opens the settings in German and in English
- **THEN** `#settings-footer #open-github` is visible with text „GitHub“, href `https://github.com/tincher/wedge-game`, `target="_blank"`, `rel="noopener noreferrer"`, localized German/English aria-label, follows `#open-privacy` in DOM order, and the privacy link keeps its localized label

#### Scenario: Footer links stay contained on mobile and at 200 % text

- **WHEN** `app/e2e/settings-footer.spec.js` opens the settings at 320×568 or at 390×844 with root font size 32 px
- **THEN** both `#open-privacy` and `#open-github` are visible, at least 44 px high, inside the viewport, and `document.documentElement.scrollWidth` equals `clientWidth`
