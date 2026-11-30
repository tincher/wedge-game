# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E suite covers the sync draft and the save confirmation

The Playwright spec `app/e2e/settings-index.spec.js` SHALL check the explicit sync save path as a coherent flow: flipping the switch without saving, visible draft hint and unlocked save button inside the viewport, then saving with a „Gespeichert“ confirmation in an `aria-live="polite"` line and the subsequent index state. The spec uses the helpers from `app/e2e/helpers/settings.js` (`openSettings`, `openSync`, `readSettings`) and the 390×844 viewport. The assertions MUST prove that the switch alone persists nothing (IndexedDB stays on the old value) and that the index summary names the saved state.

#### Scenario: Flipping marks the draft without saving

- **WHEN** the test opens the sync subpage, flips `#settings-sync-enabled` and reads via `readSettings`
- **THEN** `#sync-saved` shows „Ungespeicherte Änderungen“, the save button `#save-sync` lies fully inside the 844-px viewport and IndexedDB still contains `syncEnabled: false`

#### Scenario: Index names the saved state plus draft hint

- **WHEN** the test returns to the index after flipping and opens the sync subpage again
- **THEN** the sync row shows „Aus“ and „Ungespeicherte Änderung“, and the switch shows „An“ because of the draft

#### Scenario: Saving confirms and updates the index

- **WHEN** the test clicks `#save-sync`
- **THEN** `#sync-saved` shows „Gespeichert“, `document.activeElement` is `#sync-saved`, IndexedDB contains `syncEnabled: true`, and after going back the sync row shows „An“ without a draft hint

#### Scenario: Connection test result is a live region

- **WHEN** the test renders the sync subpage
- **THEN** `#sync-test-result` carries `role="status"` and `aria-live="polite"`

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `settings-index.spec.js`

### Requirement: E2E suite checks header geometry, switch hit areas and focus

The Playwright spec `app/e2e/settings-index.spec.js` SHALL measure the header of every settings screen at 390×844 (height 57 px ±1 px, title center ±1 px around the viewport center, back chevron on one line), check the toggle rows for at least 44 px height and `role="switch"` with a matching `aria-checked`, and assert the focus after navigation and sync saving. The measurements are taken via `boundingBox()` and `getBoundingClientRect()` in the built bundle; the spec uses `app/e2e/helpers/settings.js`.

#### Scenario: Header stays stable on all five screens

- **WHEN** the test opens the five groups and measures the header and the title each time
- **THEN** the header is 57 px (±1 px) high, the title center lies within 1 px of 195, and the back button is 44×44 px without wrapping

#### Scenario: Toggle rows are 44 px high and announce themselves as switch

- **WHEN** the test opens voice input and sync
- **THEN** each `.toggle-row` is at least 44 px high, and `getByRole('switch')` finds the switch with a matching `aria-checked`

#### Scenario: Navigation puts the focus on the heading

- **WHEN** the test opens the group units and tolerance from the index and then goes back
- **THEN** `document.activeElement` is the visible `h1` each time

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `settings-index.spec.js`

### Requirement: E2E suite checks delete dialog, edit actions and build stamp

The Playwright specs `app/e2e/bag-screen.spec.js` and `app/e2e/settings-build-stamp.spec.js` SHALL cover the remaining critique points: Escape closes the delete confirmation without deletion and returns the focus to the row button; an open edit and a delete confirmation do not coexist; the edit actions are each at least 44 px high and on one line; the build stamp is at least 12 px in size. The bag spec uses `openSettings`, `addClub` and `readClubRows` from `app/e2e/helpers/settings.js`, the build spec uses `openSettings`.

#### Scenario: Escape closes the delete confirmation

- **WHEN** the test taps delete for a club and presses Escape
- **THEN** `#delete-confirm` is closed, the club is still in the list, and `document.activeElement` is the delete button of the row

#### Scenario: Delete confirmation closes the editing

- **WHEN** the test opens an edit and taps delete for another club
- **THEN** `#club-form` is closed and only the confirmation for the tapped club is visible

#### Scenario: Edit actions are on one line and 44 px high

- **WHEN** the test opens the editing at 390 px
- **THEN** `#cancel-club` and `#save-club` are each at least 44 px high, and their labels fit on one line

#### Scenario: Build stamp is at least 12 px

- **WHEN** the test opens the settings
- **THEN** the browser computes a font size of at least 12 px for `#build-stamp`

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `bag-screen.spec.js` and `settings-build-stamp.spec.js`
