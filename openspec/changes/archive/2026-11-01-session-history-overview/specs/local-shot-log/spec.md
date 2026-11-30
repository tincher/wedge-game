# Spec Delta

## MODIFIED Requirements

### Requirement: Completeness of the shot data

The app SHALL store every shot completely with: shot ID, session ID, club ID, club name, target distance, actual distance, unit of the distances, mode (Carry/Total), timestamp and sync status.

#### Scenario: Stored shot is complete

- **WHEN** a confirmed shot is stored
- **THEN** the record contains all the named fields with correct values, including the club name (e.g. "SW")

#### Scenario: Club name in the statistics

- **WHEN** a session with club SW is ended and the summary is shown
- **THEN** the statistics show "SW" per club, never "undefined"

#### Scenario: Old shots without club name

- **WHEN** a shot was stored before the introduction of the club name and its session is displayed
- **THEN** the club name is supplemented from the associated session so that no "undefined" is shown
