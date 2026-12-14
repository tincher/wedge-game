# settings-screen Delta

## RENAMED Requirements

- FROM: `### Requirement: Magic-link deep link is handled at boot`
- TO: `### Requirement: Sign-in deep link remains handled at boot`

## MODIFIED Requirements

### Requirement: Account sign-in and sign-out in the sync area

When the configured server runs in `multi` mode, the sync area SHALL show an account sign-in flow instead of the shared-secret field: „Mit Passkey anmelden“ is the primary action, and below it an email entry with a sign-in-code request is the fallback for devices without a usable passkey. After a code request the block SHALL show a code entry field with a verify action and SHALL keep a way to change the email or request a new code; the code is typed into the app, so no link opening is required anywhere and the flow works identically in a browser tab and in the installed standalone PWA. The stored auth mode SHALL start as unknown (`null`, not `single`), so the credential block is neutral until the mode for the URL in play is known: neither the shared-secret field nor the account flow, only a localized status line (checking / server not reachable / offline) and one manual retry action. The mode SHALL be discovered as soon as a server URL is available – at boot when sync is enabled and a URL is stored (online only), in the sync screen debounced while a URL is typed, when the sync switch is turned on in the form (with the typed value, else the prefilled/stored URL; turning it off never probes) and on the explicit save of the sync settings with sync enabled – without a shared secret, without saving the settings before the probe and without a successful connection test. A `multi` answer to the save probe SHALL show „Anmeldung erforderlich“ on the connection line, so the first enablement with an untouched prefilled URL gates without a restart; a sync starting while a mode probe runs SHALL wait for its answer. A `multi` answer SHALL switch the credential block to the sign-in flow immediately; the shared-secret field MUST NOT be rendered anywhere in `multi` mode. A mode discovered for a URL that is not saved yet SHALL stay a live override of the credential block and SHALL be persisted only with the explicit save (or before an account action that saves the URL); the stored mode SHALL be rewritten for a boot-time discovery of the stored URL and for the save probe of the saved URL. A probe without a usable answer (unreachable, older server without the endpoint, unexpected body) MUST leave the stored mode unchanged, MUST keep the block neutral when the mode was unknown, and MUST NOT raise an error banner. Once signed in, the area SHALL show the account's email and a sign-out action; after a sign-in with a typed code the area SHALL additionally offer passkey registration prominently, and skipping the offer MUST leave the session fully usable. Signing out SHALL revoke the session on the device and clear the device's local training data (clubs, sessions, shots) because the device holds at most one account at a time; the data remains on the server, and the account's email SHALL stay in the sign-in field so the next passkey sign-in can name that account's credentials. If unsynced `pending` records exist at sign-out, the app SHALL warn first that these are not on the server yet and will be lost, and clear only after the user confirms (warn, then discard). In `single` mode the shared-secret field SHALL remain exactly as before and no account UI SHALL be shown. The account flow MUST not persist the session token into the settings draft mirror (`sessionStorage`), and neither the secret nor the token SHALL ever be written to the mirror.

#### Scenario: Multi mode shows sign-in, not a secret field

- **WHEN** the user configures sync against a server reporting `multi` mode
- **THEN** the sync area shows the sign-in flow (passkey primary, email + code fallback) and no shared-secret field

#### Scenario: A fresh sync screen is neutral

- **WHEN** the user opens the sync area on a device that never stored an auth mode (fresh installation, sync off)
- **THEN** the credential area shows neither the shared-secret field nor the account flow, only a localized status line and one manual retry action, and no mode request is made before the user acts

#### Scenario: Switching sync on reveals the correct credential field

- **WHEN** the user enables the „Sync aktivieren“ switch while the form shows a usable server URL (typed value, else the prefilled/stored one)
- **THEN** the app probes the public mode endpoint once for that URL and shows the shared-secret field for `single` or the account flow for `multi` – without „Speichern“ and without a reload; switching sync off makes no request

#### Scenario: An unknown mode is not guessed while offline

- **WHEN** the device is offline and the auth mode is unknown
- **THEN** the credential area stays neutral with the offline status, no request is made, and local play is unchanged

#### Scenario: A failed probe stays neutral and silent

- **WHEN** the mode probe for an unknown server URL fails (unreachable, older server without the endpoint)
- **THEN** the credential area stays neutral, the status names the unreachable server with a manual retry, and no error banner appears

#### Scenario: Typed URL switches to sign-in without a secret or a test

- **WHEN** the user types the URL of a `multi` server into the server field and pauses
- **THEN** the credential block switches to the sign-in flow without a secret, without „Verbindung testen“ and without „Speichern“, and the typed URL, the field node and the focus are retained

#### Scenario: Boot discovery shows the sign-in flow

