# Spec Delta

## Purpose

Accepts the practice data recorded on the device (clubs, sessions incl. tolerance, shots) server-side, validates it and stores it permanently and duplicate-free in SQLite – secret-protected and publicly operable.

## ADDED Requirements

### Requirement: Sync endpoint with ACK

The server SHALL provide an endpoint `POST /api/sync` that accepts a batch of `clubs`, `sessions` and `shots` (JSON), stores all records in one transaction and responds with the IDs of all stored records (`ackedSessionIds`, `ackedShotIds`, `ackedClubIds`). Sessions SHALL contain and store the tolerance fields (`toleranceMode`, `tolerance`, `toleranceUnit`).

#### Scenario: Successful batch upload

- **WHEN** a valid batch with 1 club, 1 session (incl. tolerance fields) and 10 shots is sent
- **THEN** the server responds with HTTP 200 and all 12 IDs in the ACK lists, and the records are in the database

#### Scenario: Tolerance is stored along

- **WHEN** a session with toleranceMode=percent and tolerance=10 is stored
- **THEN** mode, value and unit of the tolerance lie in the database and are available for evaluations (e.g. export)

### Requirement: Idempotent storage

The server SHALL use the client-generated IDs as primary keys. Repeatedly sending identical records MUST not create duplicates and MUST be confirmed again with the IDs.

#### Scenario: Double upload of the same batch

- **WHEN** the same batch is sent a second time
- **THEN** the server responds again with HTTP 200 and the same ACKs, and the record count in the database remains unchanged

### Requirement: Validation and transactionality

The server MUST validate required fields and data types of all records. With at least one invalid record it MUST respond with HTTP 422 and an understandable error list and MUST not store any record of the batch.

#### Scenario: Invalid record discards the batch

- **WHEN** a batch contains a shot without an actual distance
- **THEN** the server responds with HTTP 422 and an error description, and no record of the batch is stored

### Requirement: Permanent persistence

The data SHALL be stored in an SQLite file whose path is configurable via the environment variable `WEDGE_DB_PATH` (default `server/data/wedge.db`). Data MUST survive a server restart. Database access SHALL happen via a replaceable storage layer, so that a later switch (e.g. Postgres) does not change the API.

#### Scenario: Restart-safe data

- **WHEN** the server is restarted after a successful upload
- **THEN** the uploaded records are still present in the database

### Requirement: Club master data as upsert

Club records SHALL be stored by the server via upsert (update for the same ID), so that renamed clubs or changed ranges are updated; associated sessions and shots remain unchanged.

#### Scenario: Sync a club rename

- **WHEN** an already stored club is sent again with the same ID but a new name
- **THEN** the server updates name and range without changing the associated historical shots

### Requirement: Public operation with shared secret

The sync endpoint MUST be checked via `Authorization: Bearer <secret>` against the server-side configured `WEDGE_SYNC_SECRET` (environment variable). A missing or wrong secret SHALL be answered with HTTP 401. If no secret is configured, every sync MUST be rejected (fail closed). `GET /api/health` SHALL remain reachable without authentication. The server SHALL be operable publicly (e.g. behind Cloudflare with TLS termination); host/port are configurable.

#### Scenario: Sync with valid secret

- **WHEN** a batch is sent with the correct bearer secret
- **THEN** it is processed and answered with ACKs

#### Scenario: Sync without or with wrong secret

- **WHEN** a batch is sent without or with a wrong bearer secret
- **THEN** the server responds with HTTP 401 and stores nothing

#### Scenario: Fail closed without configured secret

- **WHEN** the server runs without `WEDGE_SYNC_SECRET` and a sync (with an arbitrary secret) arrives
- **THEN** the sync is rejected and nothing stored

#### Scenario: Health check remains open

- **WHEN** `GET /api/health` is called
- **THEN** the server responds with HTTP 200 and `{"status": "ok"}` without authentication
