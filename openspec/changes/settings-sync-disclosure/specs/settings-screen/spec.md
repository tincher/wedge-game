# Spec Delta

## ADDED Requirements

### Requirement: Progressive disclosure of sync settings

With sync off (default), the sync screen SHALL show a compact card with the sync toggle, a short status/hint, the server URL and one closed „Erweitert“ disclosure (`aria-expanded="false"`, `aria-controls`). Storage mode and retention period SHALL live inside that panel. The credential block, connection test, manual sync, iOS warning and sticky save bar MUST NOT be visible in this start state. The disclosure SHALL reuse the 44 px bordered disclosure pattern and focus its first field when opened.

#### Scenario: Default sync-off screen is compact

- **WHEN** the user opens Sync with sync disabled and no draft
- **THEN** only the toggle row, short status/hint, server URL field and the closed „Erweitert“ disclosure (`#sync-advanced-toggle`) are visible; `#sync-credentials`, `#test-connection`, `#sync-now`, the iOS warning, `#sync-save-bar` and `#save-sync` are hidden; storage mode and retention are not visible

#### Scenario: Expanding the disclosure reveals policy fields

- **WHEN** the user presses `#sync-advanced-toggle`
- **THEN** `aria-expanded` becomes `true`, `#sync-advanced` shows storage mode and retention period with unchanged values, and focus moves to `#settings-storage-mode`

#### Scenario: Collapsing the disclosure keeps values

- **WHEN** the user presses `#sync-advanced-toggle` while open
- **THEN** `aria-expanded` becomes `false`, the panel is hidden again, and no value was saved or changed

#### Scenario: Invalid hidden retention expands and focuses the error

- **WHEN** the user opens the disclosure, clears the retention field, closes the disclosure and presses „Speichern“
- **THEN** the disclosure opens, `#settings-retention-error` becomes visible, `#settings-retention-days` gets `aria-invalid="true"` and focus, and nothing is persisted

### Requirement: Guided sync flow

With sync enabled, the form SHALL show ordered steps: server URL and mode status, credential (shared secret in `single` or account in `multi`), then connection test and manual sync. Later steps MUST stay hidden until usable: credential fields only when mode is known; test and manual-sync controls only when mode is known and, in `multi`, the account is signed in. In the unknown state the mode status SHALL carry the single inline retry action; no test or sync control SHALL be visible beside it.

#### Scenario: Unknown mode shows only the server step with inline retry

- **WHEN** sync is enabled and the mode for the URL in play is unknown or the probe failed
- **THEN** `#sync-credentials` stays neutral with `#auth-mode-status` and `#auth-mode-retry` inside the same mode status block; no shared-secret field, account email/code field, `#test-connection` or `#sync-now` is visible and no error banner appears

#### Scenario: Single mode reveals secret and final actions

- **WHEN** the server reports `single` mode
- **THEN** the shared-secret field is visible, the connection-test and manual-sync controls are visible, and no account flow is rendered

#### Scenario: Multi signed-out hides the final actions

- **WHEN** the server reports `multi` mode and the device is signed out
- **THEN** the account flow is visible, the shared-secret field is absent, and neither `#test-connection` nor `#sync-now` is visible

#### Scenario: Multi signed-in reveals the final actions

- **WHEN** the user is signed in on a `multi` server
- **THEN** the signed-in account block and the connection-test/manual-sync controls are visible, and no shared-secret field is rendered

### Requirement: Single primary action and single-line action buttons

At most one visible action in the sync form SHALL use primary styling. While dirty, the sticky „Speichern“ button SHALL be the sole primary action and every step action secondary. While clean, the next step action SHALL be the sole primary where present: passkey sign-in in the initial signed-out flow, code verification in code entry (passkey demoted to secondary), or passkey-offer save. Sync action buttons SHALL be at least 44 px high with one-line labels at 390 px.

#### Scenario: Dirty form leaves only save primary

- **WHEN** the sync form is clean and the user edits a field so it deviates from the stored settings
- **THEN** `#save-sync` is visible and carries the only primary styling; `#auth-passkey-signin` and the other step actions use secondary styling

#### Scenario: Code entry makes verify primary and passkey secondary

- **WHEN** a sign-in code was requested and code entry is shown on a clean form
- **THEN** `#auth-verify-code` carries primary styling, `#auth-passkey-signin` and `#auth-send-link` carry secondary styling, and exactly one visible primary action exists