- **WHEN** the app starts online with sync enabled and a stored URL whose server reports `multi` mode while the stored mode is still `single`
- **THEN** the stored mode becomes `multi` and opening the sync area shows the sign-in flow without a shared-secret field

#### Scenario: Saving an untouched prefilled multi URL gates immediately

- **WHEN** sync is off, the server URL is already prefilled, the user switches sync on and presses „Speichern“ without typing a URL or restarting the app
- **THEN** the save triggers the public mode probe, the stored mode becomes `multi`, the credential block switches to the sign-in flow in place, the connection line reads „Anmeldung erforderlich“, and no shared-secret field is shown

#### Scenario: A save probe on single stays silent

- **WHEN** the user saves the sync settings and the server reports `single`
- **THEN** the stored mode stays `single`, the shared-secret field stays visible, and no status line or banner is added

#### Scenario: A sync waits for a running mode probe

- **WHEN** a sync is triggered while the save or boot mode probe is still running
- **THEN** the sync waits for the answer before it picks a bearer, so a just-saved `multi` server is never pushed with the shared secret

#### Scenario: Single mode keeps the secret field

- **WHEN** the user configures sync against a server reporting `single` mode
- **THEN** the sync area shows the shared-secret field and no sign-in flow

#### Scenario: No answer keeps the stored mode

- **WHEN** the auth-mode probe fails (server unreachable, older server without the endpoint) for a stored `multi` server
- **THEN** the stored mode stays `multi`, the sign-in flow stays visible, and no error banner or status line appears

#### Scenario: Unsaved URL does not rewrite the stored mode

- **WHEN** the user types the URL of a `multi` server, sees the sign-in flow and leaves the settings without saving
- **THEN** the stored auth mode is unchanged and the next visit shows the credential block of the stored server

#### Scenario: Code request switches the block to code entry

- **WHEN** the user enters an email in the signed-out block and presses the code-request button
- **THEN** the block shows a code entry field and a verify action (plus a way to change the email or request a new code) and a localized status line that the code was sent

#### Scenario: Typing the code signs in without opening any link

- **WHEN** the user types the emailed code (in any casing, with or without separator) and confirms
- **THEN** the app stores the session, shows the signed-in state, and no navigation or link opening was involved

#### Scenario: A wrong code shows the server error

- **WHEN** the user submits an unknown, expired or already-used code
- **THEN** the server's English error is shown, the user stays signed out and the code field remains usable

#### Scenario: Code sign-in offers a passkey

- **WHEN** a sign-in with a typed code succeeds on a device that supports WebAuthn
- **THEN** the signed-in block prominently offers passkey registration, and skipping it leaves the account signed in and sync usable

#### Scenario: Signed-in state shows email and sign-out

- **WHEN** a user has signed in on the device
- **THEN** the sync area shows their email and a sign-out action

#### Scenario: Sign-out keeps the account email in the field

- **WHEN** the user confirms sign-out
- **THEN** the signed-out sign-in flow shows the account's email in the email field, also after an app reload, so pressing „Mit Passkey anmelden“ narrows the passkey request to that account

#### Scenario: Sign-out with pending data warns first

- **WHEN** the signed-in user has unsynced `pending` records and taps sign-out
- **THEN** a warning names the pending data as not yet on the server; the local data is cleared only after confirmation

#### Scenario: Sign-out clears local data

- **WHEN** the user confirms sign-out
- **THEN** the local training data is cleared and the account is no longer signed in

#### Scenario: Token is never mirrored

- **WHEN** a sign-in is performed and the settings draft mirror is inspected
- **THEN** the mirror contains neither the session token nor its field id (the token's field id SHALL be in the same exclusion list as `settings-sync-secret`)

### Requirement: Sign-in deep link remains handled at boot

The optional email link points back as `<server-or-app URL>#verify=<code>`, which collides with the app's hash routing. The app SHALL keep intercepting a `#verify=` fragment at boot, before the hash router runs: it SHALL call the verify endpoint exactly once with the embedded code, store the returned session token in the account state (IndexedDB), and strip the fragment from the URL. An invalid, expired, already-used or rate-limited code SHALL show the server's English error and leave the user signed out. The deep link is a convenience for browser users only: the sign-in flow MUST not depend on it, because an installed standalone PWA never receives such a link, and the code entry in the settings screen is the equivalent path in every context.

#### Scenario: Valid verify code signs in at boot

- **WHEN** the app is opened with `#verify=<valid-code>` in the URL
- **THEN** the app calls the verify endpoint once, stores the session token, shows the signed-in account state, and the URL no longer contains the code

#### Scenario: Invalid verify code shows the error

- **WHEN** the app is opened with `#verify=<unknown-code>`
- **THEN** the server's English error is shown, no session is stored, and the fragment is stripped
