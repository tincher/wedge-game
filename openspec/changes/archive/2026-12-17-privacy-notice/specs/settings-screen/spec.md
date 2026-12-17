## MODIFIED Requirements

### Requirement: Settings index with group rows

The app SHALL open the settings as an index of group rows: clubs, unit and threshold, voice input, data and sync. Every row SHALL carry a value summary and a chevron and lead to its subpage. The index SHALL contain no save button and provide a footer (`#settings-footer`) at the end containing the build stamp and a localized privacy link (`#open-privacy`) that opens the privacy notice (`#/datenschutz`). The clubs summary names count and total range in the display unit; unit and threshold names display unit and threshold value separately (e.g. „Yards · Toleranz 5 m“); voice input and sync name on/off. The summary MUST show the stored state, never the draft. If a sync draft deviates from the stored state, the sync row SHALL additionally show „Ungespeicherte Änderung“.

#### Scenario: Index shows groups with summary

- **WHEN** the user opens the settings
- **THEN** he sees a list of group rows with value summary and chevron, without a save button

#### Scenario: Clubs summary updates

- **WHEN** the user creates or deletes a club and returns to the index
- **THEN** the clubs row shows the new count and range

#### Scenario: Sync row shows the stored state plus draft hint

- **WHEN** the user toggles the sync switch without saving and returns to the index
- **THEN** the sync summary still names the stored state („Aus“) and the row additionally shows „Ungespeicherte Änderung“

#### Scenario: The hint disappears after saving

- **WHEN** the user successfully saves the sync draft and returns to the index
- **THEN** the sync summary names „An“ and „Ungespeicherte Änderung“ is no longer visible

#### Scenario: Footer links the privacy notice

- **WHEN** the user opens the settings
- **THEN** the footer shows the build stamp and a „Datenschutz“ link (`#open-privacy`) that opens the privacy notice at `#/datenschutz`
