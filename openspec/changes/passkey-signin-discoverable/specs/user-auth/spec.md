## MODIFIED Requirements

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
