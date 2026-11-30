# Club Configuration Specification

## MODIFIED Requirements

### Requirement: Create clubs

The app SHALL allow creating a club with a name and a distance range (minimum and maximum distance in the active display unit). The range MUST be validated: both values greater than 0 and minimum distance less than maximum distance. The name MUST not be empty. Creation SHALL happen via a `+ Hinzufügen` action on the club page; the form is not permanently open but appears only after `+ Hinzufügen` with the title „Schläger hinzufügen“ and the action „Hinzufügen“.

#### Scenario: Successful creation

- **WHEN** the user creates a club with the name "SW", minimum distance 60 and maximum distance 110
- **THEN** the club appears in the club list and is available for selection in the play flow

#### Scenario: Invalid range is rejected

- **WHEN** the user enters a range where the minimum distance is greater than or equal to the maximum distance
- **THEN** the app shows an error message and does not save the club

#### Scenario: Creation behind Hinzufügen

- **WHEN** the user opens the club page
- **THEN** the form is not permanently open; only `+ Hinzufügen` opens it with the action „Hinzufügen“

#### Scenario: Empty name is rejected

- **WHEN** the user creates a club without a name (or with only whitespace)
- **THEN** the app shows an error message and does not save the club

### Requirement: Edit and delete clubs

The app SHALL allow editing the name and range of a club as well as deleting a club. Already recorded sessions and shots of a deleted club MUST be retained.

Editing SHALL be a visible mode: tapping the row opens a panel titled „Schläger bearbeiten – <Name>“, a highlighted row, a scroll to the row, focus in the name field and the actions „Abbrechen“ and „Änderungen speichern“. Deleting SHALL be a quiet row action (no red pill button); the in-app confirmation names the club and offers delete/cancel. Afterwards an undo snackbar (about 5 s, in memory only) SHALL restore the club with its original ID so that history and session references remain intact.

**Editing preserves the saved unit.** When saving an edited club, the distance SHALL be stored in the unit in which it was entered; the stored values of an unchanged club MUST remain unchanged.

#### Scenario: Adjust the range afterwards

- **WHEN** the user changes the maximum distance of an existing club and saves
- **THEN** the next session start uses the new range

#### Scenario: Delete a club with history

- **WHEN** the user deletes a club for which shots have already been recorded
- **THEN** the club disappears from the selection, the recorded shots remain stored unchanged

#### Scenario: Save an unchanged club in meters display

- **WHEN** the display unit is meters and the user opens a club (100–135 yd) and saves without changes
- **THEN** minDistance/maxDistance/unit remain unchanged (100/135/yd) and the display stays at 91–123 m

#### Scenario: Create a new club in meters display

- **WHEN** the display unit is meters and the user enters a new club 60–110
- **THEN** it is saved with unit m and 60/110

#### Scenario: Convert a changed value back

- **WHEN** the user edits a club in the non-default unit and changes a value in the process
- **THEN** the new value is converted back into the stored unit, rounded like displayValue

#### Scenario: Edit mode is visible

- **WHEN** the user taps a club row
- **THEN** a panel appears titled „Schläger bearbeiten – <Name>“, with a highlighted row, focus in the name field and the actions „Abbrechen“ and „Änderungen speichern“

#### Scenario: Undo after deletion

- **WHEN** the user deletes a club and taps undo within the undo window
- **THEN** the club is back in the list with its original ID; recorded shots are retained

## ADDED Requirements

### Requirement: Club list sorted and legible

The app SHALL sort the club list ascending by minDistance (converted into the active display unit), on a tie by max distance and name. Distance figures SHALL use tabular digits (`tabular-nums`). Long names SHALL be truncated with an ellipsis so that no horizontal scroll arises.

#### Scenario: Ascending order

- **WHEN** the user creates clubs with different minimum distances
- **THEN** the list appears ascending by minimum distance, not in random UUID order

#### Scenario: Long names are truncated

- **WHEN** a club has a very long name
- **THEN** the name is truncated with an ellipsis and the page does not scroll horizontally

### Requirement: Empty bag state

The app SHALL show an empty state with an explanation and CTA when no clubs exist, instead of an empty list next to an open form.

#### Scenario: Empty club list

- **WHEN** the user opens the club page without any created clubs
- **THEN** an explanation appears (e.g. „Noch keine Schläger“) and a CTA for creating one

### Requirement: Hit areas and accessible names of the club rows

The app SHALL provide hit areas of at least 44×44 px with at least 12 px spacing for club rows. The accessible name of every row button (edit and delete) SHALL contain the club name.

#### Scenario: Hit areas big enough

- **WHEN** the club rows are rendered at 390 px width
- **THEN** the row buttons are at least 44×44 px in size and at least 12 px apart from each other

#### Scenario: Accessible names contain the club

- **WHEN** a screen reader reads the row buttons
- **THEN** every accessible name contains the club name (e.g. „SW bearbeiten“, „SW löschen“)
