# server-export Specification

## Purpose
Exports the server-side stored data set as CSV – all sessions or a single one – secret-protected and in the uniform, self-describing schema, so that the complete history is available independently of the device.

## Requirements

### Requirement: Export endpoint for the entire data set

The server SHALL provide `GET /api/export` and deliver all shots **of the authenticated user** as a CSV file (Content-Type `text/csv`, UTF-8) in the uniform schema: one row per shot with session metadata, tolerance fields of the session and `within_threshold`, calculated from the stored session threshold (exact, unrounded check; absolute and percentage). Sessions are output newest first. In `single` mode the authenticated user is the one implicit user (all data); in `multi` mode the endpoint returns only the requesting user's data and MUST never include another user's rows.

#### Scenario: Export all data

- **WHEN** an authenticated client calls `GET /api/export` and the authenticated user has 3 sessions with 25 shots stored
- **THEN** the server answers with a CSV file with the user's 25 data rows plus header in the uniform schema

#### Scenario: Hit decision from the stored threshold

- **WHEN** a session with 10 % tolerance contains a shot target 80/actual 74 and is exported
- **THEN** the row contains tolerance_mode=percent, session_tolerance=10, within_threshold=yes – independent of app settings

#### Scenario: Another user's data is never exported

- **WHEN** user A calls `GET /api/export` while user B has stored sessions
- **THEN** the CSV contains only user A's shots and none of user B's

### Requirement: Single export via query parameter

The server SHALL provide `GET /api/export?session=<id>` and export only the shots of this session. An unknown session ID SHALL be answered with HTTP 404.

#### Scenario: Export one session

- **WHEN** an authenticated client calls `GET /api/export?session=<existing-id>`
- **THEN** the CSV file contains exactly the shots of this session

#### Scenario: Unknown session

- **WHEN** an authenticated client passes a non-existing session ID
- **THEN** the server answers with HTTP 404 and creates no file

### Requirement: Secret protection and fail-closed

The export endpoint MUST authenticate every request and release no data without a successful check. In `single` mode the check is the shared secret (`Authorization: Bearer <secret>`); in `multi` mode it is a valid session token resolving to a user. A missing or wrong credential SHALL be answered with HTTP 401. If no credential is configured on the server side (single mode without `WEDGE_SYNC_SECRET`), every export MUST be rejected (fail closed). The export never releases data without a successful check, and in `multi` mode never releases another user's data.

#### Scenario: Export without secret

- **WHEN** `GET /api/export` is called without an Authorization header
- **THEN** the server answers with HTTP 401 and without CSV data

#### Scenario: Export with a wrong secret

- **WHEN** `GET /api/export` is called with a wrong bearer token
- **THEN** the server answers with HTTP 401 and without CSV data

#### Scenario: Server without a configured secret

- **WHEN** the server runs in `single` mode without a configured `WEDGE_SYNC_SECRET` and an export is called
- **THEN** the export is rejected, even if the client sends any secret

#### Scenario: Cross-user export is rejected

- **WHEN** user A calls `GET /api/export?session=<user-B-session>` with a valid session for A
- **THEN** the server answers HTTP 404 and does not return user B's data

### Requirement: App button for the server all-export

With sync configured, the settings SHALL show a button "Vom Server exportieren" that loads the all-export of the configured server via the endpoint (with bearer secret) and downloads it as a CSV file. On network errors, unreachability or 401, the app SHALL show an understandable error message. A single export via the app UI is not intended (API-only).

#### Scenario: Server export from the settings

- **WHEN** the user taps "Vom Server exportieren" with sync configured and the server is reachable
- **THEN** the CSV file of the entire server data set is downloaded

#### Scenario: Server not reachable

- **WHEN** the user taps "Vom Server exportieren" and the server is not reachable or the secret is rejected
- **THEN** the app shows an understandable error message, without creating a file

#### Scenario: Button without sync configuration

- **WHEN** sync is not configured
- **THEN** the button is not visible

### Requirement: Format and schema identical to the app export

The CSV file SHALL use the same schema as the app export (columns and order: `session_started, session_ended, club, mode, range_min, range_max, tolerance_mode, session_tolerance, tolerance_unit, shot_nr, target, actual, deviation, unit, within_threshold, synced`), with comma separation, dot decimal, ISO 8601 timestamps, UTF-8 and header. Raw values SHALL be output in the stored unit without rounding; `tolerance_unit` is filled in both modes.

#### Scenario: Files are structurally identical

- **WHEN** an app export file and a server export file of the same session are compared
- **THEN** both have the same columns and the same values (raw values, tolerance, hit decision)

### Requirement: Foreign record IDs cannot be overwritten via sync

The sync upserts for sessions and clubs SHALL be guarded by `user_id`: an `ON CONFLICT(id)` update SHALL only apply when the stored row belongs to the submitting user. In `multi` mode a batch containing another user's session or club ID SHALL therefore leave that row untouched, without error and without revealing the other user's data.

#### Scenario: Foreign session or club ID in a batch is ignored

- **WHEN** user B uploads a batch that resubmits user A's session or club ID
- **THEN** user A's stored row is unchanged; the batch is otherwise processed normally for B's own records
