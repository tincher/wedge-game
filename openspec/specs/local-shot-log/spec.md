# Local Shot Log Specification

## Purpose

Stores all practice data offline-first and losslessly on the device, so that it can later be reliably synced to the server and deleted locally only after confirmation.

## Requirements

### Requirement: Durable local persistence

Sessions and shots MUST be stored in IndexedDB on the device and survive app restarts as well as reloads. Every record receives a client-generated, unique ID (UUID).

#### Scenario: Data survives restart

- **WHEN** the app is closed after recorded shots and opened again
- **THEN** all sessions and shots are available again with the same IDs

### Requirement: Completeness of shot data

The app SHALL store every shot completely with: shot ID, session ID, club ID, club name, target distance, actual distance, unit of the distances, mode (carry/total), timestamp and sync status.

#### Scenario: Stored shot is complete

- **WHEN** a confirmed shot is stored
- **THEN** the record contains all named fields with correct values, including the club name (e.g. "SW")

#### Scenario: Club name in the statistics

- **WHEN** a session with club SW is ended and the summary is shown
- **THEN** the statistics shows "SW" per club, never "undefined"

#### Scenario: Old shots without a club name

- **WHEN** a shot was stored before the introduction of the club name and its session is shown
- **THEN** the club name is filled in from the associated session, so that no "undefined" is shown

### Requirement: Unit fidelity

Distance values MUST be stored in the unit in which they were entered or announced, without conversion. Conversions happen exclusively for display.

#### Scenario: Yards stay yards

- **WHEN** a shot with 75 yards is stored with the unit yards active and later read with the unit meters
- **THEN** the stored record still contains exactly the value 75 with unit yards

### Requirement: Sync status lifecycle

New records receive the sync status `pending`. The transition to `synced` happens exclusively after a successful sync with server ACK (capability `shot-sync`). A local removal happens exclusively through the retention logic of the same capability (only synced sessions beyond the deadline, only in mode "minimal local", only after successful server contact). This capability SHALL never delete data or change the sync status on its own.

#### Scenario: New shots are pending

- **WHEN** a shot is stored
- **THEN** it carries the sync status `pending` and counts as a pending record

#### Scenario: Marking instead of deletion after ACK

- **WHEN** the server confirms receipt of a shot
- **THEN** the shot is marked locally as `synced` and stays stored; a removal is only possible via the retention rules of `shot-sync`

### Requirement: Referential integrity

Every shot MUST be assigned to an existing running or ended session. Deleting individual shots (undo) SHALL not affect other records.

#### Scenario: A shot without a session is not possible

- **WHEN** no session context exists
- **THEN** no shot can be stored