#### Scenario: Action labels stay single-line and thumb-sized

- **WHEN** the sync screen is rendered at 390×844 in single or multi mode
- **THEN** every visible `.sync-actions .btn` is at least 44 px high, its label wraps onto no second line, and no button is squeezed into a two-column row

### Requirement: Account action focus and sign-out warning priority

After a successful sign-in-code request the app SHALL focus the code field `#settings-auth-code`. Clicking „Abmelden“ SHALL focus the sign-out warning `#auth-signout-warning` (`role="alert"`, programmatically focusable) and show only the warning with the full-width danger confirmation and cancel; the sticky save bar and all other green/primary actions MUST be hidden while the warning is open. Cancelling SHALL restore the signed-in actions and focus `#auth-sign-out`.

#### Scenario: Successful code request focuses the code field

- **WHEN** the user requests a sign-in code and the request succeeds
- **THEN** `#settings-auth-code` is visible and `document.activeElement` is `#settings-auth-code`

#### Scenario: Opening sign-out confirmation focuses warning and suppresses competing actions

- **WHEN** the signed-in user presses `#auth-sign-out` (with or without pending records)
- **THEN** `#auth-signout-warning` is visible, `document.activeElement` is `#auth-signout-warning`, `#auth-signout-confirm` has danger styling, and no `.btn-primary` and no `#sync-save-bar` is visible

#### Scenario: Cancelling restores account actions and focus

- **WHEN** the user presses `#auth-signout-cancel`
- **THEN** the warning closes, `#auth-sign-out` is visible and focused, and no data was deleted

### Requirement: Visible and focused sync failure feedback

When a manual sync fails on the sync screen, the calm error banner (`role="alert"`, neutral surface, localized „Erneut synchronisieren“ and „Schließen“) SHALL be scrolled into the viewport and focused, showing the English catalog message and actions; the raw message in `#sync-status` alone MUST NOT be the only feedback. The banner root SHALL be focusable (`tabindex="-1"`). Dismissing SHALL return focus to `#sync-now` when present, else the heading. Automatic sync failures MUST NOT move focus.

#### Scenario: Manual sync failure shows a focused banner in view

- **WHEN** the sync screen is scrolled down and the user presses `#sync-now` while `/api/sync` fails
- **THEN** `.error-banner-sync` is visible within the 390×844 viewport, `document.activeElement` is the banner root, `#error-banner-retry` and `#error-banner-dismiss` are visible, the message comes from the English error catalog, and local data is unchanged

#### Scenario: Dismissing the failure banner returns focus to the trigger

- **WHEN** the user activates `#error-banner-dismiss` on the sync failure banner
- **THEN** the banner is removed and `document.activeElement` is `#sync-now` when present, otherwise the sync heading

#### Scenario: Retrying a failed sync shows a fresh focused banner

- **WHEN** the user activates `#error-banner-retry` and the sync fails again
- **THEN** a fresh `.error-banner-sync` appears in the viewport and is focused again

#### Scenario: Background sync failure does not steal focus

- **WHEN** an automatic sync fails while the user is typing in the sync form or another screen is open
- **THEN** the banner appears without changing `document.activeElement`

### Requirement: Clean save confirmation and connection-test status

While the form matches stored values, no sticky bar or visible „Speichern“ button SHALL cover content; after a successful explicit save the `role="status"` line (`aria-live="polite"`) SHALL show „Gespeichert“ and retain focus. Failed connection tests retain URL and focus; successful tests persist nothing. `#sync-test-result` and `#sync-status` stay rendered and updated in place, `#sync-test-result` with `role="status"` and `aria-live="polite"`.

#### Scenario: Clean form shows no sticky save bar

- **WHEN** the user opens the sync screen with values equal to the stored settings
- **THEN** `#save-sync` is not visible, `#sync-save-bar` is not sticky, and `#sync-saved` is empty

#### Scenario: Saving confirms and returns to clean state

- **WHEN** the user saves a dirty sync form successfully
- **THEN** `#sync-saved` shows „Gespeichert“, focus lies on `#sync-saved`, `#save-sync` is hidden, `#sync-save-bar` is no longer sticky, and IndexedDB contains the new values

#### Scenario: Status lines are polite live regions updated in place

- **WHEN** the sync screen is rendered and a connection test updates its result
- **THEN** `#sync-test-result` carries `role="status"` and `aria-live="polite"`, and the `#sync-test-result` and `#sync-status` nodes keep their identity across the update

