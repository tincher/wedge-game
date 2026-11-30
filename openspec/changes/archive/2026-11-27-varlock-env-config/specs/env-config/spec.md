# Spec Delta

## Purpose

Declares, validates and types the project configuration (DB path, host/port, future secrets) via a committed `.env.schema`, so that values never lie in plaintext in the repo and configuration errors fail at start – not at runtime.

## ADDED Requirements

### Requirement: Declared configuration surface

All project environment variables SHALL be declared in a committed `.env.schema` – with name, type, default (where sensible), sensitivity marker and description. New variables SHALL be added there before code reads them. The schema file MUST contain no secret values and MUST lie readable in the repo for people, tools and AI agents.

#### Scenario: Add a new variable

- **WHEN** a new configurable value (e.g. `WEDGE_RATE_LIMIT`) is introduced
- **THEN** it is declared with type and description in `.env.schema`, and the server code accesses it via the typed env module (regeneration included)

#### Scenario: Agent context without secret exposure

- **WHEN** an AI agent (OpenCode) explores the project's configuration
- **THEN** it finds names, types, defaults and descriptions of all variables in `.env.schema`, but not a single secret value

### Requirement: Validation fails early at start

Server, test and script processes SHALL be started with resolved, validated configuration. A value declared as `@required` that is missing, or a value that violates its declared type, MUST prevent the process start with a clear, named error message – not only become noticeable at runtime.

#### Scenario: Missing required value

- **WHEN** a process starts with schema validation in which a value declared as required cannot be resolved
- **THEN** the start aborts and names the affected variable and the reason

#### Scenario: Type violation

- **WHEN** a declared numeric value is assigned non-numeric content
- **THEN** the start aborts and reports the variable with the expected type

### Requirement: Compatible environment variable injection

Every declared variable SHALL also be available to the started process as a plain environment variable so that existing behavior is preserved. In particular `WEDGE_DB_PATH` remains effective with the unchanged default `server/data/wedge.db`.

#### Scenario: DB path without override

- **WHEN** the server starts without overriding `WEDGE_DB_PATH`
- **THEN** it uses `server/data/wedge.db` as before

#### Scenario: DB path still overrides

- **WHEN** the server starts with an overridden `WEDGE_DB_PATH`
- **THEN** it uses the overridden path

### Requirement: No plaintext secrets in the repo

Values of local overrides SHALL be stored encrypted in the gitignored `.env.local`; plaintext secret files MUST not exist. A commit that contains a resolved secret value MUST be blocked by a pre-commit scan.

#### Scenario: Block secret value in commit

- **WHEN** a commit contains a value declared as sensitive in the schema in plaintext
- **THEN** the pre-commit hook prevents the commit with a reference to the finding

### Requirement: Redaction of sensitive values in output

Values declared as sensitive MUST be redacted from the standard output (logs, console) of processes running under resolved configuration, so that transcripts and terminal recordings (e.g. OpenChamber browser/phone view) contain no secrets.

#### Scenario: No secret in the server log

- **WHEN** a process running under resolved configuration writes a value declared as sensitive to its standard output
- **THEN** the value appears there redacted, not in plaintext

### Requirement: Sync secret as sensitive declaration

The shared secret of the sync endpoint SHALL be declared as `WEDGE_SYNC_SECRET` with `@sensitive` in `.env.schema`, and the server SHALL read it via the typed env module. The value MUST never lie in plaintext in the repo; dev and prod environment SHALL use different values.

#### Scenario: Secret declared without plaintext

- **WHEN** an agent or human reads `.env.schema`
- **THEN** it finds `WEDGE_SYNC_SECRET` with type, sensitivity marker and description, but no secret value

#### Scenario: Server reads the secret typed

- **WHEN** the server starts with resolved configuration
- **THEN** `WEDGE_SYNC_SECRET` is available via the typed env module and is used for the bearer check of the sync endpoint

### Requirement: Container operation possible without varlock

Containerized processes SHALL be able to start with plain environment variables alone (self-hoster default); varlock is optional there. The optional varlock mode (entrypoint `varlock run --`) SHALL inject the same variables so that the app code remains identical in both modes, and SHALL offer validation as well as redaction of sensitive values.

#### Scenario: Self-hoster without varlock

- **WHEN** a container starts only with set plain environment variables
- **THEN** the process runs with the same values without a varlock installation

#### Scenario: Optional varlock mode in the container

- **WHEN** the container is started via `varlock run --`
- **THEN** the configuration is validated against the schema at start and sensitive values appear redacted in the logs
