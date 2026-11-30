# Session Stats Specification

## MODIFIED Requirements

### Requirement: Consistent statistics after editing

The app SHALL update all displayed metrics immediately when a shot is changed, deleted or restored in the overview. After deletion, the summary SHALL show the new state without a reload and a `role="status"` message with `aria-live="polite"` SHALL name the deleted shot („„Schlag 4“ gelöscht.“) and offer „Rückgängig“; after „Rückgängig“, the previous state including all key figures MUST be restored.

#### Scenario: Statistics update after a correction

- **WHEN** the user corrects a shot, which increases the number of hits within the threshold
- **THEN** the overview shows the new percentages and avg deviations without a reload

#### Scenario: Deletion updates and reports the shot

- **WHEN** the user deletes a shot
- **THEN** the shot count drops by one immediately, the key figures are recalculated, and a live region reports „„Schlag 4“ gelöscht.“ with the action „Rückgängig“

#### Scenario: Undo restores the key figures

- **WHEN** the user taps „Rückgängig“ after deletion
- **THEN** the session again contains the same shot, and all key figures correspond exactly to the state before deletion

## ADDED Requirements

### Requirement: Honest units in the summary

The summary SHALL show every distance in the active display unit (`settings.unit`). In the shot list, target and actual distance MUST be converted from the stored unit of the shot (`shot.unit`) into the display unit (via `displayValue(shot.x, shot.unit, unit)`); a stored magnitude MUST NOT be labeled with a foreign unit. The absolute tolerance SHALL name its stored value with at most one decimal place and the stored unit and, when the latter differs from the display unit, additionally the converted equivalent: „Toleranz: ±5 m · 5,5 yd“. If stored and active unit are the same, only one value SHALL appear („Toleranz: ±5 yd“). In percent mode, the line SHALL read „Toleranz: 10 % der Ziel-Distanz“ and carry no distance unit. Numbers SHALL be formatted with a German decimal comma and at most one decimal place, without a trailing „,0“. The active display unit SHALL be named exactly once, immediately below the header, as the meta line „Entfernungen in Yards“ or „Entfernungen in Metern“. If the session lacks a stored threshold (legacy data), the tolerance line SHALL read „Toleranz: nicht gespeichert“ and name no number.

#### Scenario: Session stored in meters, displayed in yards

- **WHEN** a session with target 60 m, actual 70 m and absolute threshold 5 m is opened with display unit yards
- **THEN** the row shows „66 yd“ and „77 yd“, the tolerance line „Toleranz: ±5 m · 5,5 yd“ and the meta line „Entfernungen in Yards“; the values „60 yd“ and „70 yd“ appear nowhere

#### Scenario: Session stored in yards, displayed in meters

- **WHEN** a session with target 100 yd, actual 95 yd and absolute threshold 5 yd is opened with display unit meters
- **THEN** the row shows „91 m“ and „87 m“ and the tolerance line „Toleranz: ±5 yd · 4,6 m“

#### Scenario: Same unit without duplication

- **WHEN** a session stored in yards with absolute threshold 5 yd is opened with display unit yards
- **THEN** the tolerance line reads „Toleranz: ±5 yd“ and contains no second equivalent

#### Scenario: Percentage threshold names no distance

- **WHEN** a session with percentage threshold 10 % is opened
- **THEN** the tolerance line reads „Toleranz: 10 % der Ziel-Distanz“

#### Scenario: Legacy data without threshold invents no tolerance

- **WHEN** a session without a stored threshold is opened
- **THEN** the tolerance line reads „Toleranz: nicht gespeichert“ and names no number

#### Scenario: Unit stays with the number

- **WHEN** the shot list is rendered at 320 px
- **THEN** every target/actual cell contains number and unit on one line, without a wrap between number and unit

### Requirement: Shot verdict per row

