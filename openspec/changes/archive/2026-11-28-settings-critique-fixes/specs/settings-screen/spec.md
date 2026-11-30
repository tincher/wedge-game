# Settings Screen Specification

## MODIFIED Requirements

### Requirement: Settings index with group rows

The app SHALL open the settings as an index of group rows: clubs, units and tolerance, voice input, data and sync. Each row SHALL carry a value summary and a chevron and lead to its subpage. The index SHALL not contain a save button and SHALL provide a footer placeholder (`#settings-footer`) at the end. The club summary names the count and the total range in the display unit; units and tolerance names display unit and threshold value separately (e.g. „Yards · Toleranz 5 m“); voice input and sync name on/off. The summary MUST show the saved state, never the draft. If a sync draft differs from the saved state, the sync row SHALL additionally show „Ungespeicherte Änderung“.

#### Scenario: Index shows groups with summary

- **WHEN** the user opens the settings
- **THEN** they see a list of group rows with value summary and chevron, without a save button

#### Scenario: Club summary updates

- **WHEN** the user creates or deletes a club and returns to the index
- **THEN** the club row shows the new count and range

#### Scenario: Sync row shows the saved state plus draft hint

- **WHEN** the user flips the sync switch without saving and returns to the index
- **THEN** the sync summary still names the saved state („Aus“) and the row additionally shows „Ungespeicherte Änderung“

#### Scenario: After saving the hint disappears

- **WHEN** the user successfully saves the sync draft and returns to the index
- **THEN** the sync summary names „An“ and „Ungespeicherte Änderung“ is no longer visible

### Requirement: Navigation and back target

The app SHALL open each group as its own subpage with a back button to the index. The back button SHALL be a compact, single-line 44×44-px chevron (`←`) with the accessible name „Zurück“; it MUST not wrap at 390 px width. The title (`h1`) SHALL stay horizontally exactly centered and on one line on all settings screens; the header SHALL have the same height on all five screens (57 px, ±1 px). The back button of the index SHALL lead to the point of origin of the settings: if the settings were opened from the statistics, the user lands back in the statistics; if they were opened from the setup, in the setup. The back button of a subpage SHALL always lead to the index, never directly to the setup.

#### Scenario: Opened from the statistics, returns to the statistics

- **WHEN** the user opens the settings from the statistics and taps back in the index
- **THEN** they land back in the statistics, not in the setup

#### Scenario: Subpage returns to the index

- **WHEN** the user opens a subpage (e.g. units and tolerance) and taps back
- **THEN** they land in the settings index

#### Scenario: Header stays on one line and centered at 390 px

- **WHEN** the user opens the screens settings, units and tolerance, voice input, data, sync and clubs at 390×844
- **THEN** the header is 57 px (±1 px) high each time, the back chevron on one line and the title center within 1 px of the viewport center

### Requirement: Sync saves only explicitly

The app SHALL persist the sync settings (toggle, URL, secret, storage mode, deadline) only via the explicit „Speichern“ button; flipping the switch alone MUST not save anything. The „Speichern“ button SHALL sit in a sticky bar at the bottom edge of the viewport, be at least 44 px high and be visible without scrolling. If the form state differs from the saved values, a `role="status"` line with `aria-live="polite"` SHALL show „Ungespeicherte Änderungen“; after a successful save the same line SHALL show „Gespeichert“ and receive focus. A failed connection test SHALL keep the typed URL and the focus and persist nothing; a successful connection test SHALL likewise persist nothing. The status lines `#sync-test-result` and `#sync-status` SHALL always be rendered and updated in place, without a full-render fallback; `#sync-test-result` SHALL carry `role="status"` with `aria-live="polite"` so that a failure is announced.

#### Scenario: Failed test keeps URL and focus

- **WHEN** the user types a URL and the connection test fails
- **THEN** the typed URL and the focus are kept, and nothing is saved

#### Scenario: Successful test does not save

- **WHEN** the connection test is successful
- **THEN** nothing is persisted; only „Speichern“ writes the sync settings

#### Scenario: Flipping without saving marks the draft

- **WHEN** the user flips „Sync aktivieren“
- **THEN** the live line shows „Ungespeicherte Änderungen“, the save button is visible without scrolling, and IndexedDB still contains the old value

#### Scenario: Saving confirms in a live region

- **WHEN** the user saves the sync draft
- **THEN** the live line shows „Gespeichert“, the focus is on this line, and IndexedDB contains the new value

### Requirement: Deletion with confirmation and undo

The app SHALL perform the deletion of a club as a quiet row action: an in-app confirmation (no `window.confirm`) that names the club and offers delete/cancel. Delete confirmation and edit form SHALL be mutually exclusive: opening the confirmation closes an open edit (and removes its row highlight), opening edit/create closes the confirmation. The confirmation SHALL close with Escape (equivalent to cancel) and return focus to the delete button of the affected row. After deletion, an undo snackbar (about 5 s, in memory only) SHALL be able to restore the club. An empty state SHALL appear with an explanation and CTA when no clubs exist.

#### Scenario: Confirmation names the club

