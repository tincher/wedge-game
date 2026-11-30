# Spec Delta

## Purpose

Stores all practice data offline-first and losslessly on the device so that it can later be synchronized reliably to the server and only deleted locally after confirmation.

## ADDED Requirements

### Requirement: Durable local persistence

Sessions and shots MUST be stored in IndexedDB on the device and survive app restarts as well as reloads. Every record receives a client-generated, unique ID (UUID).

#### Scenario: Data survives restart

- **WHEN** the app is closed after recorded shots and reopened
- **THEN** all sessions and shots are available again with the same IDs

### Requirement: Completeness of the shot data

The app SHALL store every shot completely with: shot ID, session ID, club ID, target distance, actual distance, unit of the distances, mode (Carry/Total), timestamp and sync status.

#### Scenario: Stored shot is complete

- **WHEN** a confirmed shot is stored
- **THEN** the record contains all the named fields with correct values

### Requirement: Unit fidelity

Distance values MUST be stored in the unit in which they were entered or announced, without conversion. Conversions happen exclusively for display.

#### Scenario: Yards stay yards

- **WHEN** a shot is stored with 75 yards with the active unit yards and later read with the unit meters
- **THEN** the stored record still contains exactly the value 75 with the unit yards

### Requirement: Sync status lifecycle

New records receive the sync status `pending`. The transition to `synchronisiert` or the local deletion happens exclusively through the explicit sync process (capability `shot-sync`); this capability SHALL never delete data on its own.

#### Scenario: New shots are pending

- **WHEN** a shot is stored
- **THEN** it carries the sync status `pending` and counts as a pending record

### Requirement: Referential integrity

Every shot MUST be assigned to an existing running or ended session. Deleting individual shots (undo) SHALL not affect other records.

#### Scenario: Shot without session is not possible

- **WHEN** no session context exists
- **THEN** no shot can be stored
