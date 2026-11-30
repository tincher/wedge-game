# Settings Screen Specification

## ADDED Requirements

### Requirement: Settings index with group rows

The app SHALL open the settings as an index of group rows: clubs, units and tolerance, voice input, data and sync. Each row SHALL carry a value summary and a chevron and lead to its subpage. The index SHALL not contain a save button and SHALL provide a footer placeholder (`#settings-footer`) at the end. The club summary names the count and the total range in the display unit; units and tolerance names unit and threshold value; voice input and sync name on/off.

#### Scenario: Index shows groups with summary

- **WHEN** the user opens the settings
- **THEN** they see a list of group rows with value summary and chevron, without a save button

#### Scenario: Club summary updates

- **WHEN** the user creates or deletes a club and returns to the index
- **THEN** the club row shows the new count and range

### Requirement: Navigation and back target

The app SHALL open each group as its own subpage with `← Zurück` to the index. The back button of the index SHALL lead to the point of origin of the settings: if the settings were opened from the statistics, the user lands back in the statistics; if they were opened from the setup, in the setup. The back button of a subpage SHALL always lead to the index, never directly to the setup.

#### Scenario: Opened from the statistics, returns to the statistics

- **WHEN** the user opens the settings from the statistics and taps back in the index
- **THEN** they land back in the statistics, not in the setup

#### Scenario: Subpage returns to the index

- **WHEN** the user opens a subpage (e.g. units and tolerance) and taps back
- **THEN** they land in the settings index

### Requirement: Autosave for unit, threshold and language

The app SHALL save changes to the display unit, the failure threshold (mode and value) and voice input automatically after a short delay (debounce, about 400 ms), without a save button. After a successful save, a visible „Gespeichert“ confirmation SHALL appear in an `aria-live="polite"` line. The index summary SHALL show the saved change when navigating back.

#### Scenario: Changing the unit saves automatically with feedback

- **WHEN** the user opens units and tolerance, changes the unit and goes back
- **THEN** the change is saved, the summary is updated, and a saved confirmation (aria-live polite) was visible

#### Scenario: Changing the threshold saves without a button

- **WHEN** the user enters a valid threshold value and the debounce delay passes
- **THEN** the value is saved and the saved confirmation is visible, without a save button having been clicked

### Requirement: Threshold validation before saving

The app SHALL validate the failure threshold per mode before a value reaches `settingsRepo`: absolute an integer greater than 0, percentage a decimal number greater than 0. Empty, 0 or invalid values MUST never be persisted. Invalid input SHALL stay in the field, show a German inline error at the field, set `aria-invalid` and keep the focus in the field; as long as the value is invalid, no autosave SHALL take place. The semantics of the threshold (absolute in `thresholdUnit`, percentage as a share) remain determined by `session-tolerance` and are not changed here.

#### Scenario: Empty or 0 threshold is kept and not saved

- **WHEN** the failure threshold is empty or 0
- **THEN** the input is kept, a German inline error stands at the field, aria-invalid is set and the focus is in the field

#### Scenario: Non-integer absolute threshold is rejected

- **WHEN** the user enters a non-integer value in absolute mode
- **THEN** the app shows a German inline error, sets aria-invalid and does not save the value

#### Scenario: Percentage threshold allows decimal values

- **WHEN** the user enters 7.5 in percentage mode
- **THEN** the value is saved without an error message

### Requirement: Unit changes only the display unit

On a change of the display unit, the app SHALL write exclusively `state.settings.unit`. Saved sessions and their tolerances MUST remain unchanged (immutable sessions, conversion only at creation). The club display SHALL appear converted into the new unit without changing the stored club values.

#### Scenario: Unit change writes only the unit

- **WHEN** the user changes the display unit from yards to meters
- **THEN** only `settings.unit` is changed; saved sessions, clubs and tolerances remain unchanged

### Requirement: Voice input status follows the switch

The app SHALL show the status next to the voice input switch correctly: if voice input is switched off, the status MUST read „Deaktiviert“, never „Bereit“. The model download progress SHALL only update the status line (`#voice-status`) in place and neither block nor rebuild the rest of the settings.

#### Scenario: Switching off shows Deaktiviert

- **WHEN** voice input is switched off
- **THEN** the status next to the switch shows Deaktiviert, never Bereit

#### Scenario: Download does not rebuild the page

- **WHEN** the language model loads in the background and reports progress
- **THEN** the rest of the settings page stays unchanged (same nodes), only the status line updates

### Requirement: Sync saves only explicitly

The app SHALL persist the sync settings (toggle, URL, secret, storage mode, deadline) only via the explicit „Speichern“ button. A failed connection test SHALL keep the typed URL and the focus and persist nothing; a successful connection test SHALL likewise persist nothing. The status lines `#sync-test-result` and `#sync-status` SHALL always be rendered and updated in place, without a full-render fallback.

#### Scenario: Failed test keeps URL and focus

- **WHEN** the user types a URL and the connection test fails
- **THEN** the typed URL and the focus are kept, and nothing is saved

#### Scenario: Successful test does not save

- **WHEN** the connection test is successful
- **THEN** nothing is persisted; only „Speichern“ writes the sync settings

