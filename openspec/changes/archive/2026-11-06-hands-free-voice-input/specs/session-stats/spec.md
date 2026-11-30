# Spec Delta

## MODIFIED Requirements

### Requirement: Statistics after session end

After ending a session, the app SHALL automatically show the summary of this session. The overview SHALL enable the user to subsequently correct or delete every single shot.

#### Scenario: Summary appears

- **WHEN** the user ends a running session
- **THEN** the statistics view of the session is shown without a further user step

#### Scenario: Correct shot in the overview

- **WHEN** the user edits a shot in the session overview and changes the actual distance from 73 to 75
- **THEN** the shot is stored with the new value and the statistics are updated

#### Scenario: Delete shot in the overview

- **WHEN** the user deletes a shot in the session overview
- **THEN** the shot is removed from the session and the statistics are updated

## ADDED Requirements

### Requirement: Consistent statistics after editing

The app SHALL update all displayed metrics immediately when a shot is changed or deleted in the overview.

#### Scenario: Statistics update after correction

- **WHEN** the user corrects a shot, which increases the number of hits within the threshold
- **THEN** the overview shows the new percentage values and Ø deviations without reloading