#### Scenario: Failed connection test retains URL, focus and saves nothing

- **WHEN** sync is enabled in single mode, the user types a URL and the connection test fails
- **THEN** the typed URL and the focus are retained, the failure is shown in `#sync-test-result`, and nothing is saved

#### Scenario: Successful connection test persists nothing

- **WHEN** sync is enabled in single mode and the connection test succeeds
- **THEN** neither settings nor local data change; only „Speichern“ writes the sync settings

### Requirement: Auth-mode discovery and neutral unknown state

The auth mode SHALL start as `null` and be discovered from `GET /api/auth/mode` at boot (stored URL, sync enabled), debounced while typing a URL, on switching sync on (typed else prefilled/stored URL) and on explicit save with sync enabled — without a secret, prior save or connection test. While sync is off the credential area stays hidden; once on, unknown mode shows a neutral block (status + inline retry), known mode its flow. Unsaved-URL modes are live overrides; failed probes stay silent.

#### Scenario: Typed URL probes once without secret or save

- **WHEN** the user types a server URL while online and pauses (sync still off)
- **THEN** exactly one unauthenticated `GET /api/auth/mode` request is made for the trimmed URL, without saving settings and without a connection test, and the URL node, typed value and focus are retained; the result is kept as a live override, `#sync-credentials` stays hidden while sync is off, and switching sync on without saving shows the matching flow (sign-in for `multi`, shared-secret for `single`)

#### Scenario: Switching sync on probes the URL in play and off never probes

- **WHEN** the user turns the sync switch on with a typed or prefilled/stored URL, or off again
- **THEN** switching on probes once for the typed value else the prefilled/stored URL and reveals the matching credential flow in place; switching off makes no request and hides the credential area again in the compact state

#### Scenario: Save probe gates an untouched prefilled multi URL

- **WHEN** sync is off with a prefilled URL, the user switches sync on and presses „Speichern“ without typing a URL or restarting
- **THEN** the save probes the mode, the stored mode becomes `multi`, the credential block switches to the sign-in flow in place, the connection line shows „Anmeldung erforderlich“, and no shared-secret field is shown

#### Scenario: Failed probe stays neutral and silent

- **WHEN** the mode is unknown and the probe fails because the server is unreachable, offline, an older server without the endpoint, or the body is unusable
- **THEN** no error banner appears and the stored mode is unchanged; while sync is off the compact start state stays unchanged with `#sync-credentials` hidden, and once sync is on the credential block stays neutral with the localized status and inline retry

#### Scenario: Unsaved URL mode stays a live override

- **WHEN** the user types the URL of a multi server and pauses without saving (sync off or on)
- **THEN** the answer stays a live override only and the stored auth mode is unchanged; if sync is off, `#sync-credentials` stays hidden and switching sync on without saving shows the sign-in flow; after leaving the settings without saving the next visit stays compact while sync is off and enabling sync shows the stored server's credential block

#### Scenario: Boot discovery shows the sign-in flow

- **WHEN** the app starts online with sync enabled and a stored URL whose server reports `multi` while the stored mode is still `single`
- **THEN** the stored mode becomes `multi` and opening the sync area shows the sign-in flow without a shared-secret field

#### Scenario: No answer keeps the stored multi mode

- **WHEN** sync is enabled and the auth-mode probe fails for a stored `multi` server
- **THEN** the stored mode stays `multi`, the sign-in flow stays visible, and no error banner or status line is added

## MODIFIED Requirements

### Requirement: Sync saves only explicitly

Sync settings (toggle, URL, secret, storage mode, period) SHALL be persisted only via the explicit „Speichern“ button; toggling the switch alone MUST save nothing. The server-derived auth mode is persisted only by boot discovery of the stored URL or explicit save (including a discovered mode for the saved URL), never by typing alone. While dirty, „Speichern“ SHALL be the sole primary action in a sticky bar at the viewport bottom edge, at least 44 px high and visible without scrolling.

#### Scenario: Failed test keeps URL and focus

- **WHEN** sync is enabled in single mode, the user types a URL and the connection test fails
- **THEN** the typed URL and the focus are retained, and nothing is saved

#### Scenario: Successful test does not save

- **WHEN** sync is enabled and the connection test is successful
- **THEN** nothing is persisted; only „Speichern“ writes the sync settings

#### Scenario: Toggling without saving marks the draft

