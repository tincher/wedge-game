# Club Configuration Specification

## MODIFIED Requirements

### Requirement: Edit and delete clubs

The app SHALL allow editing a club's name and range as well as deleting a club. Already recorded sessions and shots of a deleted club MUST be preserved.

**Editing preserves the stored unit.** When saving an edited club, the distance SHALL be stored in the unit in which it was entered; the stored values of an unchanged club MUST remain unchanged.

#### Scenario: Adjust the range afterwards

- **WHEN** the user changes the maximum distance of an existing club and saves
- **THEN** the next session start uses the new range

#### Scenario: Delete a club with history

- **WHEN** the user deletes a club for which shots have already been recorded
- **THEN** the club disappears from the selection, the recorded shots remain stored unchanged

#### Scenario: Save an unchanged club in the metres display

- **WHEN** the display unit is metres and the user opens a club (100–135 yd) and saves it without a change
- **THEN** minDistance/maxDistance/unit remain unchanged (100/135/yd) and the display stays at 91–123 m

#### Scenario: Create a new club in the metres display

- **WHEN** the display unit is metres and the user enters a new club 60–110
- **THEN** it is stored with unit m and 60/110

#### Scenario: Convert a changed value back

- **WHEN** the user edits a club in the non-standard unit and changes a value in the process
- **THEN** the new value is converted back into the stored unit, rounded like displayValue
