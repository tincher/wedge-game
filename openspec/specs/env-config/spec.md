# env-config Specification

## Purpose

Declares, validates and types the project configuration (DB path, host/port, future secrets) via a committed `.env.schema`, so that values never lie in plaintext in the repo and configuration errors fail at startup – not at runtime.

## Requirements

### Requirement: Declared configuration surface

All project environment variables SHALL be declared in a committed `.env.schema` – with name, type, default (where sensible), sensitivity marker and description. New variables SHALL be added there before code reads them. The schema file MUST contain no secret values and MUST lie in the repo readable for people, tools and AI agents.

#### Scenario: Add a new variable

- **WHEN** a new configurable value (e.g. `WEDGE_RATE_LIMIT`) is introduced
- **THEN** it is declared with type and description in the `.env.schema`, and the server code accesses it via the typed env module (regeneration included)

#### Scenario: Agent context without secret exposure

- **WHEN** an AI agent (OpenCode) explores the project's configuration
- **THEN** it finds names, types, defaults and descriptions of all variables in the `.env.schema`, but not a single secret value

### Requirement: Validation fails early at startup

Server, test and script processes SHALL be started with resolved, validated configuration. A value declared as `@required` that is missing, or a value that violates its declared type, MUST prevent process startup with a clear, named error message – not only come to notice at runtime.

#### Scenario: Missing required value

- **WHEN** a process starts with a schema validation in which a value declared as required cannot be resolved
- **THEN** startup aborts and names the affected variable and the reason

#### Scenario: Type violation

- **WHEN** a declared numeric value is filled with a non-numeric content
- **THEN** startup aborts and reports the variable with the expected type

### Requirement: Compatible environment variable injection

Every declared variable SHALL also be available to the started process as a plain environment variable, so that existing behavior is preserved. In particular `WEDGE_DB_PATH` remains effective with the unchanged default `server/data/wedge.db`.

#### Scenario: DB path without override

- **WHEN** the server starts without overriding `WEDGE_DB_PATH`
- **THEN** it uses `server/data/wedge.db` as before

#### Scenario: DB path still overrides

- **WHEN** the server starts with an overridden `WEDGE_DB_PATH`
- **THEN** it uses the overridden path

### Requirement: No plaintext secrets in the repo

Values of local overrides SHALL be stored encrypted in the gitignored `.env.local` in the host workflow (developer machine) (`varlock encrypt --file .env.local`). For container deployment, a **plaintext** `.env.local` SHALL be explicitly allowed, because containers have no varlock encryption backend; this file MUST stay gitignored and be mounted into the container read-only. In both workflows, no plaintext secret file MUST exist in the repo, `.env.local` MUST never be committed, and a commit that contains a resolved secret value MUST be blocked by the unchanged pre-commit scan (`varlock scan --staged`).

#### Scenario: Host override encrypted

- **WHEN** a developer places a local secret in `.env.local` on his machine
- **THEN** the value is encrypted with `varlock encrypt --file .env.local`, the file stays gitignored, and an agent or reviewer finds only name, type and description in the `.env.schema`

#### Scenario: Plaintext override allowed in the container

- **WHEN** the server container starts in the varlock override with a plaintext `.env.local` as a read-only mount
- **THEN** varlock validates the values against the `.env.schema` and startup succeeds without an encryption backend; no decryption is expected and no plaintext secret is placed in the image or repo

#### Scenario: `.env.local` stays unversioned in both workflows

- **WHEN** `git check-ignore .env.local` or `git status --short` is executed after creating an encrypted (host) or plaintext (container) `.env.local`
- **THEN** Git reports the file as ignored, and no commit contains it or a secret value resolved from it

#### Scenario: Block a secret value in the commit

- **WHEN** a commit contains a value declared as sensitive in the schema in plaintext
- **THEN** the pre-commit hook prevents the commit with a reference to the finding – regardless of whether the value comes from a host or container override

### Requirement: Redaction of sensitive values in outputs

Values declared as sensitive MUST be redacted from the standard output (logs, console) of the processes running under resolved configuration, so that transcripts and terminal recordings (e.g. OpenChamber browser/mobile view) contain no secrets.

#### Scenario: No secret in the server log

- **WHEN** a process running under resolved configuration writes a value declared as sensitive to its standard output
- **THEN** the value appears there redacted, not in plaintext

