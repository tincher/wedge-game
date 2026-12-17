# user-auth Specification

## Purpose

Defines user identity, account registration and sign-in (passkeys and email magic links), session tokens and the user-scoped authorization that isolates one account's data from another's on a shared instance, plus the configurable `single`/`multi` mode switch.

## Requirements

### Requirement: Configurable single/multi auth mode

The server SHALL run in one of two modes selected by configuration: `single` (the default) or `multi`. In `single` mode the server SHALL keep the existing shared-secret bearer (`WEDGE_SYNC_SECRET`) and treat all data as belonging to one implicit user. In `multi` mode the server SHALL require a per-user session token and attribute every stored record to the authenticated user. A mode switch MUST never silently mix the two: the authorization check SHALL be one code path that resolves the current user, and `single` SHALL be exactly that path with one implicit user.

The implicit user SHALL be a real `users` row with a fixed constant id, created at startup in both modes; the `user_id` column on the data tables SHALL default to that id, so pre-existing rows are attributed automatically. The auth-session table SHALL be named `auth_sessions` (the name `sessions` is taken by the golf sessions).

#### Scenario: Single mode behaves as before

- **WHEN** the server runs with `WEDGE_AUTH_MODE=single` and a request carries `Authorization: Bearer <WEDGE_SYNC_SECRET>`
- **THEN** sync and export behave exactly as before this change, resolved to the implicit user, and no account or auth session is required

#### Scenario: Multi mode rejects the shared secret

- **WHEN** the server runs with `WEDGE_AUTH_MODE=multi` and a request carries the old `WEDGE_SYNC_SECRET` as bearer token
- **THEN** the server answers HTTP 401 and stores nothing

#### Scenario: Missing mode falls back to single

- **WHEN** `WEDGE_AUTH_MODE` is not set
- **THEN** the server runs in `single` mode

### Requirement: Account registration with a required email

A new account SHALL be created only after the user proves ownership of a required email address by entering the sign-in code delivered to that address. The email address MUST be unique per instance; a request for an already-registered email SHALL sign that user in rather than creating a second account. Registration SHALL be open (no invite or admin) but MAY be disabled entirely by configuration (`WEDGE_AUTH_ALLOW_REGISTRATION=false`), in which case new sign-ups are rejected while existing users can still sign in.

#### Scenario: New email creates an account

- **WHEN** a user requests a sign-in code for an email not yet registered and enters the delivered code in the app
- **THEN** an account is created with that email and a session is issued

#### Scenario: Existing email signs in

- **WHEN** a user requests a sign-in code for an already-registered email and enters the delivered code in the app
- **THEN** no second account is created and the user is signed in as the existing account

#### Scenario: Registration disabled

- **WHEN** `WEDGE_AUTH_ALLOW_REGISTRATION=false` and an unregistered email requests a sign-in code
- **THEN** no code is sent and no account is created
### Requirement: Sign-in codes are single-use, hashed and expire after 15 minutes

The sign-in code SHALL be 8 characters drawn from an unambiguous 32-character uppercase alphanumeric alphabet (visually confusable characters excluded), giving ~40 bits of entropy, and SHALL be presented in the email in two groups of four. It MUST be usable both as typed input in the app and as the embedded link fragment, so verification SHALL accept the code case-insensitively and with or without separators. The server SHALL store only its SHA-256 hash, exactly like a session token. The code SHALL be single-use with a lifetime of 15 minutes, and requesting a new code for an address SHALL invalidate that address's outstanding codes so only the newest one verifies. Following an expired, already-used, invalidated or unknown code SHALL be rejected with an English error and MUST not create a session. The code MUST never be returned in a response body; it is delivered only by email.

#### Scenario: Reuse is rejected

- **WHEN** a sign-in code that was already used is submitted again
- **THEN** the server rejects it and issues no session

#### Scenario: Expired code is rejected

- **WHEN** a sign-in code older than 15 minutes is submitted
- **THEN** the server rejects it and issues no session

#### Scenario: Typed code is accepted as entered

- **WHEN** the user types the emailed code in lowercase or without the separator (e.g. `k7mq2xpd` for a mailed `K7MQ-2XPD`)
- **THEN** verification succeeds and a session is issued

#### Scenario: A newer code invalidates the older one

- **WHEN** a second code is requested for the same email and the first code is submitted afterwards
- **THEN** the first code is rejected and only the newest code verifies

### Requirement: Verify endpoint is rate-limited

The sign-in verify endpoint SHALL limit verification attempts per client IP, configurable via `WEDGE_AUTH_VERIFY_RATE_LIMIT` (default: 10 attempts per 15 minutes). Beyond the limit the server SHALL answer HTTP 429 with an English error and issue no session. Because the emailed code carries ~40 bits of entropy, the per-IP limit is the guessing defence; no per-code attempt counter is introduced.

#### Scenario: Rate limit exceeded

- **WHEN** a client submits more verify attempts than the configured limit within the window
- **THEN** the server answers HTTP 429 and issues no session, with an English error identical for every request
### Requirement: No account enumeration

