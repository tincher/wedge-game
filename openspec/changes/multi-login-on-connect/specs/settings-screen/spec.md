## MODIFIED Requirements

### Requirement: Account sign-in and sign-out in the sync area

When the configured server runs in `multi` mode, the sync area SHALL show an account sign-in flow (email address entry followed by passkey/magic-link sign-in) instead of the shared-secret field. The stored auth mode SHALL start as unknown (`null`, not `single`), so the credential block is neutral until the mode for the URL in play is known: neither the shared-secret field nor the account flow, only a localized status line (checking / server not reachable / offline) and one manual retry action. The mode SHALL be discovered as soon as a server URL is available – at boot when sync is enabled and a URL is stored (online only), in the sync screen debounced while a URL is typed, when the sync switch is turned on in the form (with the typed value, else the prefilled/stored URL; turning it off never probes) and on the explicit save of the sync settings with sync enabled – without a shared secret, without saving the settings before the probe and without a successful connection test. A `multi` answer to the save probe SHALL show „Anmeldung erforderlich“ on the connection line, so the first enablement with an untouched prefilled URL gates without a restart; a sync starting while a mode probe runs SHALL wait for its answer. A `multi` answer SHALL switch the credential block to the sign-in flow immediately; the shared-secret field MUST NOT be rendered anywhere in `multi` mode. A mode discovered for a URL that is not saved yet SHALL stay a live override of the credential block and SHALL be persisted only with the explicit save (or before an account action that saves the URL); the stored mode SHALL be rewritten for a boot-time discovery of the stored URL and for the save probe of the saved URL. A probe without a usable answer (unreachable, older server without the endpoint, unexpected body) MUST leave the stored mode unchanged, MUST keep the block neutral when the mode was unknown, and MUST NOT raise an error banner. Once signed in, the area SHALL show the account's email and a sign-out action. Signing out SHALL revoke the session on the device and clear the device's local training data (clubs, sessions, shots) because the device holds at most one account at a time; the data remains on the server. If unsynced `pending` records exist at sign-out, the app SHALL warn first that these are not on the server yet and will be lost, and clear only after the user confirms (warn, then discard). In `single` mode the shared-secret field SHALL remain exactly as before and no account UI SHALL be shown. The account flow MUST not persist the session token into the settings draft mirror (`sessionStorage`), and neither the secret nor the token SHALL ever be written to the mirror.

#### Scenario: Multi mode shows sign-in, not a secret field

- **WHEN** the user configures sync against a server reporting `multi` mode
- **THEN** the sync area shows the sign-in flow (email + passkey) and no shared-secret field

#### Scenario: A fresh sync screen is neutral

- **WHEN** the user opens the sync area on a device that never stored an auth mode (fresh installation, sync off)
- **THEN** the credential area shows neither the shared-secret field nor the account flow, only a localized status line and one manual retry action, and no mode request is made before the user acts

#### Scenario: Switching sync on reveals the correct credential field

- **WHEN** the user switches „Sync aktivieren“ on while the form shows a usable server URL (typed value, else the prefilled/stored one)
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

### Requirement: Sync saves only explicitly

The app SHALL persist the sync settings (toggle, URL, secret, storage mode, period) only via the explicit „Speichern“ button; toggling the switch alone MUST save nothing. The server-derived auth mode is not a sync setting: it SHALL be persisted by a boot-time discovery of the stored URL and with the explicit save (including a mode discovered for the URL being saved), never by typing alone. The „Speichern“ button SHALL lie in a sticky bar at the bottom viewport edge, be at least 44 px high and be visible without scrolling. If the form state deviates from the stored values, a `role="status"` line with `aria-live="polite"` SHALL show „Ungespeicherte Änderungen“; after a successful save, the same line SHALL show „Gespeichert“ and retain focus. A failed connection test SHALL keep the typed URL and the focus and persist nothing; a successful connection test SHALL likewise persist nothing. The status lines `#sync-test-result` and `#sync-status` SHALL always be rendered and updated in place, without a full-render fallback; `#sync-test-result` SHALL carry `role="status"` with `aria-live="polite"`, so that a failure is announced.

#### Scenario: Failed test keeps URL and focus

- **WHEN** the user types a URL and the connection test fails
- **THEN** the typed URL and the focus are retained, and nothing is saved

#### Scenario: Successful test does not save

- **WHEN** the connection test is successful
- **THEN** nothing is persisted; only „Speichern“ writes the sync settings

#### Scenario: Toggling without saving marks the draft

- **WHEN** the user toggles „Sync aktivieren“
- **THEN** the live line shows „Ungespeicherte Änderungen“, the save button is visible without scrolling, and IndexedDB still contains the old value

#### Scenario: Saving confirms in a live region

- **WHEN** the user saves the sync draft
- **THEN** the live line shows „Gespeichert“, focus lies on this line, and IndexedDB contains the new value

#### Scenario: Typing a URL persists no URL or secret

- **WHEN** the user types the URL of a `multi` server and the sign-in flow appears
- **THEN** IndexedDB still holds the previous server URL and secret, and no secret value was written anywhere

#### Scenario: Saving a discovered URL keeps the mode

- **WHEN** the user saves a server URL whose discovered mode is `multi`
- **THEN** the stored record contains this URL and `authMode: 'multi'`, so a later visit shows the sign-in flow without another probe
