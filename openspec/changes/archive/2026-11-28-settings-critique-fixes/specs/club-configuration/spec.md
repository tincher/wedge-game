# Club Configuration Specification

## MODIFIED Requirements

### Requirement: Edit and delete clubs

The app SHALL allow editing the name and range of a club as well as deleting a club. Already recorded sessions and shots of a deleted club MUST be retained.

Editing SHALL be a visible mode: tapping the row opens a panel titled „Schläger bearbeiten – <Name>“, a highlighted row, a scroll to the row, focus in the name field and the actions „Abbrechen“ and „Änderungen speichern“. The actions SHALL each be at least 44 px high and on one line (stacked, primary action at the bottom and full width) so that the label does not wrap at 390 px. Deleting SHALL be a quiet row action (no red pill button); the in-app confirmation names the club and offers delete/cancel. Delete confirmation and edit form SHALL be mutually exclusive (opening one action closes the other). The confirmation SHALL close with Escape without deleting and return focus to the delete button of the affected row. After deletion, an undo snackbar (about 5 s, in memory only) SHALL restore the club with its original ID so that history and session references remain intact; after saving a club, the focus SHALL be on the saved row.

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

#### Scenario: Edit actions stay on one line

- **WHEN** the editing is open at 390 px
- **THEN** „Abbrechen“ and „Änderungen speichern“ are each at least 44 px high, without a wrapping label

#### Scenario: Deleting and editing exclude each other

- **WHEN** an edit is open and the user taps delete for another club
- **THEN** the edit form closes, and only the confirmation for the tapped club is visible

#### Scenario: Escape cancels the deletion

- **WHEN** the delete confirmation is open and the user presses Escape
- **THEN** the confirmation is closed, nothing was deleted, and the focus is on the delete button of the row

#### Scenario: Saved club receives the focus

- **WHEN** the user creates or edits a club and saves
- **THEN** the focus is on the row button of the saved club

#### Scenario: Undo after deletion

- **WHEN** the user deletes a club and taps undo within the undo window
- **THEN** the club is back in the list with its original ID; recorded shots are retained
