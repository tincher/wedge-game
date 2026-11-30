# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E suite covers the settings index

The Playwright spec `app/e2e/settings-index.spec.js` SHALL check the index: group rows with value summary and chevron, no save button, navigation to the subpages, the back target (statistics or setup), the autosave confirmation and that an invalid threshold keeps the input. The tests set the viewport to 390×844 per test and use `app/e2e/helpers/settings.js`.

#### Scenario: Index shows groups and summaries

- **WHEN** the test opens the settings
- **THEN** the group rows (clubs, units and tolerance, voice input, data, sync) are visible with summary and chevron, without a save button

#### Scenario: Back target from the statistics

- **WHEN** the test opens the settings from the statistics and taps back
- **THEN** it lands back in the statistics

#### Scenario: Invalid threshold keeps the input

- **WHEN** the test enters an empty or 0 threshold
- **THEN** the input stays in the field, a German inline error appears and aria-invalid is set

### Requirement: E2E suite covers the club page

The Playwright spec `app/e2e/bag-screen.spec.js` SHALL check the club page: ascending order, creation behind `+ Hinzufügen`, explicit edit mode (title/cancel/highlighted row), deletion with confirmation and undo, empty state, truncation of long names (`document.scrollWidth === document.clientWidth`), hit areas via `boundingBox()` and accessible names. One computed contrast pair (white on primary or danger) SHALL be asserted at at least 4.5:1. Clubs are created deterministically via the UI or IndexedDB, never via random UUID order.

#### Scenario: Order and creation

- **WHEN** the test creates clubs with different minimum distances
- **THEN** the list is sorted ascending and the form appears only after `+ Hinzufügen`

#### Scenario: Edit mode visible

- **WHEN** the test taps a row
- **THEN** a panel appears titled „Schläger bearbeiten – <Name>“, with cancel and „Änderungen speichern“, the row is highlighted and the name field is focused

#### Scenario: Deletion with undo

- **WHEN** the test deletes a club and taps undo
- **THEN** the club is back in the list

#### Scenario: No horizontal scroll and large hit areas

- **WHEN** the test creates a long name and measures the rows at 390 px
- **THEN** `document.scrollWidth === document.clientWidth`, the row buttons are ≥44×44 px with ≥12 px spacing and the accessible name contains the club name

#### Scenario: Contrast pair meets AA

- **WHEN** the test checks the computed foreground/background color of a primary or danger button
- **THEN** the contrast ratio is at least 4.5:1

### Requirement: E2E suite covers the save paths

The Playwright spec `app/e2e/settings-saves.spec.js` SHALL check that no silent draft loss occurs: saving a club does not discard a threshold draft, a unit change does not delete a new club draft, and back does not drop a change. In addition, a unit change SHALL write only `settings.unit` and leave saved sessions/tolerances unchanged.

#### Scenario: Saving a club keeps the threshold draft

- **WHEN** the test types a threshold and saves a club
- **THEN** the threshold draft is kept

#### Scenario: Unit change keeps the club draft

- **WHEN** the test types a new club and changes the unit
- **THEN** the club draft is kept

#### Scenario: Unit change writes only the unit

- **WHEN** the test changes the unit and reads IndexedDB
- **THEN** only `settings.unit` is changed; sessions and tolerances remain unchanged

### Requirement: E2E suite covers build stamp and reload drafts

The Playwright specs `app/e2e/settings-build-stamp.spec.js` and `app/e2e/settings-reload-drafts.spec.js` SHALL check the ported device fix: the build stamp is visible in the index footer and is logged once at startup; a settings draft survives a full reload, the sync secret is never persisted, and the mirror is cleared after saving as well as when leaving the settings area. Both specs use `app/e2e/helpers/settings.js` for navigation and set 390×844. The secret, clear-on-save and clear-on-leave assertions MUST be retained.

#### Scenario: Build stamp visible

- **WHEN** the test opens the settings
- **THEN** `#build-stamp` in the `#settings-footer` shows „Build: <HEAD> <UTC-Zeit>“ and the console contains exactly one build line

#### Scenario: Draft survives reload without the secret

- **WHEN** the test types URL and threshold, types the secret and reloads the page
- **THEN** URL and threshold are back, the secret shows the saved value and the sessionStorage entry contains neither the secret value nor the secret field ID

#### Scenario: Saving and leaving clear the mirror

- **WHEN** the test saves or leaves the settings area
- **THEN** the sessionStorage entry is empty and a reload shows the saved values

### Requirement: Settings helpers are maintained centrally

The E2E suite SHALL bundle the settings helpers in `app/e2e/helpers/settings.js`: `openSettings(page)`, `openBag(page)`, `addClub(page, {name,min,max})`, `readClubRows(page)`. The existing imports from `app/e2e/helpers/voiceMocks.js` SHALL keep working (re-export or deliberate update of all importers); voice mocks stay in `voiceMocks.js`.

#### Scenario: Helpers maintained centrally

- **WHEN** the settings UI changes
- **THEN** only the shared helper file has to be adjusted, not every spec individually

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including the new specs `settings-index.spec.js`, `bag-screen.spec.js`, `settings-saves.spec.js`

### Requirement: Existing settings specs are migrated to the new pages

The E2E suite SHALL migrate the existing settings specs to index + subpages without weakening assertions: `settings.spec.js`, `clubs.spec.js`, `offline.spec.js`, `sync.spec.js`, `session-tolerance.spec.js`, `csv-export.spec.js`, `server-csv-export.spec.js`, `settings-model-download.spec.js`, `voice-settings.spec.js`, `voice-input.spec.js`, `voice-session.spec.js`, `session-flow.spec.js`, `session-input.spec.js` and `club-units.spec.js`. Selectors move to the new pages (e.g. `#settings-unit`/`#settings-threshold` on units and tolerance, the sync IDs on sync, `#export-all-csv`/`#export-server-csv` on data); the club IDs and `.club-list` stay on the club page. The other lead's three sync scenarios ("the first connection test on a freshly opened settings view keeps the typed URL", "tapping the connection test with a finger keeps the typed URL", "a finishing auto-sync keeps a settings draft typed while it was running") SHALL stay word-for-word and pass on the new pages.

#### Scenario: Migrated specs stay green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all migrated specs pass (0 failures) without any assertion having been weakened

#### Scenario: Sync draft scenarios stay word-for-word

- **WHEN** the sync specs run on the new pages
- **THEN** the three draft scenarios pass with unchanged titles and assertions (URL, node identity, focus, nothing persisted)

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including all migrated specs
