## MODIFIED Requirements

### Requirement: Session setup

When opening the app, the user SHALL see a pre-shot card that summarizes the starting session at a glance: club, active range in the display unit as a display number, mode carry or total and the tolerance. The card SHALL carry exactly one primary action at the lower end of the column that starts the session; it MUST be reachable without scrolling as long as the card is fully visible, and SHALL respect `env(safe-area-inset-bottom)`.

The card SHALL be preselected with the values of the last completed session (club, range, mode, tolerance) and SHALL visibly indicate this origin (e.g. „Wie letzte Session“). If no completed session exists, the last used club SHALL be preselected, failing that the first configured club, each with its stored range and the mode carry. A tap on the primary action SHALL start the displayed session without a further confirmation step.

Club, range, mode and tolerance SHALL be reachable via named change paths („Schläger ändern“, „Range anpassen“, segment selection, „Toleranz ändern“). The range fields SHALL only be visible after opening „Range anpassen“ and SHALL be preselected with the range of the selected club; a changed range SHALL be marked as „angepasst“, be revertible to the stored club range with „zurücksetzen“ and be explicitly marked as valid only for this session. The tolerance SHALL appear as a read-only line with value and unit; its fields (mode and value) are only revealed via „ändern“.

The tolerance is prefilled from the settings; an absolute value is converted exactly into the display unit for the session and shown with at most one decimal place, so that the displayed number corresponds to the stored session value. A change of the tolerance mode SHALL explicitly convert the value or empty the field; it MUST not silently give the digit a new meaning. The session SHALL permanently store tolerance mode, value and unit with itself; after the start they are immutable. A later adjustment of the tolerance in the session summary is not provided for.

On start, the primary action SHALL switch into a visible start state (disabled, `aria-busy`, label „Startet …“) until the session is created and the first target distance is announced. A second tap in the meantime MUST not create a second session.

#### Scenario: Start a session with default values

- **WHEN** the user opens the setup and taps the primary action without changes
- **THEN** the session starts with the preselected range, the mode carry and the tolerance configured in the settings

#### Scenario: One-tap start with the values of the last session

- **WHEN** a completed session with club „Eisen 7“, range 130–145 yd, mode carry and tolerance 5 yd exists and the user opens the setup
- **THEN** the card shows „Eisen 7“, „130–145 yd“, „Carry“, „Toleranz ±5 yd“ and „Wie letzte Session“, and a tap on „Session starten“ starts exactly this session

#### Scenario: First start without history

- **WHEN** no club is configured
- **THEN** the card shows no disabled session action but the primary action „Ersten Schläger anlegen“, which opens `#/einstellungen/schlaeger`, as well as a sentence naming the reason

#### Scenario: Preselection without a completed session

- **WHEN** clubs are configured but no completed session exists
- **THEN** the first configured club is preselected with its stored range and the mode carry, and the card indicates no origin „Wie letzte Session“

#### Scenario: Adjust the range for this session only

- **WHEN** the user opens „Range anpassen“, changes min/max and starts the session
- **THEN** the session uses the adjusted range, the card shows „angepasst · zurücksetzen“, and the stored club configuration remains unchanged

#### Scenario: Reset an adjusted range

- **WHEN** the user reverts an adjusted range with „zurücksetzen“
- **THEN** min/max and the card show the stored range of the club again, and „angepasst“ disappears

#### Scenario: Adjust the threshold for this session only

- **WHEN** the user opens „Toleranz ändern“, changes mode or value and starts the session
- **THEN** the session uses the adjusted tolerance without changing the stored settings

#### Scenario: Displayed tolerance default corresponds to the stored value

- **WHEN** the settings store 5 m and the display unit is yards
- **THEN** the tolerance line shows the exactly converted value with at most one decimal place (5,5 yd), and the started session stores exactly this value – not the rounded display 5 yd

#### Scenario: Mode change does not reinterpret the value

- **WHEN** the tolerance is absolutely 5 yd and the user changes the mode to percentage
- **THEN** the value is explicitly converted or the field is emptied, and the digit 5 does not appear unchanged as „5 %“

#### Scenario: Threshold becomes part of the session

- **WHEN** a session with an adjusted tolerance is started and opened again later
- **THEN** the tolerance chosen at start (mode, value, unit) is stored unchanged with the session

#### Scenario: Absolute threshold follows the session unit

- **WHEN** the default is 5 m and a session is started in the unit yards
- **THEN** the absolute tolerance is stored in yards for this session (exact conversion, no rounding of the stored value)

#### Scenario: Start is protected against a double tap

- **WHEN** the user taps „Session starten“ while the target announcement is still running
- **THEN** the action is disabled and marked with `aria-busy`, and exactly one session is created

## ADDED Requirements

### Requirement: Valid input before the start

The card SHALL validate min/max and tolerance before the start and show errors inline at the affected line: German text, `aria-invalid` at the field, focus in the field, and the primary action stays blocked until the error is fixed. `window.alert` MUST NOT be used for validation. The range MUST be an integer and `min < max`; both values MUST be greater than 0. If voice input is active, the range MUST lie within 1–250 (the grammar of speech recognition only knows these numbers); if it is off, 1–999 applies. The absolute tolerance MUST be an integer greater than 0, the percentage one a decimal number greater than 0. A decimal comma SHALL be accepted as a decimal separator or rejected with an error; it MUST NOT be silently removed ("12,5" must not become 125). An unreachable reason for a blocked action SHALL be linked to the action via `aria-describedby`.

#### Scenario: Invalid range shows an inline error

- **WHEN** the user enters min 200 and max 150 and taps „Session starten“
- **THEN** an error text appears below the range line, both fields are marked as invalid, the focus is in the affected field, and no session starts

#### Scenario: Range above 250 with active voice

- **WHEN** voice input is active and the user enters max 300
- **THEN** the card shows an error naming the upper limit 250, and the start stays blocked

#### Scenario: Decimal comma is not silently removed

- **WHEN** the user enters "12,5" in the percentage tolerance field
- **THEN** the value is taken over as 12,5 or rejected with an inline error, never stored as 125

### Requirement: Setup state is accessible to assistive technology

The card SHALL link its units programmatically to the associated fields (range unit to min/max, tolerance unit to the tolerance value) so that screen readers read "min, 120 yards" instead of "min". The read-only tolerance line SHALL be available as text with an accessible name, and „ändern“ SHALL be a named button that reveals the fields and sets the focus into the first field. The segment selection for carry/total SHALL appear as a radio group with an accessible group name and exactly one selected state, and each option SHALL have a hit area of at least 44 px height.

#### Scenario: Units are read along

- **WHEN** a screen reader reads the setup with display unit yards
- **THEN** it names the range fields with the unit yards and the tolerance value with its unit

#### Scenario: Segment selection is operable

- **WHEN** the user operates the carry/total selection by keyboard or screen reader
- **THEN** exactly one option is selected, the group carries the name „Modus“, and each option is at least 44 px high