The shot list SHALL show a result per shot and therefore NOT render the column `#` any more; the columns SHALL be called `Ziel`, `Ist`, `Ergebnis` and `Aktion`. The result SHALL consist of a mark (`✓` for inside, `×` for outside), the magnitude of the deviation and the direction („zu weit“ when actual > target, „zu kurz“ when actual < target), e.g. „✓ 2 yd zu kurz“ or „× 8 yd zu weit“; the direction carries the sign, the number stays without "+"/"−". The inside/outside decision MUST be made exactly and unrounded according to the session's own threshold (`isWithinTolerance`); the rounded display MUST NOT decide the verdict. The deviation SHALL be formed as an integer of the display unit from the difference of the displayed target and actual values; if the exact deviation is below 1 display unit, it SHALL appear with one decimal place so that a miss does not appear as "0". At deviation 0, „✓ 0 yd“ SHALL appear without a direction. If the session lacks a stored threshold (legacy data), the result cell SHALL show „–“ with the screen-reader text „Keine Schwelle gespeichert“, instead of inventing a verdict. The mark MUST also carry the verdict as text („Innerhalb der Schwelle“ or „Außerhalb der Schwelle“ for screen readers); color MUST NOT be the only carrier: hits in Sight Green font, misses in Flag Shadow, without an additional surface.

#### Scenario: Hit with direction

- **WHEN** a shot target 75 yd, actual 73 yd is rendered with absolute threshold 5 yd
- **THEN** the result cell shows „✓ 2 yd zu kurz“ in Sight Green font and the accessible text names „Innerhalb der Schwelle“

#### Scenario: Miss with direction

- **WHEN** a shot target 75 yd, actual 83 yd is rendered with absolute threshold 5 yd
- **THEN** the result cell shows „× 8 yd zu weit“ in Flag Shadow font and the accessible text names „Außerhalb der Schwelle“

#### Scenario: Verdict follows the exact value, not the rounding

- **WHEN** the absolute threshold is 5 m (5,47 yd) and a shot has an exact deviation of 5,4 yd or 5,6 yd respectively
- **THEN** the first shot counts as inside and the second as outside, although the rounded threshold reads „5 yd“

#### Scenario: A close miss does not appear as zero

- **WHEN** a shot with display unit yards has an exact deviation of 0,4 yd and lies outside the threshold
- **THEN** the result cell shows „× 0,4 yd zu kurz“ instead of „0 yd“

#### Scenario: Dead-on shot

- **WHEN** the target and actual distance of a shot are identical
- **THEN** the result cell shows „✓ 0 yd“ without a direction

#### Scenario: Legacy data without threshold carries no verdict

- **WHEN** a session without a stored threshold is opened
- **THEN** the result cell shows „–“ and the accessible text names „Keine Schwelle gespeichert“

### Requirement: Shot list follows the design system and stays legible

The shot list SHALL use the same metric as the statistics table: 0,9375 rem font, cell padding 10 px × 8 px, one hairline per row, muted header rows in 500 (Flag Shadow) and `tabular-nums` for numbers. Every action SHALL be at least 44 × 44 px in size and at least 12 px away from the next action. Number and unit MUST stand in a non-wrapping element. At 320 px width and at 200 % text size, the page MUST stay without horizontal overflow (`document.scrollWidth === document.clientWidth`) and the table font MUST grow with the root font size instead of being shrunk by browser zoom. If the four columns do not suffice (320 px at normal font or 200 % text at 390 px), the row SHALL become two lines: „Ziel → Ist“ in the first line, „Ergebnis“ and „Aktion“ in the second.

#### Scenario: Metric of the statistics table

- **WHEN** the shot list is rendered at 390 px
- **THEN** font size, cell padding, row line and header color correspond to those of the by-club table

#### Scenario: No overflow at 320 px

- **WHEN** the summary is opened at 320 × 568
- **THEN** `document.documentElement.scrollWidth` equals `clientWidth`, and no cell wraps between number and unit

#### Scenario: No shrinking at 200 % text

- **WHEN** the root font size is set to 32 px and the summary is opened at 390 px
- **THEN** no horizontal overflow is present, and the computed font size of the table cells is at least 24 px

#### Scenario: Two-line row in the narrow layout

- **WHEN** the summary is rendered at 320 px
- **THEN** target and actual stand in the first line and result and action in the second line of every shot row

### Requirement: Edit state with a validated field

