# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
