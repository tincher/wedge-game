# data-restore Specification

## Purpose

Lets a signed-in user restore their complete practice history (clubs, sessions and shots) on a new or cleared device by pulling a user-scoped full snapshot from the server and merging it locally by record ID.

## Requirements

### Requirement: User-scoped snapshot endpoint

The server SHALL provide `GET /api/data`, which returns the authenticated user's complete data set — clubs, sessions and shots — as one snapshot in the same shape the client already sends to `/api/sync`. The endpoint SHALL be scoped to the authenticated user (via the same authorization as sync and export), so a user can only ever receive their own data. In `single` mode it SHALL return the one implicit user's data.

#### Scenario: Snapshot returns the user's data

- **WHEN** a signed-in user with stored clubs, sessions and shots calls `GET /api/data`
- **THEN** the response contains exactly that user's records and none other

#### Scenario: Snapshot requires authentication

- **WHEN** `GET /api/data` is called without a valid credential
- **THEN** the server answers HTTP 401 and returns no data

#### Scenario: Cross-user isolation

- **WHEN** user A calls `GET /api/data`
- **THEN** the response contains none of user B's records

### Requirement: Client merges the snapshot by ID

When the app pulls the snapshot, it SHALL upsert each club, session and shot by its record ID (the same client-generated UUID used for push), so that a record already present locally is refreshed rather than duplicated. Pulled records SHALL be marked as `synced` (not `pending`), because the server is authoritative for them. A pull MUST NOT delete local records that are still pending upload.

#### Scenario: New device restores history

- **WHEN** a user signs in on a device with no local data and the snapshot contains their sessions and shots
- **THEN** the device shows that history after the pull, and the records are marked `synced`

#### Scenario: Existing record is refreshed, not duplicated

- **WHEN** the snapshot contains a club whose ID already exists locally
- **THEN** the local club is updated in place and there is still exactly one club with that ID

#### Scenario: Pending records survive a pull

- **WHEN** the device has locally-created records that are still `pending` and a pull runs
- **THEN** those pending records remain on the device and are not deleted by the pull

### Requirement: Pull runs on sign-in and restores in both modes

A pull SHALL run automatically when a user signs in (or, in `single` mode, when the server URL and shared secret are configured and a sync/connection test succeeds). The restore SHALL work identically in `single` and `multi` mode, using the same endpoint and merge.

#### Scenario: Restore on sign-in

- **WHEN** a user signs in on a new device
- **THEN** the app pulls the snapshot and restores their history before the first push

#### Scenario: Restore in single mode

- **WHEN** a `single`-mode user configures their server URL and shared secret on a new device and tests the connection
- **THEN** the app pulls the single user's snapshot and restores the history