- **WHEN** the user toggles „Sync aktivieren“
- **THEN** the live line shows „Ungespeicherte Änderungen“, the sticky save bar is visible without scrolling within the viewport with the primary save button, and IndexedDB still contains the old value

#### Scenario: Clean sync screen has no sticky save button

- **WHEN** the user opens the sync screen and its values match the stored settings
- **THEN** `#save-sync` is not visible, `#sync-save-bar` is not sticky, and `#sync-saved` is empty

#### Scenario: Saving confirms in a live region

- **WHEN** the user saves the sync draft
- **THEN** the live line shows „Gespeichert“, focus lies on this line, the save button and sticky state disappear, and IndexedDB contains the new value

#### Scenario: Typing a URL persists no URL or secret

- **WHEN** the user types the URL of a `multi` server while sync is off and then switches sync on without saving
- **THEN** the credential area stayed hidden while sync was off, the discovered sign-in flow is shown once sync is on, IndexedDB still holds the previous server URL and secret, and no secret value was written anywhere

#### Scenario: Saving a discovered URL keeps the mode

- **WHEN** the user saves a server URL whose discovered mode is `multi`
- **THEN** the stored record contains this URL and `authMode: 'multi'`, so a later visit with sync enabled shows the sign-in flow without another probe

### Requirement: Account sign-in and sign-out in the sync area

In `multi` mode the sync area SHALL show the account sign-in flow (passkey and email-code fallback, never the shared secret); in `single` mode the shared-secret field and no account UI stay. Signing out requires confirmation, then revokes the session and clears local training data; pending records warn first and are discarded only after confirmation. The session token MUST never enter the settings draft mirror (`sessionStorage`), and neither secret nor token is mirrored.

#### Scenario: Multi mode shows sign-in, not a secret field

- **WHEN** the user configures sync against a server reporting `multi` mode
- **THEN** the sync area shows the sign-in flow (passkey primary before a code request, email + code fallback) and no shared-secret field

#### Scenario: A fresh sync screen is neutral

- **WHEN** the user opens the sync area on a device that never stored an auth mode (fresh installation, sync off)
- **THEN** the compact start state shows no shared-secret field and no account flow, only sync off with the closed disclosure and no mode request is made before the user acts

#### Scenario: Switching sync on reveals the correct credential field

- **WHEN** the user enables the „Sync aktivieren“ switch while the form shows a usable server URL (typed value, else the prefilled/stored one)
- **THEN** the app probes the public mode endpoint once for that URL and shows the shared-secret field for `single` or the account flow for `multi` – without „Speichern“ and without a reload; switching sync off makes no request

#### Scenario: An unknown mode is not guessed while offline

- **WHEN** the device is offline with an unknown auth mode and the user enables sync
- **THEN** no request is made, the credential area (visible now that sync is on) stays neutral with the offline status, and local play is unchanged

#### Scenario: A failed probe stays neutral and silent

- **WHEN** sync is enabled and the mode probe for an unknown server URL fails (unreachable, older server without the endpoint)
- **THEN** the credential area stays neutral, the mode status names the unreachable server with its inline retry action, and no error banner appears

#### Scenario: Typed URL switches to sign-in without a secret or a test

- **WHEN** the user types the URL of a `multi` server into the server field while sync is off and pauses, then switches sync on without saving
- **THEN** the pause probes once without a secret, without „Verbindung testen“ and without „Speichern“, retaining the typed URL, field node and focus; `#sync-credentials` stays hidden while sync is off and shows the sign-in flow once sync is on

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

- **WHEN** sync is enabled and the auth-mode probe fails (server unreachable, older server without the endpoint) for a stored `multi` server
- **THEN** the stored mode stays `multi`, the sign-in flow stays visible, and no error banner or status line appears

#### Scenario: Unsaved URL does not rewrite the stored mode

- **WHEN** the user types the URL of a `multi` server while sync is off, switches sync on to see the sign-in flow, and leaves the settings without saving
- **THEN** the stored auth mode is unchanged and the next visit stays compact with sync off; enabling sync again with the stored URL shows the credential block of the stored server

#### Scenario: Code request switches the block to code entry

- **WHEN** the user enters an email in the signed-out block and presses the code-request button
- **THEN** the block shows a code entry field and a verify action (plus a way to change the email or request a new code), a localized status line that the code was sent, and focus moves into `#settings-auth-code`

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
