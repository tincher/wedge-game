## ADDED Requirements

### Requirement: Account sign-in and sign-out in the sync area

When the configured server runs in `multi` mode, the sync area SHALL show an account sign-in flow (email address entry followed by passkey/magic-link sign-in) instead of the shared-secret field. Once signed in, the area SHALL show the account's email and a sign-out action. Signing out SHALL revoke the session on the device and clear the device's local training data (clubs, sessions, shots) because the device holds at most one account at a time; the data remains on the server. In `single` mode the shared-secret field SHALL remain exactly as before and no account UI SHALL be shown. The account flow MUST not persist the session token into the settings draft mirror (`sessionStorage`), and the secret/token SHALL never be written to the mirror.

#### Scenario: Multi mode shows sign-in, not a secret field

- **WHEN** the user configures sync against a server reporting `multi` mode
- **THEN** the sync area shows the sign-in flow (email + passkey) and no shared-secret field

#### Scenario: Single mode keeps the secret field

- **WHEN** the user configures sync against a server reporting `single` mode
- **THEN** the sync area shows the shared-secret field and no sign-in flow

#### Scenario: Signed-in state shows email and sign-out

- **WHEN** a user has signed in on the device
- **THEN** the sync area shows their email and a sign-out action

#### Scenario: Sign-out clears local data

- **WHEN** the user signs out
- **THEN** the local training data is cleared and the account is no longer signed in

#### Scenario: Token is never mirrored

- **WHEN** a sign-in is performed and the settings draft mirror is inspected
- **THEN** the mirror contains neither the session token nor its field id