The shot list SHALL open editing as its own state: an editor sub-row below the data row with an input field in the `input-field` token (Night Turf surface, 1 px border, 10 px radius, 1 rem font, at least 44 px high), a visible unit suffix of the display unit (`yd` or `m`) and the actions „Speichern“ (primary), „Abbrechen“ and „Löschen“, each at least 44 px high and at least 12 px apart. The height of the data row and of the remaining rows MUST not change when the editor opens. „Speichern“ SHALL NOT write a value that is empty, 0, negative or non-numeric: the editor stays open, shows „Bitte eine Distanz größer als 0 eingeben.“ as `role="alert"`, sets `aria-invalid="true"` at the field and keeps the focus in the field. A valid value SHALL be converted from the display unit into the stored unit of the shot and stored unrounded (e.g. 77 yd in a session stored in meters → 70,41 m ± 0,05), update the key figures and set the focus to the action of the row. „Abbrechen“ SHALL return to the display state without a write and set the focus to the row action.

#### Scenario: Editor uses the field token and stays in the row

- **WHEN** the user taps „Bearbeiten“ for a shot at 390 px
- **THEN** the field is at least 44 px high, has a Night Turf surface (not white), at least 1 rem font, shows the unit suffix „yd“, and the height of the data row as well as the neighboring rows stays unchanged

#### Scenario: Empty value is visibly rejected

- **WHEN** the user empties the field and taps „Speichern“
- **THEN** „Bitte eine Distanz größer als 0 eingeben.“ appears as an alert, the field carries `aria-invalid="true"`, the focus stays in the field and nothing is stored

#### Scenario: Zero is visibly rejected

- **WHEN** the user enters „0“ and taps „Speichern“
- **THEN** the editor stays open, shows the same error message and writes nothing

#### Scenario: Valid value is converted into the stored unit

- **WHEN** a session stored in meters is displayed in yards and the user enters 77 in the editor and saves
- **THEN** the stored shot contains `actualDistance` ≈ 70,41 m (tolerance ±0,05) and the key figures are updated

#### Scenario: Cancel does not write

- **WHEN** the user enters a different value in the editor and taps „Abbrechen“
- **THEN** the row shows the stored value again, the record is unchanged and the focus lies on the row action

### Requirement: Deletion only in the edit state, with undo

The idle row of a shot MUST NOT contain a delete action and SHALL carry exactly one action: a quiet, at least 44 × 44 px action „Bearbeiten“ with the accessible name „Schlag <n> bearbeiten“ (n = position in the session). Deletion SHALL be offered exclusively in the edit state and SHALL get by without a modal. After deletion, the existing undo snackbar (`.undo-snackbar`, `role="status"`, `aria-live="polite"`) SHALL show „„Schlag <n>“ gelöscht.“ and the at least 44 px high action „Rückgängig“ for about 5 seconds. „Rückgängig“ SHALL restore the exact record (same ID, same values, same `syncStatus`) and change no other records; after deletion the focus SHALL lie on „Rückgängig“ and after restoring on the action of the restored row. After the window expires or when leaving the view, the undo option MUST disappear. `window.confirm` MUST NOT be used.

#### Scenario: Idle row offers only editing

- **WHEN** the summary is rendered with 12 shots
- **THEN** every shot row contains exactly one action („Bearbeiten“, ≥44 × 44 px) and no visible delete action

#### Scenario: Deletion from the editor

- **WHEN** the user edits a row and taps „Löschen“ in the editor
- **THEN** the row disappears, the key figures are recalculated, and the snackbar reports „„Schlag 4“ gelöscht.“ with „Rückgängig“, without a dialog

#### Scenario: Undo restores the record exactly

- **WHEN** the user taps „Rückgängig“ after deletion
- **THEN** the shot is back in the session with the same ID, the same values and the same `syncStatus`, the key figures correspond to the state before, and the focus lies on its row action

#### Scenario: Restoring creates no second sync

- **WHEN** an already synced shot is deleted and undone
- **THEN** the restored shot still carries `syncStatus: 'synced'` and is not uploaded again as `pending`

#### Scenario: Undo window ends

- **WHEN** the user leaves the view or the window of about 5 seconds expires
- **THEN** no undo action is offered any more and the shot stays deleted
