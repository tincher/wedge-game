# Spec Delta

## Purpose

Enables the user to manage their clubs including individual distance ranges and the central game settings (display unit, miss threshold) permanently and locally on the device.

## ADDED Requirements

### Requirement: Create club

The app SHALL enable creating a club with name and distance range (minimum and maximum distance in the active display unit). The range MUST be validated: both values greater than 0 and minimum distance less than maximum distance.

#### Scenario: Successful creation

- **WHEN** the user creates a club with name "SW", minimum distance 60 and maximum distance 110
- **THEN** the club appears in the club list and is available for selection in the game flow

#### Scenario: Invalid range is rejected

- **WHEN** the user enters a range where the minimum distance is greater than or equal to the maximum distance
- **THEN** the app shows an error message and does not save the club

### Requirement: Edit and delete club

The app SHALL enable editing the name and range of a club as well as deleting a club. Already recorded sessions and shots of a deleted club MUST be preserved.

#### Scenario: Adjust range afterwards

- **WHEN** the user changes the maximum distance of an existing club and saves
- **THEN** the next session start uses the new range

#### Scenario: Delete club with history

- **WHEN** the user deletes a club for which shots have already been recorded
- **THEN** the club disappears from the selection, the recorded shots remain stored unchanged

### Requirement: Switch display unit

The app SHALL provide a switchable display unit (yards or meters, default yards). Stored values MUST remain unchanged in their input unit; the conversion (1 yard = 0,9144 m) happens only for display, rounded to whole numbers.

#### Scenario: Switch from yards to meters

- **WHEN** the display unit is switched from yards to meters
- **THEN** the app shows all distance values converted to meters without changing the stored values

### Requirement: Configure miss threshold

The app SHALL make a fixed (not relative) miss threshold in the active display unit configurable (default 5 m). The threshold serves the statistics evaluation and later the miss definition in training.

#### Scenario: Change threshold

- **WHEN** the user sets the miss threshold to a new value
- **THEN** the session statistics use the new threshold from then on

### Requirement: Local persistence of the configuration

Clubs and settings MUST be stored locally and permanently on the device, without a network connection.

#### Scenario: Configuration survives app restart

- **WHEN** the app is fully closed after creating clubs and changing settings and reopened offline
- **THEN** all clubs and settings are available unchanged
