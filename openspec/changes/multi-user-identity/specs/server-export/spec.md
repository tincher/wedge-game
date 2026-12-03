## MODIFIED Requirements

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