The sign-in code request endpoint SHALL answer identically for a new, an already-registered and a registration-disabled email — the code is sent only when delivery is allowed, and the response never reveals which case applied. Verify failures SHALL be indistinguishable between unknown, used, invalidated and expired codes (same status, same English message, same headers).

#### Scenario: Request does not reveal account existence

- **WHEN** a sign-in code is requested for an existing versus a non-existent email (and with registration disabled)
- **THEN** the response is identical in all cases; only the sent email differs

#### Scenario: Verify failures are indistinguishable

- **WHEN** verify is called with an unknown, an already-used, an invalidated or an expired code
- **THEN** status code, English `detail` and headers are identical in all four cases
### Requirement: Passkey registration and sign-in

A signed-in user SHALL be able to register one or more passkeys via WebAuthn, and
SHALL be able to sign in with a registered passkey. Passkey registration MUST be
bound to the authenticated account and MUST only be possible from the configured
relying-party origin. Registration SHALL request a **discoverable** credential
(`authenticatorSelection.residentKey: "required"`, `userVerification:
"preferred"`), so the passkey also answers a sign-in request that carries no
credential ids. The sign-in options SHALL name the account's credential ids when
an email is posted, and SHALL otherwise stay the discoverable request with an
explicit empty `allowCredentials` list (never an omitted list, which WebKit
answers by asking for a security key). An email that names no account SHALL
produce the same answer as no email at all, so the endpoint cannot be used to
probe for accounts. A sign-in attempt with an unknown credential SHALL be
rejected. The exact endpoint routes are left to the implementer; the design
document is the reference.

#### Scenario: Register a passkey

- **WHEN** a signed-in user completes the WebAuthn registration ceremony on the configured origin
- **THEN** the credential is stored against their account and can be used for a later sign-in

#### Scenario: Registration asks for a discoverable passkey

- **WHEN** the registration options are requested
- **THEN** `authenticatorSelection` names `residentKey: "required"`, `requireResidentKey: true` and `userVerification: "preferred"`, so the browser creates a passkey that a request without credential ids can find

#### Scenario: Sign in with a passkey

- **WHEN** a user completes the WebAuthn assertion with a credential registered to their account
- **THEN** a session is issued for that account

#### Scenario: The account email names the stored credential

- **WHEN** the assertion options are requested with the email of an account that holds a credential, including one registered without discoverability
- **THEN** `allowCredentials` contains exactly that credential's id

#### Scenario: No email stays the discoverable request

- **WHEN** the assertion options are requested without an email or with an unknown address
- **THEN** `allowCredentials` is an explicit empty list

#### Scenario: Unknown credential is rejected

- **WHEN** a WebAuthn assertion presents a credential not registered on the instance
- **THEN** the server rejects the sign-in and issues no session

### Requirement: Session tokens authorize scoped access

Sign-in (magic link or passkey) SHALL issue an opaque 256-bit bearer session token with a configured lifetime (`WEDGE_AUTH_TOKEN_TTL`). The server SHALL store only a hash of the token in `auth_sessions`. An expired or revoked token SHALL be rejected; sign-out SHALL revoke the token so it can no longer be used. Every data request (sync, export) SHALL be answered only for the user the token resolves to.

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

The sync and export endpoints SHALL be scoped to the authenticated user: a user SHALL only ever read, write or export rows whose `user_id` is their own. A request MUST not be able to observe or modify another user's data, including by guessing or supplying a foreign record ID: the session and club upserts SHALL be guarded so an `ON CONFLICT` update only applies when the stored row's `user_id` equals the submitting user's, and new rows SHALL be inserted with the resolved user's `user_id`. In `single` mode this scoping SHALL be trivially satisfied (all rows belong to the implicit user).

#### Scenario: Sync is attributed to the user

- **WHEN** a signed-in user uploads a sync batch
- **THEN** the records are stored with that user's `user_id` and are only visible to that user

#### Scenario: Export returns only the user's data

- **WHEN** a signed-in user requests `GET /api/export`
- **THEN** the CSV contains only that user's sessions and shots

#### Scenario: Foreign data is invisible

- **WHEN** user A requests an export or a session that belongs to user B
- **THEN** user A sees none of user B's data (empty result or 404, never B's rows)

#### Scenario: Foreign record IDs cannot overwrite

- **WHEN** user B sends a sync batch containing user A's session or club ID
- **THEN** user A's row is not modified (the upsert conflict is rejected by the `user_id` guard) and no error reveals A's data; B's own new records are stored normally

### Requirement: Legacy data is claimed by a designated user exactly once

When an instance switches from `single` to `multi`, the rows owned by the implicit user SHALL be reassigned exactly once and idempotently to the account identified by `WEDGE_AUTH_LEGACY_USER_EMAIL`, so that no data is lost. The claim SHALL run in the same transaction that creates or authenticates the designated account, as a single `UPDATE … SET user_id = <designated account> WHERE user_id = <implicit user>`. It MUST NOT overwrite or expose data of users other than the designated one. If `WEDGE_AUTH_LEGACY_USER_EMAIL` is unset, the implicit user's rows SHALL remain with the implicit user — who cannot sign in under `multi` — and MUST not be visible to any account.

