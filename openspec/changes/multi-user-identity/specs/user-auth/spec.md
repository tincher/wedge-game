## Purpose

Defines user identity, account registration and sign-in (passkeys and email magic links), session tokens and the user-scoped authorization that isolates one account's data from another's on a shared instance, plus the configurable `single`/`multi` mode switch.

## ADDED Requirements

### Requirement: Configurable single/multi auth mode

The server SHALL run in one of two modes selected by configuration: `single` (the default) or `multi`. In `single` mode the server SHALL keep the existing shared-secret bearer (`WEDGE_SYNC_SECRET`) and treat all data as belonging to one implicit user. In `multi` mode the server SHALL require a per-user session token and attribute every stored record to the authenticated user. A mode switch MUST never silently mix the two: the authorization check SHALL be one code path that resolves the current user, and `single` SHALL be exactly that path with one implicit user.

#### Scenario: Single mode behaves as before

- **WHEN** the server runs with `WEDGE_AUTH_MODE=single` and a request carries `Authorization: Bearer <WEDGE_SYNC_SECRET>`
- **THEN** sync and export behave exactly as before this change, and no account or session is required

#### Scenario: Multi mode rejects the shared secret

- **WHEN** the server runs with `WEDGE_AUTH_MODE=multi` and a request carries the old `WEDGE_SYNC_SECRET` as bearer token
- **THEN** the server answers HTTP 401 and stores nothing

#### Scenario: Missing mode falls back to single

- **WHEN** `WEDGE_AUTH_MODE` is not set
- **THEN** the server runs in `single` mode

### Requirement: Account registration with a required email

A new account SHALL be created only after the user proves ownership of a required email address via a magic link. The email address MUST be unique per instance; a request for an already-registered email SHALL sign that user in rather than creating a second account. Registration SHALL be open (no invite or admin) but MAY be disabled entirely by configuration (`WEDGE_AUTH_ALLOW_REGISTRATION=false`), in which case new sign-ups are rejected while existing users can still sign in.

#### Scenario: New email creates an account

- **WHEN** a user requests a magic link for an email not yet registered and follows the link
- **THEN** an account is created with that email and a session is issued

#### Scenario: Existing email signs in

- **WHEN** a user requests a magic link for an already-registered email and follows the link
- **THEN** no second account is created and the user is signed in as the existing account

#### Scenario: Registration disabled

- **WHEN** `WEDGE_AUTH_ALLOW_REGISTRATION=false` and an unregistered email requests a magic link
- **THEN** no link is sent and no account is created

### Requirement: Magic link is single-use and expires

The magic-link code SHALL be a single-use random value with a short lifetime. Following an expired, already-used or unknown code SHALL be rejected with an English error and MUST not create a session. The code MUST never be returned in a response body; it is delivered only by email.

#### Scenario: Reuse is rejected

- **WHEN** a magic-link code that was already used is submitted again
- **THEN** the server rejects it and issues no session

#### Scenario: Expired code is rejected

- **WHEN** a magic-link code past its lifetime is submitted
- **THEN** the server rejects it and issues no session

### Requirement: Passkey registration and sign-in

A signed-in user SHALL be able to register one or more passkeys via WebAuthn, and SHALL be able to sign in with a registered passkey. Passkey registration MUST be bound to the authenticated account and MUST only be possible from the configured relying-party origin. A sign-in attempt with an unknown credential SHALL be rejected.

#### Scenario: Register a passkey

- **WHEN** a signed-in user completes the WebAuthn registration ceremony on the configured origin
- **THEN** the credential is stored against their account and can be used for a later sign-in

#### Scenario: Sign in with a passkey

- **WHEN** a user completes the WebAuthn assertion with a credential registered to their account
- **THEN** a session is issued for that account

#### Scenario: Unknown credential is rejected

- **WHEN** a WebAuthn assertion presents a credential not registered on the instance
- **THEN** the server rejects the sign-in and issues no session

### Requirement: Session tokens authorize scoped access

Sign-in (magic link or passkey) SHALL issue an opaque bearer session token with a configured lifetime (`WEDGE_AUTH_TOKEN_TTL`). The server SHALL store only a hash of the token. An expired or revoked token SHALL be rejected; sign-out SHALL revoke the token so it can no longer be used. Every data request (sync, export) SHALL be answered only for the user the token resolves to.

#### Scenario: Valid token resolves the user

- **WHEN** a request carries a valid, unexpired session token
- **THEN** the server processes the request as the token's user

#### Scenario: Expired token is rejected

- **WHEN** a request carries a session token past its lifetime
- **THEN** the server answers HTTP 401

#### Scenario: Sign-out revokes the token

- **WHEN** a user signs out
- **THEN** the token is revoked and a later request with it answers HTTP 401

### Requirement: User-scoped data endpoints

The sync and export endpoints SHALL be scoped to the authenticated user: a user SHALL only ever read, write or export rows whose `user_id` is their own. A request MUST not be able to observe or modify another user's data, including by guessing or supplying a foreign record ID. In `single` mode this scoping SHALL be trivially satisfied (all rows belong to the one implicit user).

#### Scenario: Sync is attributed to the user

- **WHEN** a signed-in user uploads a sync batch
- **THEN** the records are stored with that user's `user_id` and are only visible to that user

#### Scenario: Export returns only the user's data

- **WHEN** a signed-in user requests `GET /api/export`
- **THEN** the CSV contains only that user's sessions and shots

#### Scenario: Foreign data is invisible

- **WHEN** user A requests an export or a session that belongs to user B
- **THEN** user A sees none of user B's data (empty result or 404, never B's rows)

### Requirement: Legacy data migrates to a designated user

When an instance switches from `single` to `multi`, rows created before the switch (which have no real owner) SHALL be assigned to a designated user identified by the configuration variable `WEDGE_AUTH_LEGACY_USER_EMAIL`, so that no data is lost. The assignment SHALL happen exactly once and idempotently; it MUST NOT overwrite or expose data of users other than the designated one. If `WEDGE_AUTH_LEGACY_USER_EMAIL` is unset, the legacy rows SHALL remain unclaimed and MUST not be visible to any account.

#### Scenario: Legacy data is assigned to the designated email

- **WHEN** an existing single-user database is switched to `multi` with `WEDGE_AUTH_LEGACY_USER_EMAIL` set and the account with that email is created or signs in
- **THEN** the pre-existing rows are attached to that account exactly once

#### Scenario: A different account never receives legacy data

- **WHEN** another account is created or signs in while `WEDGE_AUTH_LEGACY_USER_EMAIL` points to a different email
- **THEN** that account starts with no data and never sees the legacy rows

#### Scenario: Unset legacy email leaves data unclaimed

- **WHEN** the instance runs in `multi` mode without `WEDGE_AUTH_LEGACY_USER_EMAIL`
- **THEN** the pre-existing rows stay unclaimed and are not visible to any account

### Requirement: Multi mode requires magic-link delivery

Because the email address is required and magic link is the recovery path for a lost passkey device, `multi` mode SHALL require an SMTP configuration so that magic links can actually be delivered. A `multi` instance without a usable SMTP configuration MUST not issue sign-in links; passkey-only operation without magic-link delivery is not supported.

#### Scenario: Multi mode without SMTP cannot sign in via link

- **WHEN** the server runs in `multi` mode without SMTP configured and a user requests a magic link
- **THEN** no link is sent and the request is rejected with an English error

