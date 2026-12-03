## ADDED Requirements

### Requirement: Account sign-in and sign-out in the sync area

When the configured server runs in `multi` mode, the sync area SHALL show an account sign-in flow (email address entry followed by passkey/magic-link sign-in) instead of the shared-secret field. Once signed in, the area SHALL show the account's email and a sign-out action. Signing out SHALL revoke the session on the device and clear the device's local training data (clubs, sessions, shots) because the device holds at most one account at a time; the data remains on the server. If unsynced `pending` records exist at sign-out, the app SHALL warn first that these are not on the server yet and will be lost, and clear only after the user confirms (warn, then discard). In `single` mode the shared-secret field SHALL remain exactly as before and no account UI SHALL be shown. The account flow MUST not persist the session token into the settings draft mirror (`sessionStorage`), and neither the secret nor the token SHALL ever be written to the mirror.

#### Scenario: Multi mode shows sign-in, not a secret field

- **WHEN** the user configures sync against a server reporting `multi` mode
- **THEN** the sync area shows the sign-in flow (email + passkey) and no shared-secret field

#### Scenario: Single mode keeps the secret field

- **WHEN** the user configures sync against a server reporting `single` mode
- **THEN** the sync area shows the shared-secret field and no sign-in flow

#### Scenario: Signed-in state shows email and sign-out

- **WHEN** a user has signed in on the device
- **THEN** the sync area shows their email and a sign-out action

#### Scenario: Sign-out with pending data warns first

- **WHEN** the signed-in user has unsynced `pending` records and taps sign-out
- **THEN** a warning names the pending data as not yet on the server; the local data is cleared only after confirmation

#### Scenario: Sign-out clears local data

- **WHEN** the user confirms sign-out
- **THEN** the local training data is cleared and the account is no longer signed in

#### Scenario: Token is never mirrored

- **WHEN** a sign-in is performed and the settings draft mirror is inspected
- **THEN** the mirror contains neither the session token nor its field id (the token's field id SHALL be in the same exclusion list as `settings-sync-secret`)

### Requirement: Magic-link deep link is handled at boot

The magic link points back as `<server-or-app URL>#verify=<code>`, which collides with the app's hash routing. The app SHALL intercept a `#verify=` fragment at boot, before the hash router runs: it SHALL call the verify endpoint exactly once, store the returned session token in the account state (IndexedDB), and strip the fragment from the URL. An invalid, expired, already-used or rate-limited code SHALL show the server's English error and leave the user signed out.

#### Scenario: Valid verify code signs in at boot

- **WHEN** the app is opened with `#verify=<valid-code>` in the URL
- **THEN** the app calls the verify endpoint once, stores the session token, shows the signed-in account state, and the URL no longer contains the code

#### Scenario: Invalid verify code shows the error

- **WHEN** the app is opened with `#verify=<unknown-code>`
- **THEN** the server's English error is shown, no session is stored, and the fragment is stripped
