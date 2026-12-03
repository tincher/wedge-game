## ADDED Requirements

### Requirement: Authentication configuration is declared

The authentication configuration SHALL be declared in the committed `.env.schema` before the server reads it, each with type, default (where sensible), description and `@sensitive` marker for secrets. The new surface SHALL comprise: `WEDGE_AUTH_MODE` (enum `single`|`multi`, default `single`), `WEDGE_AUTH_RP_ID` and `WEDGE_AUTH_ORIGIN` (the WebAuthn relying-party id and origin; empty default, required in `multi` mode), `WEDGE_AUTH_MAGIC_LINK_URL` (the base URL the magic link points back to; empty default, required in `multi` mode), `WEDGE_AUTH_VERIFY_RATE_LIMIT` (magic-link verify attempts per client IP per 15 minutes, default 10), `WEDGE_AUTH_TOKEN_TTL` (session lifetime in days, default 30), `WEDGE_AUTH_ALLOW_REGISTRATION` (boolean, default true), `WEDGE_AUTH_LEGACY_USER_EMAIL` (the email of the account that claims the implicit user's pre-existing data on a `single → multi` switch; empty default = no claim), and the SMTP settings `WEDGE_SMTP_HOST`, `WEDGE_SMTP_PORT`, `WEDGE_SMTP_USERNAME`, `WEDGE_SMTP_PASSWORD` and `WEDGE_SMTP_FROM` (empty defaults, required in `multi` mode). SMTP credentials SHALL be marked `@sensitive`.

#### Scenario: Auth variables are readable without secrets

- **WHEN** an agent or human reads the `.env.schema`
- **THEN** they find every auth variable with name, type, default and description, but no secret value (SMTP password, session tokens)

#### Scenario: Defaults keep single-user behaviour

- **WHEN** the server starts without any auth variable overridden
- **THEN** it runs in `single` mode exactly as before this change, and the empty multi-only defaults cause no startup error

#### Scenario: Multi mode validates required values at startup

- **WHEN** the server starts with `WEDGE_AUTH_MODE=multi` but a required multi-only variable (RP id/origin, magic-link URL, SMTP) is empty
- **THEN** startup aborts with an error naming the missing variable(s)

### Requirement: Sensitive auth values are redacted

Values declared `@sensitive` in the auth surface (SMTP credentials, and any secret used for signing or delivery) SHALL be redacted from the standard output of processes running under resolved configuration, exactly like the existing `WEDGE_SYNC_SECRET`.

#### Scenario: No SMTP secret in logs

- **WHEN** a process running under resolved configuration writes the SMTP password to its standard output
- **THEN** the value appears redacted, not in plaintext