### Requirement: Data export in the settings

The app SHALL host the CSV exports on the data subpage: „Alle exportieren“ (`#export-all-csv`) always, „Vom Server exportieren“ (`#export-server-csv`) only with configured sync. The associated aria-live notices (`#export-all-notice`, `#export-server-notice`) SHALL be retained. The export semantics remain determined by `session-export` and `server-export`.

#### Scenario: All export is on the data page

- **WHEN** the user opens the data subpage
- **THEN** „Alle exportieren“ is visible; „Vom Server exportieren“ only with configured sync

### Requirement: Deletion with confirmation and undo

The app SHALL perform the deletion of a club as a quiet row action: an in-app confirmation (no `window.confirm`) that names the club and offers delete/cancel. After deletion, an undo snackbar (about 5 s, in memory only) SHALL be able to restore the club. An empty state SHALL appear with an explanation and CTA when no clubs exist.

#### Scenario: Confirmation names the club

- **WHEN** the user taps delete for a club
- **THEN** an in-app confirmation appears that names the club name, with delete and cancel

#### Scenario: Undo restores the club

- **WHEN** the user taps undo within the undo window after deletion
- **THEN** the club is back in the list

### Requirement: Hit areas, truncation and accessible names

The app SHALL provide hit areas of at least 44×44 px with at least 12 px spacing. Long club names SHALL be truncated with an ellipsis so that no horizontal scroll arises at 390 px width (`document.scrollWidth === document.clientWidth`). The accessible name of every row button SHALL contain the club name. Distance figures SHALL use tabular digits (`tabular-nums`).

#### Scenario: No horizontal scroll with a long name

- **WHEN** a club has a very long name and the page is viewed at 390 px width
- **THEN** the name is truncated and `document.scrollWidth` equals `document.clientWidth`

#### Scenario: Row button names the club

- **WHEN** a screen reader reads the club rows
- **THEN** the accessible name of every row button contains the club name

### Requirement: No silent draft loss

The app SHALL keep user input (drafts) across renders and page changes. Saving a club SHALL not discard a threshold draft; a unit change SHALL not delete a new club draft; back SHALL not drop a change. Drafts SHALL only be cleared after a successful save, never on render or page change. `app/src/ui/configDraft.js` stays unchanged; the sync draft handling stays central.

#### Scenario: Saving a club does not discard a threshold draft

- **WHEN** the user types a threshold and then saves a club
- **THEN** the threshold draft is kept

#### Scenario: Unit change does not delete a club draft

- **WHEN** the user types a new club and changes the unit
- **THEN** the club draft is kept

#### Scenario: Back does not drop a change

- **WHEN** the user types a change and navigates back
- **THEN** the change is still present or saved when the page is opened again

### Requirement: Visible build stamp

The app SHALL show the build stamp of the actually running shell in the footer of the settings index (`#settings-footer`) as a quiet line (`#build-stamp`): „Build: <short Git HEAD> <UTC build time>“. The stamp SHALL be generated at build time (`vite.config.js`, define `__WEDGE_BUILD__`) and be visible without any action; without the define (development, Vitest) it shows `dev`. Additionally, the same stamp SHALL be written once to the console at startup, so that a device with an outdated precache shell can be recognized at a glance.

#### Scenario: Footer shows the running build

- **WHEN** the user opens the settings
- **THEN** a visible build line with short Git HEAD and UTC build time is present in the footer of the index

#### Scenario: Stamp follows the shipped build

- **WHEN** a new build is shipped and the app is reloaded
- **THEN** the footer names the HEAD of the new build instead of the old one

### Requirement: Drafts survive a reload, secret never persisted

In addition to the in-memory protection (`configDraft.js`), the app SHALL mirror settings drafts in `sessionStorage` (`settingsDraftStorage.js`, prefix `wedge.draft.`, one id-keyed entry per scope) so that a reload or iOS tab restore brings them back. The mirror SHALL cover the fields of units and tolerance, voice input, sync and data and merge across page changes. The sync secret (`#settings-sync-secret`) MUST never be persisted – neither value nor field ID nor focus. The mirror SHALL be cleared for the saved fields after a successful explicit save (sync) or autosave (unit/threshold/language), and completely when leaving the settings area; `pagehide` SHALL back up pending changes but never clear them.

#### Scenario: Draft survives a reload

- **WHEN** the user enters a server URL and a threshold and reloads the page
- **THEN** sync and units and tolerance show the typed values instead of the saved ones

#### Scenario: Secret is never saved

- **WHEN** the user types a sync secret
- **THEN** the sessionStorage entry contains neither the value nor the field ID nor the focus of the secret, and after a reload the field shows the saved value

#### Scenario: Saving clears the draft

- **WHEN** the user successfully saves the sync settings
- **THEN** the saved draft of these fields is removed and a reload shows the saved values

#### Scenario: Leaving clears the draft

- **WHEN** the user leaves the settings area with an unsaved change
- **THEN** the draft is discarded and opening it again shows the saved values

#### Scenario: Autosave leaves no stale draft

- **WHEN** a threshold was saved via autosave
- **THEN** no older threshold draft survives a reload
