# Spec Delta

## Purpose

Exports the server-side stored data set as CSV – all sessions or a single one – secret-protected and in the uniform, self-describing schema, so that the complete history is available independently of the device.

## ADDED Requirements

### Requirement: Export endpoint for the entire data set

The server SHALL provide `GET /api/export` and deliver all stored shots as a CSV file (Content-Type `text/csv`, UTF-8) in the uniform schema: one row per shot with session metadata, tolerance fields of the session and `within_threshold`, computed from the stored session threshold (exact, unrounded check; absolute and percentage). Sessions are output newest first.

#### Scenario: Export all data

- **WHEN** an authenticated client calls `GET /api/export` and 3 sessions with 25 shots are stored
- **THEN** the server responds with a CSV file with 25 data rows plus header in the uniform schema

#### Scenario: Hit decision from the stored threshold

- **WHEN** a session with 10 % tolerance contains a shot with target 80/actual 74 and is exported
- **THEN** the row contains tolerance_mode=percent, session_tolerance=10, within_threshold=yes – independent of app settings

### Requirement: Single export via query parameter

The server SHALL provide `GET /api/export?session=<id>` and export only the shots of this session. An unknown session ID SHALL be answered with HTTP 404.

#### Scenario: Export one session

- **WHEN** an authenticated client calls `GET /api/export?session=<existing-id>`
- **THEN** the CSV file contains exactly the shots of this session

#### Scenario: Unknown session

- **WHEN** an authenticated client passes a non-existing session ID
- **THEN** the server responds with HTTP 404 and creates no file

### Requirement: Secret protection and fail closed

Both export variants MUST check the shared secret via `Authorization: Bearer <secret>`. A missing or wrong secret SHALL be answered with HTTP 401. If no secret is configured server-side, every export MUST be rejected (fail closed). The export never releases data without a successful check.

#### Scenario: Export without secret

- **WHEN** `GET /api/export` is called without an Authorization header
- **THEN** the server responds with HTTP 401 and without CSV data

#### Scenario: Export with wrong secret

- **WHEN** `GET /api/export` is called with a wrong bearer secret
- **THEN** the server responds with HTTP 401 and without CSV data

#### Scenario: Server without configured secret

- **WHEN** the server runs without a configured `WEDGE_SYNC_SECRET` and an export is called
- **THEN** the export is rejected, even if the client sends an arbitrary secret

### Requirement: App button for the server all-sessions export

With configured sync, the settings SHALL show a button "Vom Server exportieren" that loads the all-sessions export of the configured server via the endpoint (with bearer secret) and downloads it as a CSV file. On network errors, unreachability or 401, the app SHALL show an understandable error message. A single export via the app UI is not intended (API-only).

#### Scenario: Server export from the settings

- **WHEN** the user taps "Vom Server exportieren" with configured sync and the server is reachable
- **THEN** the CSV file of the entire server data set is downloaded

#### Scenario: Server unreachable

- **WHEN** the user taps "Vom Server exportieren" and the server is unreachable or the secret is rejected
- **THEN** the app shows an understandable error message without creating a file

#### Scenario: Button without sync configuration

- **WHEN** sync is not configured
- **THEN** the button is not visible

### Requirement: Format and schema identical to the app export

The CSV file SHALL use the same schema as the app export (columns and order: `session_started, session_ended, club, mode, range_min, range_max, tolerance_mode, session_tolerance, tolerance_unit, shot_nr, target, actual, deviation, unit, within_threshold, synced`), with comma separation, dot decimal, ISO 8601 timestamps, UTF-8 and header. Raw values SHALL be output in the stored unit without rounding; `tolerance_unit` is filled in both modes.

#### Scenario: Files are structurally equal

- **WHEN** an app export file and a server export file of the same session are compared
- **THEN** both have the same columns and the same values (raw values, tolerance, hit decision)
