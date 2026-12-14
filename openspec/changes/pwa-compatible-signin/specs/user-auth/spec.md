# user-auth Delta

## RENAMED Requirements

- FROM: `### Requirement: Magic link is single-use, hashed and expires after 15 minutes`
- TO: `### Requirement: Sign-in codes are single-use, hashed and expire after 15 minutes`
- FROM: `### Requirement: Multi mode requires magic-link delivery`
- TO: `### Requirement: Multi mode requires sign-in code delivery`

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Passkey promotion after a code sign-in

A successful sign-in with a typed code SHALL leave the app in a state where it offers the user to register a passkey for the account, so subsequent sign-ins need neither email nor link. The offer SHALL not block sign-in: skipping it MUST leave the session fully usable, and the existing passkey registration and sign-in requirements are unchanged.

#### Scenario: Code sign-in offers a passkey

- **WHEN** a user signs in with a typed code on a device that supports WebAuthn
- **THEN** the app offers passkey registration, and completing it enables a later passkey sign-in without an email round-trip

#### Scenario: Skipping the offer keeps the session

- **WHEN** the user declines or ignores the passkey offer
- **THEN** the session token stays valid and sync works as after any sign-in