### Requirement: Sync secret as a sensitive declaration

The shared secret of the sync endpoint SHALL be declared as `WEDGE_SYNC_SECRET` with `@sensitive` in the `.env.schema`, and the server SHALL read it via the typed env module. The value MUST never lie in plaintext in the repo; dev and prod environment SHALL use different values.

#### Scenario: Secret declared without plaintext

- **WHEN** an agent or human reads the `.env.schema`
- **THEN** it finds `WEDGE_SYNC_SECRET` with type, sensitivity marker and description, but no secret value

#### Scenario: Server reads the secret typed

- **WHEN** the server starts with resolved configuration
- **THEN** `WEDGE_SYNC_SECRET` is available via the typed env module and is used for the bearer check of the sync endpoint

### Requirement: Container operation possible without varlock

Containerized processes SHALL be able to start with plain environment variables alone (self-hoster default); varlock is optional there. The optional varlock mode (entrypoint `varlock run --`) SHALL inject the same variables, so that the app code stays identical in both modes, and SHALL provide validation as well as redaction of sensitive values.

#### Scenario: Self-hoster without varlock

- **WHEN** a container starts with only plain environment variables set
- **THEN** the process runs without a varlock installation with the same values

#### Scenario: Optional varlock mode in the container

- **WHEN** the container is started via `varlock run --`
- **THEN** the configuration is validated against the schema at startup and sensitive values appear redacted in the logs

### Requirement: Authentication configuration is declared

The authentication configuration SHALL be declared in the committed `.env.schema` before the server reads it, each with type, default (where sensible), description and `@sensitive` marker for secrets. The surface SHALL comprise: `WEDGE_AUTH_MODE` (enum `single`|`multi`, default `single`), `WEDGE_AUTH_RP_ID` and `WEDGE_AUTH_ORIGIN` (the WebAuthn relying-party id and origin; empty default, required in `multi` mode), `WEDGE_AUTH_MAGIC_LINK_URL` (the optional base URL an email link points back to; empty default – without it the sign-in email carries only the typeable code, so no value is required in `multi` mode), `WEDGE_AUTH_VERIFY_RATE_LIMIT` (sign-in verify attempts per client IP per 15 minutes, default 10), `WEDGE_AUTH_TOKEN_TTL` (session lifetime in days, default 30), `WEDGE_AUTH_ALLOW_REGISTRATION` (boolean, default true), `WEDGE_AUTH_LEGACY_USER_EMAIL` (the email of the account that claims the implicit user's pre-existing data on a `single → multi` switch; empty default = no claim), and the SMTP settings `WEDGE_SMTP_HOST`, `WEDGE_SMTP_PORT`, `WEDGE_SMTP_USERNAME`, `WEDGE_SMTP_PASSWORD` and `WEDGE_SMTP_FROM` (empty defaults, required in `multi` mode). SMTP credentials SHALL be marked `@sensitive`.

#### Scenario: Auth variables are readable without secrets

- **WHEN** an agent or human reads the `.env.schema`
- **THEN** they find every auth variable with name, type, default and description, but no secret value (SMTP password, session tokens)

#### Scenario: Defaults keep single-user behaviour

- **WHEN** the server starts without any auth variable overridden
- **THEN** it runs in `single` mode exactly as before this change, and the empty multi-only defaults cause no startup error

#### Scenario: Multi mode validates required values at startup

- **WHEN** the server starts with `WEDGE_AUTH_MODE=multi` but a required multi-only variable (RP id/origin, SMTP) is empty
- **THEN** startup aborts with an error naming the missing variable(s)

#### Scenario: Multi mode starts with an empty magic-link URL

- **WHEN** the server starts with `WEDGE_AUTH_MODE=multi`, a complete SMTP configuration and an empty `WEDGE_AUTH_MAGIC_LINK_URL`
- **THEN** startup succeeds and sign-in emails contain the code without a link
### Requirement: Sensitive auth values are redacted

Values declared `@sensitive` in the auth surface (SMTP credentials, and any secret used for signing or delivery) SHALL be redacted from the standard output of processes running under resolved configuration, exactly like the existing `WEDGE_SYNC_SECRET`.

#### Scenario: No SMTP secret in logs

- **WHEN** a process running under resolved configuration writes the SMTP password to its standard output
- **THEN** the value appears redacted, not in plaintext