- **WHEN** the user taps delete for a club
- **THEN** an in-app confirmation appears that names the club name, with delete and cancel

#### Scenario: Escape closes the confirmation

- **WHEN** the delete confirmation is open and the user presses Escape
- **THEN** the confirmation is closed, nothing was deleted, and the focus is on the delete button of the row

#### Scenario: Confirmation and editing do not coexist

- **WHEN** an edit is open and the user taps delete for another club
- **THEN** the edit form closes, and only the confirmation for the tapped club is visible

#### Scenario: Undo restores the club

- **WHEN** the user taps undo within the undo window after deletion
- **THEN** the club is back in the list

### Requirement: Hit areas, truncation and accessible names

The app SHALL provide hit areas of at least 44×44 px with at least 12 px spacing. The toggle rows for voice input and sync SHALL be at least 44 px high and switchable as a whole row; the switch MUST carry `role="switch"` and an `aria-checked` matching its state (the visual checkbox look remains). The actions of the club form SHALL each be at least 44 px high and get by without a wrapping label (stacked, primary action at the bottom and full width). Long club names SHALL be truncated with an ellipsis so that no horizontal scroll arises at 390 px width (`document.scrollWidth === document.clientWidth`). The accessible name of every row button SHALL contain the club name. Distance figures SHALL use tabular digits (`tabular-nums`).

#### Scenario: No horizontal scroll with a long name

- **WHEN** a club has a very long name and the page is viewed at 390 px width
- **THEN** the name is truncated and `document.scrollWidth` equals `document.clientWidth`

#### Scenario: Row button names the club

- **WHEN** a screen reader reads the club rows
- **THEN** the accessible name of every row button contains the club name

#### Scenario: Switches are 44 px high and announce themselves as switch

- **WHEN** the screens voice input and sync are rendered at 390 px
- **THEN** each toggle row is at least 44 px high, and the switch is reachable with `role="switch"` and an `aria-checked` matching the state

#### Scenario: Edit actions stay on one line

- **WHEN** the editing of a club is open at 390 px
- **THEN** „Abbrechen“ and „Änderungen speichern“ are each at least 44 px high, without a wrapping label

### Requirement: Visible build stamp

The app SHALL show the build stamp of the actually running shell in the footer of the settings index (`#settings-footer`) as a quiet line (`#build-stamp`): „Build: <short Git HEAD> <UTC build time>“. The stamp SHALL be generated at build time (`vite.config.js`, define `__WEDGE_BUILD__`) and be visible without any action; without the define (development, Vitest) it shows `dev`. The stamp SHALL be at least 12 px in size and still quiet (muted color). Additionally, the same stamp SHALL be written once to the console at startup, so that a device with an outdated precache shell can be recognized at a glance.

#### Scenario: Footer shows the running build

- **WHEN** the user opens the settings
- **THEN** a visible build line with short Git HEAD and UTC build time is present in the footer of the index

#### Scenario: Stamp follows the shipped build

- **WHEN** a new build is shipped and the app is reloaded
- **THEN** the footer names the HEAD of the new build instead of the old one

## ADDED Requirements

### Requirement: Focus after navigation and saving

The app SHALL set the focus to the heading (`h1`, `tabindex="-1"`) of the new screen after a navigation inside the settings. After saving a club, the focus SHALL be on the saved row; after saving the sync settings on the „Gespeichert“ line; after deletion on the undo action and after undoing on the restored row. Background renders (auto-sync, model download) MUST not move the focus.

#### Scenario: Subpage focuses its heading

- **WHEN** the user opens the group units and tolerance from the index
- **THEN** `document.activeElement` is the heading „Einheit und Schwelle“

#### Scenario: Back focuses the index heading

- **WHEN** the user returns from a subpage to the index
- **THEN** `document.activeElement` is the heading „Einstellungen“

#### Scenario: Saving a club focuses the row

- **WHEN** the user creates or edits a club and saves
- **THEN** the focus is on the row button of the saved club

### Requirement: Threshold unit in label and hint

The app SHALL continue to store the absolute failure threshold in `thresholdUnit` (semantics unchanged, `session-tolerance`). The label SHALL name the unit spelled out (e.g. „Fehlschlag-Schwelle (Meter)“, in percent mode „(%)“). The hint SHALL explain the stored unit and name the rounded equivalent in the active display unit when the latter differs. The index summary SHALL state display unit and tolerance separately (e.g. „Yards · Toleranz 5 m“).

#### Scenario: Label and hint explain the stored unit

- **WHEN** the display unit is yards and units and tolerance is opened
- **THEN** the label reads „Fehlschlag-Schwelle (Meter)“, and the hint names meters as the stored unit as well as the equivalent in yards

#### Scenario: Percent mode stays with percent

- **WHEN** the user selects the percentage mode
- **THEN** the label reads „Fehlschlag-Schwelle (%)“, and the hint names the share of the target distance without a distance unit

#### Scenario: Index separates display unit and tolerance

- **WHEN** the user opens the index with display unit yards and absolute threshold 5 m
- **THEN** the summary reads „Yards · Toleranz 5 m“