#### Scenario: Legacy data is claimed by the designated email

- **WHEN** an existing single-user database is switched to `multi` with `WEDGE_AUTH_LEGACY_USER_EMAIL` set and the account with that email is created or signs in
- **THEN** the implicit user's pre-existing rows are reassigned to that account exactly once; a second sign-in changes nothing

#### Scenario: A different account never receives legacy data

- **WHEN** another account is created or signs in while `WEDGE_AUTH_LEGACY_USER_EMAIL` points to a different email
- **THEN** that account starts with no data and never sees the implicit user's rows

#### Scenario: Unset legacy email leaves data unclaimed

- **WHEN** the instance runs in `multi` mode without `WEDGE_AUTH_LEGACY_USER_EMAIL`
- **THEN** the implicit user's rows stay unclaimed and are not visible to any account

### Requirement: Multi mode requires sign-in code delivery

Because the email address is required and the sign-in code is the recovery path for a lost passkey device, `multi` mode SHALL require an SMTP configuration so that sign-in codes can actually be delivered. A `multi` instance without a usable SMTP configuration MUST not issue codes; passkey-only operation without code delivery is not supported. Required multi-mode values (`WEDGE_AUTH_RP_ID`, `WEDGE_AUTH_ORIGIN`, SMTP) SHALL be validated at startup: a `multi` server with missing values SHALL refuse to start with a clear English error. `WEDGE_AUTH_MAGIC_LINK_URL` SHALL be optional: without it the email carries only the code, and with it the email additionally carries a `<base URL>#verify=<code>` link that points at the same code.

#### Scenario: Multi mode without SMTP cannot sign in via link

- **WHEN** the server runs in `multi` mode without SMTP configured and a user requests a sign-in code (or the emailed link)
- **THEN** no code is sent and the request is rejected with an English error

#### Scenario: Multi mode without required values does not start

- **WHEN** the server is started with `WEDGE_AUTH_MODE=multi` but `WEDGE_AUTH_RP_ID`, `WEDGE_AUTH_ORIGIN` or the SMTP settings are missing
- **THEN** startup aborts with an error naming the missing variable(s)

#### Scenario: Multi mode starts without a magic-link URL

- **WHEN** the server runs in `multi` mode with an empty `WEDGE_AUTH_MAGIC_LINK_URL`
- **THEN** startup succeeds and the sign-in email contains the code without a link

### Requirement: TryCloudflare dev tunnel hosts derive auth settings

In `multi` mode, a request whose Host is a strict single-label `*.trycloudflare.com` hostname SHALL use that hostname as WebAuthn relying-party id, `https://<hostname>` as WebAuthn origin, and `https://<hostname>` as the magic-link base URL. Requests on all other hosts, including lookalike or nested suffix hosts, MUST use the configured auth settings unchanged. Startup validation of `multi` mode remains unchanged.

#### Scenario: Magic link points at the tunnel host

- **WHEN** a `multi` server configured for a fixed domain handles `POST /api/auth/magic-link` with `Host: quiet-words.trycloudflare.com`
- **THEN** the emailed link starts with `https://quiet-words.trycloudflare.com#verify=`, not with the configured production base URL

#### Scenario: Passkey options use the tunnel host

- **WHEN** a `multi` server handles a passkey registration or assertion options request with `Host: quiet-words.trycloudflare.com`
- **THEN** the returned WebAuthn options use `quiet-words.trycloudflare.com` as `rpId` and verification expects `https://quiet-words.trycloudflare.com` as the origin

#### Scenario: Non-tunnel and lookalike hosts keep configured settings

- **WHEN** a `multi` server handles auth requests with `Host: tincher.de`, `Host: localhost:8080`, `Host: trycloudflare.com`, `Host: a.b.trycloudflare.com` or `Host: trycloudflare.com.evil.test`
- **THEN** the configured `WEDGE_AUTH_RP_ID`, `WEDGE_AUTH_ORIGIN` and `WEDGE_AUTH_MAGIC_LINK_URL` values are used, with no tunnel override

#### Scenario: Startup validation is not relaxed

- **WHEN** a server is started with `WEDGE_AUTH_MODE=multi` and missing `WEDGE_AUTH_RP_ID`, `WEDGE_AUTH_ORIGIN`, `WEDGE_AUTH_MAGIC_LINK_URL` or SMTP settings
- **THEN** startup still aborts with an error naming the missing variable(s)

### Requirement: Passkey promotion after a code sign-in

A successful sign-in with a typed code SHALL leave the app in a state where it offers the user to register a passkey for the account, so subsequent sign-ins need neither email nor link. The offer SHALL not block sign-in: skipping it MUST leave the session fully usable, and the existing passkey registration and sign-in requirements are unchanged.

#### Scenario: Code sign-in offers a passkey

- **WHEN** a user signs in with a typed code on a device that supports WebAuthn
- **THEN** the app offers passkey registration, and completing it enables a later passkey sign-in without an email round-trip

#### Scenario: Skipping the offer keeps the session

- **WHEN** the user declines or ignores the passkey offer
- **THEN** the session token stays valid and sync works as after any sign-in
