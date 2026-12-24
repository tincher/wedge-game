# settings-screen Specification

## Purpose

The settings as an entry index with one subpage per group (clubs, unit and threshold, voice input, data, sync): On opening, the user sees the right group with its value summary, changes unit/threshold/voice via autosave with a validation gate, saves sync explicitly and exports data – without silent draft loss, with a visible build stamp and reload-safe drafts (secret never persisted).

## Requirements

### Requirement: Settings index with group rows

The app SHALL open the settings as an index of group rows: clubs, unit and threshold, voice input, data and sync. Every row SHALL carry a value summary and a chevron and lead to its subpage. The index SHALL contain no save button and provide a footer (`#settings-footer`) at the end containing the build stamp and a localized privacy link (`#open-privacy`) that opens the privacy notice (`#/datenschutz`). The clubs summary names count and total range in the display unit; unit and threshold names display unit and threshold value separately (e.g. „Yards · Toleranz 5 m“); voice input and sync name on/off. The summary MUST show the stored state, never the draft. If a sync draft deviates from the stored state, the sync row SHALL additionally show „Ungespeicherte Änderung“.

#### Scenario: Index shows groups with summary

- **WHEN** the user opens the settings
- **THEN** he sees a list of group rows with value summary and chevron, without a save button

#### Scenario: Clubs summary updates

- **WHEN** the user creates or deletes a club and returns to the index
- **THEN** the clubs row shows the new count and range

#### Scenario: Sync row shows the stored state plus draft hint

- **WHEN** the user toggles the sync switch without saving and returns to the index
- **THEN** the sync summary still names the stored state („Aus“) and the row additionally shows „Ungespeicherte Änderung“

#### Scenario: The hint disappears after saving

- **WHEN** the user successfully saves the sync draft and returns to the index
- **THEN** the sync summary names „An“ and „Ungespeicherte Änderung“ is no longer visible

#### Scenario: Footer links the privacy notice

- **WHEN** the user opens the settings
- **THEN** the footer shows the build stamp and a „Datenschutz“ link (`#open-privacy`) that opens the privacy notice at `#/datenschutz`

### Requirement: Navigation and back target

The app SHALL open every group as a subpage with a back button to the index. The back button SHALL be a 44×44-px single-line chevron (`←`) named „Zurück“. At normal text (390×844) the title SHALL stay single-line, horizontally centered within 1 px, and the header 57 px (±1 px) high on all five screens. At 320×568 and 200 % text, title and header SHALL stay readable: nothing overlaps chevron or header action, which wraps below the title if needed. Index back returns to its origin (statistics, sessions list, setup); subpage back returns to the index.

#### Scenario: Opened from the statistics returns to the statistics

- **WHEN** the user opens the settings from the statistics and taps back in the index
- **THEN** he lands back in the statistics, not in the setup

#### Scenario: Opened from the sessions list returns to the list

- **WHEN** the user opens the settings from the sessions list and taps back in the index
- **THEN** he lands back in the sessions list, not in the setup

#### Scenario: Subpage returns to the index

- **WHEN** the user opens a subpage (e.g. unit and threshold) and taps back
- **THEN** he lands in the settings index

#### Scenario: Header stays single-line and centered at 390 px

- **WHEN** the user opens the screens settings, unit and threshold, voice input, data, sync and clubs at 390×844
- **THEN** the header is 57 px (±1 px) high each time, the back chevron single-line and the title center within 1 px around the viewport center

#### Scenario: Title stays readable at 320 px and 200 % text

- **WHEN** the user opens any settings screen at 320×568 or at 390×844 with root font size 32 px
- **THEN** the title text is not covered by the back chevron or the header action, the chevron stays 44×44 px, and the title is fully visible (wrapping where needed) without horizontal overflow

#### Scenario: Header action wraps below the title when space runs out

- **WHEN** the clubs screen is opened at 320×568 or at 390×844 with root font size 32 px
- **THEN** the „+ Hinzufügen“ action moves into its own full-width line below the title instead of overlapping the title or the chevron, and at 390×844 with normal text the header remains 57 px (±1 px) high

### Requirement: Autosave for unit, threshold and voice

The app SHALL save changes to the display unit, the failure threshold (mode and value), the display language and voice input automatically after a short delay (debounce, about 400 ms), without a save button. After a successful save, a visible „Gespeichert" feedback SHALL appear in an `aria-live="polite"` line. The index summary SHALL show the stored change when navigating back.

#### Scenario: Changing the unit saves automatically with feedback

- **WHEN** the user opens unit and threshold, changes the unit and goes back
- **THEN** the change is saved, the summary updated, and a saved feedback (aria-live polite) was visible

#### Scenario: Changing the threshold saves without a button

- **WHEN** the user enters a valid threshold value and the debounce delay passes
- **THEN** the value is saved and the saved feedback visible, without a save button being clicked

#### Scenario: Changing the display language saves automatically

- **WHEN** the user changes the display language and the debounce delay passes
- **THEN** the language choice is saved without a save button being clicked, and the saved feedback was visible

### Requirement: Threshold validation before saving

The app SHALL validate the failure threshold per mode before a value reaches `settingsRepo`: in absolute mode an integer greater than 0, in percentage mode a decimal greater than 0. Empty, 0 or invalid values MUST never be persisted. Invalid input SHALL stay in the field, show a German inline error at the field, set `aria-invalid` and keep focus in the field; as long as the value is invalid, no autosave SHALL take place. The semantics of the threshold (absolute in `thresholdUnit`, percentage as a share) remain determined by `session-tolerance` and are not changed here.

#### Scenario: Empty or 0 threshold is retained and not saved

- **WHEN** the failure threshold is empty or 0
- **THEN** the input is retained, a German inline error stands at the field, aria-invalid is set and focus lies in the field

#### Scenario: Non-integer absolute threshold is rejected

- **WHEN** the user enters a non-integer value in absolute mode
- **THEN** the app shows a German inline error, sets aria-invalid and does not save the value

#### Scenario: Percentage threshold allows decimal values

- **WHEN** the user enters 7.5 in percentage mode
- **THEN** the value is saved, without an error message

### Requirement: Unit changes only the display unit

On a change of the display unit, the app SHALL write exclusively `state.settings.unit`. Stored sessions and their tolerances MUST stay unchanged (immutable sessions, conversion only at creation). The club display SHALL appear converted into the new unit, without changing the stored club values.

#### Scenario: Unit change writes only the unit

- **WHEN** the user changes the display unit from yards to meters
- **THEN** only `settings.unit` is changed; stored sessions, clubs and tolerances stay unchanged

### Requirement: Voice input status follows the switch

The app SHALL show the status next to the voice input switch correctly: if voice input is switched off, the status MUST read „Deaktiviert“, never „Bereit“. The model download progress SHALL update only the status line (`#voice-status`) in place and neither block nor rebuild the rest of the settings.

#### Scenario: Switching off shows Deaktiviert

- **WHEN** voice input is switched off
- **THEN** the status next to the switch shows Deaktiviert, never Bereit

#### Scenario: Download does not rebuild the page

- **WHEN** the voice model loads in the background and reports progress
- **THEN** the rest of the settings page stays unchanged (same nodes), only the status line updates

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

### Requirement: Data export in the settings

The app SHALL host the CSV exports on the data subpage: „Alle exportieren“ (`#export-all-csv`) always, „Vom Server exportieren“ (`#export-server-csv`) only with sync configured. The associated aria-live notices (`#export-all-notice`, `#export-server-notice`) SHALL be retained. The export semantics remain determined by `session-export` and `server-export`.

#### Scenario: All-export lies on the data page

- **WHEN** the user opens the data subpage
- **THEN** „Alle exportieren“ is visible; „Vom Server exportieren“ only with sync configured

### Requirement: Deleting with confirmation and undo

The app SHALL perform the deletion of a club as a calm row action: an in-app confirmation (no `window.confirm`) that names the club by name and offers delete/cancel. Delete confirmation and edit form SHALL be mutually exclusive: opening the confirmation closes an open edit (and lifts its row highlight), opening edit/create closes the confirmation. The confirmation SHALL close with Escape (equivalent to cancel) and return focus to the delete button of the affected row. After deleting, an undo snackbar (about 5 s, in memory only) SHALL be able to restore the club. An empty state SHALL appear with explanation and CTA when no clubs exist.

#### Scenario: Confirmation names the club

- **WHEN** the user taps delete for a club
- **THEN** an in-app confirmation appears that names the club name, with delete and cancel

#### Scenario: Escape closes the confirmation

- **WHEN** the delete confirmation is open and the user presses Escape
- **THEN** the confirmation is closed, nothing was deleted, and focus lies on the delete button of the row

#### Scenario: Confirmation and editing do not coexist

- **WHEN** an edit is open and the user taps delete for another club
- **THEN** the edit form closes, and only the confirmation for the tapped club is visible

#### Scenario: Undo restores the club

- **WHEN** the user taps undo within the undo window after deleting
- **THEN** the club is back in the list

### Requirement: Hit areas, truncation and accessible names

The app SHALL provide hit areas of at least 44×44 px with at least 12 px spacing. Voice and sync toggle rows SHALL be at least 44 px high and switchable as a whole row; the switch MUST carry `role="switch"`, matching `aria-checked` and Design-System switch styling. Club form actions SHALL each be at least 44 px high and single-line (stacked, primary at bottom, full width). Club names SHALL truncate with an ellipsis without horizontal scroll at 390 px; row accessible names contain the club name; distances use `tabular-nums`.

#### Scenario: No horizontal scroll with a long name

- **WHEN** a club has a very long name and the page is viewed at 390 px width
- **THEN** the name is truncated and `document.scrollWidth` equals `document.clientWidth`

#### Scenario: Row button names the club

- **WHEN** a screen reader reads the club rows
- **THEN** the accessible name of each row button contains the club name

#### Scenario: Switches are 44 px high and report as switch

- **WHEN** the screens voice input and sync are rendered at 390 px
- **THEN** every toggle row is at least 44 px high, and the switch is reachable with `role="switch"` and an `aria-checked` matching the state and renders with the designed switch track and thumb instead of a platform checkbox

#### Scenario: Edit actions stay single-line

- **WHEN** the editing of a club is open at 390 px
- **THEN** „Abbrechen“ and „Änderungen speichern“ are each at least 44 px high, without a wrapping label

### Requirement: No silent draft loss

The app SHALL retain user inputs (drafts) across render and page changes. Saving a club SHALL not discard a threshold draft; a unit change SHALL not delete a new club draft; back SHALL not drop a change. Drafts SHALL be cleared only after a successful save, never on render or page change. `app/src/ui/configDraft.js` remains unchanged; the sync draft handling remains central.

#### Scenario: Saving a club discards no threshold draft

- **WHEN** the user types a threshold and then saves a club
- **THEN** the threshold draft is retained

#### Scenario: Unit change deletes no club draft

- **WHEN** the user types a new club and changes the unit
- **THEN** the club draft is retained

#### Scenario: Back drops no change

- **WHEN** the user types a change and navigates back
- **THEN** the change is still present or saved when the page is opened again

### Requirement: Visible build stamp

In the footer of the settings index (`#settings-footer`), the app SHALL show the build stamp of the actually running shell as a quiet line (`#build-stamp`): „Build: <kurzer Git-HEAD> <UTC-Build-Zeit>“. The stamp SHALL be generated at build time (`vite.config.js`, define `__WEDGE_BUILD__`) and be visible without any action; without the define (development, Vitest) it shows `dev`. The stamp SHALL be at least 12 px large and still quiet (muted color). In addition, the same stamp SHALL be written to the console once at startup, so that a device with an outdated precache shell is recognizable at a glance.

#### Scenario: Footer shows the running build

- **WHEN** the user opens the settings
- **THEN** a visible build line with short Git HEAD and UTC build time is present in the footer of the index

#### Scenario: Stamp follows the delivered build

- **WHEN** a new build is delivered and the app is reloaded
- **THEN** the footer names the HEAD of the new build instead of the old one

### Requirement: Drafts survive a reload, secret never persisted

In addition to the in-memory protection (`configDraft.js`), the app SHALL mirror settings drafts into `sessionStorage` (`settingsDraftStorage.js`, prefix `wedge.draft.`, one id-keyed entry per scope), so that a reload or iOS tab restore restores them. The mirroring SHALL comprise the fields of unit and threshold, voice input, sync and data and merge across page changes. The sync secret (`#settings-sync-secret`) MUST never be persisted – neither value nor field ID nor focus. The mirror SHALL be cleared for the saved fields after a successful explicit save (sync) or autosave (unit/threshold/voice), fully when leaving the settings area; `pagehide` SHALL save pending changes, but never clear them.

#### Scenario: Draft survives a reload

- **WHEN** the user enters a server URL and a threshold and reloads the page
- **THEN** sync and unit and threshold show the typed values instead of the stored ones

#### Scenario: Secret is never stored

- **WHEN** the user types a sync secret
- **THEN** the sessionStorage entry contains neither the value nor the field ID nor the focus of the secret, and after a reload the field shows the stored value

#### Scenario: Saving clears the draft

- **WHEN** the user successfully saves the sync settings
- **THEN** the saved draft of these fields is removed and a reload shows the stored values

#### Scenario: Leaving clears the draft

- **WHEN** the user leaves the settings area with an unsaved change
- **THEN** the draft is discarded and opening again shows the stored values

#### Scenario: Autosave leaves no outdated draft

- **WHEN** a threshold was saved via autosave
- **THEN** no older threshold draft survives a reload

### Requirement: Focus after navigation and saving

After a navigation within the settings, the app SHALL set focus to the heading (`h1`, `tabindex="-1"`) of the new screen. After saving a club, focus SHALL lie on the saved row; after saving the sync settings on the „Gespeichert“ line; after deleting on the undo action and after undoing on the restored row. Background renders (auto-sync, model download) MUST not move focus.

#### Scenario: Subpage focuses its heading

- **WHEN** the user opens the group unit and threshold from the index
- **THEN** `document.activeElement` is the heading „Einheit und Schwelle“

#### Scenario: Back focuses the index heading

- **WHEN** the user returns from a subpage to the index
- **THEN** `document.activeElement` is the heading „Einstellungen“

#### Scenario: Saving a club focuses the row

- **WHEN** the user creates or edits and saves a club
- **THEN** focus lies on the row button of the saved club

### Requirement: Threshold unit in label and hint

The app SHALL continue to store the absolute tolerance in `thresholdUnit` (semantics unchanged, `session-tolerance`). The visible label SHALL be named **„Toleranz“** and name the unit spelled out (e.g. „Toleranz (Meter)“, in percentage mode „(%)“). The hint SHALL explain in one sentence when a shot counts as a hit, then name the stored unit and give the equivalent in the active display unit rounded to at most one decimal place if this differs. The index summary SHALL state display unit and tolerance separately (e.g. „Yards · Toleranz 5 m“).

#### Scenario: Label and hint explain the stored unit

- **WHEN** the display unit is yards and unit and threshold is opened
- **THEN** the label reads „Toleranz (Meter)“, and the hint explains the hit concept, names meters as the stored unit as well as the equivalent in yards (5,5 yd)

#### Scenario: Percentage mode stays with percent

- **WHEN** the user chooses the percentage mode
- **THEN** the label reads „Toleranz (%)“, and the hint names the share of the target distance without a distance unit

#### Scenario: Index separates display unit and tolerance

- **WHEN** the user opens the index with display unit yards and absolute tolerance 5 m
- **THEN** the summary reads „Yards · Toleranz 5 m“

#### Scenario: Hit concept is explained

- **WHEN** the user opens the subpage „Einheit und Schwelle“
- **THEN** the hint contains a sentence saying that a shot counts as a hit when its deviation is at most the tolerance

### Requirement: Build stamp follows the built commit even without Git metadata

The build stamp (`__WEDGE_BUILD__`, shown as `#build-stamp`) SHALL arise from the following ranking: (1) `WEDGE_BUILD_STAMP` from the build environment, trimmed and taken over unchanged as the stamp; (2) otherwise `<kurzer Git-HEAD> <UTC-Build-Zeit>` from the checkout; (3) otherwise `unknown`. An empty `WEDGE_BUILD_STAMP` or one consisting only of spaces MUST be treated as „not set“. Thus the footer names the commit from which the image was built also in a container build whose context contains no `.git`.

A web image build without a stamp MUST abort before `npm run build` runs, unless `WEDGE_ALLOW_UNSTAMPED=1` explicitly permits the unstamped build. The abort message MUST name `scripts/docker-build.sh`, `WEDGE_ALLOW_UNSTAMPED` and the consequence: the footer shows „Build: unknown“, the image cannot be assigned to a commit, and outdated precaches can no longer be distinguished from the current build. `scripts/docker-build.sh` MUST export `WEDGE_ALLOW_UNSTAMPED=0` explicitly, warn without a git checkout and likewise abort, unless `WEDGE_ALLOW_UNSTAMPED=1` deliberately permits the build. The stamp format and the display in the footer („Build: <Stempel>“, ≥12 px, muted, additionally once in the console) remain unchanged.

#### Scenario: Build env wins against the Git fallback

- **WHEN** the build is executed with `WEDGE_BUILD_STAMP="deadbeef 2026-11-28T00:00:00Z"`
- **THEN** the built bundle contains exactly this stamp, and the footer shows „Build: deadbeef 2026-11-28T00:00:00Z“ – even if a different HEAD or no `.git` at all is present in the build context

#### Scenario: Without an env value the local Git fallback remains

- **WHEN** `npm run build` is executed without `WEDGE_BUILD_STAMP`
- **THEN** the stamp consists of the short HEAD of the checkout and the UTC build time

#### Scenario: Container build without a stamp is rejected

- **WHEN** a Docker build runs without `WEDGE_BUILD_STAMP` and without `WEDGE_ALLOW_UNSTAMPED=1` (context without `.git`)
- **THEN** the build aborts with exit 1 before `npm run build` produces the bundle, and the message names `sh scripts/docker-build.sh`, `WEDGE_ALLOW_UNSTAMPED=1` as well as „Build: unknown“ and the no longer distinguishable outdated precaches

#### Scenario: Container without stamp and without git stays „unknown“

- **WHEN** a Docker build runs without `WEDGE_BUILD_STAMP`, but with `WEDGE_ALLOW_UNSTAMPED=1` (context without `.git`)
- **THEN** the build does not abort, warns about the deliberately unstamped image, and the footer shows „Build: unknown <UTC-Build-Zeit>“

#### Scenario: Wrapper without git aborts without opt-in

- **WHEN** `sh scripts/docker-build.sh` runs in a checkout without git metadata and `WEDGE_ALLOW_UNSTAMPED` is not 1
- **THEN** the script warns that no stamp can be made and aborts, without calling `docker compose build`

### Requirement: Selection of the display language

The settings page SHALL offer a selection for the display language with the options "Deutsch" and "English" (labelled natively, independent of the currently active language). The selection SHALL show the active language immediately on switching (without a reload, without a confirmation button) and persist it. The index summary of the settings SHALL name the currently active display language.

#### Scenario: Choosing a language takes effect immediately

- **WHEN** the user changes the display language from "Deutsch" to "English" in the settings
- **THEN** the interface is English without a reload, and when returning to the settings index the summary shows "English"

#### Scenario: Native names stay constant

- **WHEN** the interface is English
- **THEN** the options of the language selection are still called "Deutsch" and "English"

### Requirement: Speech models section in the settings

The settings page SHALL show a „Sprachmodelle“ section with one row per voice model (native name plus language tag). Each row SHALL carry a status (not loaded / loading with progress / loaded with size) and one action: „Herunterladen“ or „Löschen“. Downloads SHALL be secondary, not green primary; both downloads are peers with no preferred model. Downloads and deletions happen exclusively via these actions; enabling voice input or starting a session MUST not download implicitly.

#### Scenario: Model status is visible

- **WHEN** the user opens the settings and only the German model is loaded
- **THEN** the English row shows „Herunterladen" and the German row shows „Geladen" with size and „Löschen"

#### Scenario: Download with progress

- **WHEN** the user triggers "Herunterladen" for a model
- **THEN** the row shows progress without blocking other screens, and „Geladen" after completion

#### Scenario: Deleting with the next use immediately

- **WHEN** the user deletes a loaded model and then starts a voice session
- **THEN** the app behaves as without loaded models of that model (error message with a link, provided no other model is loaded)

#### Scenario: Enabling voice input loads nothing

- **WHEN** the user enables the "Spracheingabe" switch but has no model loaded
- **THEN** the model list stays unchanged (no download), and the hint about the model list appears where recognition reports the error

#### Scenario: Both downloads are peer secondary actions

- **WHEN** the voice input screen is open with neither model loaded
- **THEN** both „Herunterladen“ buttons are secondary actions and no green primary action is visible on the screen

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

### Requirement: Responsive settings reflow at 320 px and 200 % text

All settings screens SHALL have no horizontal overflow (`scrollWidth <= clientWidth`) at 320×568 and at 390×844 with 200 % text (root 32 px). Index rows SHALL let label and summary wrap or stack instead of forcing no-wrap overflow, keeping the chevron inside the row. Unit title and voice model info MUST NOT be clipped. Reflow SHALL reuse existing layout patterns and `em`-based sizing/container queries, without a new pixel breakpoint or second column.

#### Scenario: Index has no horizontal overflow

- **WHEN** the settings index is shown at 320×568 or at 390×844 with root font size 32 px
- **THEN** `document.documentElement.scrollWidth` equals `clientWidth`, every row stays within the view port, and the chevron lies within its row's right boundary

#### Scenario: Index row stacks label and summary

- **WHEN** the settings index is shown at 320×568 or at 390×844 with root font size 32 px
- **THEN** label and summary wrap or stack instead of overflowing, the row's content stays inside the row, and all summaries remain readable

#### Scenario: All settings subpages avoid horizontal overflow

- **WHEN** the user opens clubs, unit and threshold, voice input, data and sync at 320×568 and at 390×844 with root font size 32 px
- **THEN** `document.documentElement.scrollWidth` equals `clientWidth` on each subpage

#### Scenario: Unit title and voice model info stay unclipped

- **WHEN** the unit screen and the voice screen are shown at 320×568 or at 390×844 with root font size 32 px
- **THEN** the title „Einheit und Schwelle“ is not cut off and each voice model row's name and status fit inside the screen without overflowing their row

### Requirement: Settings controls inherit typography and minimum height

Settings buttons, inputs, selects and textareas SHALL inherit the app font family (`system-ui` stack) and `line-height: 1.4` instead of browser defaults such as Arial. Every settings button, input, select and textarea SHALL have a hit area of at least 44 px height, including the borderless primary button and the model download buttons, so primary and secondary buttons have the same minimum height.

#### Scenario: Controls use the single system font family

- **WHEN** any settings screen with buttons, inputs or selects is rendered at 390 px
- **THEN** the computed `font-family` of every button, input and select matches the body font stack and its computed `line-height` is 1.4

#### Scenario: All settings controls are at least 44 px high

- **WHEN** the index, clubs, unit and threshold, voice input, data and sync screens are rendered at 390 px
- **THEN** every visible button, input and select has a bounding box height of at least 44 px, including borderless primary buttons and the „Herunterladen“ buttons

### Requirement: One primary action on non-sync settings screens

Settings screens other than sync/account SHALL show at most one visible green primary action (`.btn-primary`). On the voice input screen the two model downloads are secondary, so no primary action is shown. On the empty clubs screen exactly one „+ Hinzufügen“ action exists (the empty-state CTA). The sync/account screen keeps its existing action structure in this change; its structural one-primary action and progressive disclosure are governed separately.

#### Scenario: Voice screen has no green primary action

- **WHEN** the voice input screen is rendered with downloadable and/or loaded models
- **THEN** at most one `.btn-primary` is visible, and with two downloadable models zero `.btn-primary` buttons are visible

#### Scenario: Empty bag has exactly one add action

- **WHEN** the clubs screen is rendered without clubs
- **THEN** exactly one visible button with the label „+ Hinzufügen“ exists (the empty-state CTA) and the header shows no second add action

#### Scenario: Non-sync settings screens stay within one primary action

- **WHEN** the index, clubs, unit and threshold, voice input and data screens are rendered at 390 px
- **THEN** each visible view contains at most one `.btn-primary`

#### Scenario: Sync action structure is not part of this requirement

- **WHEN** the sync screen is rendered
- **THEN** its controls inherit the shared control typography, focus and 44 px rules, while its action count and disclosure structure stay unchanged until the sync-disclosure change

### Requirement: Form field grouping

Form labels SHALL visually belong to their own control. On the unit and threshold screen and on the sync screen (including the account credential fields), label and control SHALL be wrapped in a field group with a 6 px gap between label and control, and consecutive fields SHALL be separated by 16–20 px instead of 12 px. Hints and errors SHALL stay with their field.

#### Scenario: Unit screen groups labels with their controls

- **WHEN** the unit and threshold screen is rendered at 390 px
- **THEN** each label sits 6 px (±1 px) above its own select or input, and the vertical gap from a field control (or its hint) to the next field label is at least 16 px

#### Scenario: Sync screen groups labels with their controls

- **WHEN** the sync screen is rendered at 390 px with server URL, storage mode, retention and credential fields
- **THEN** each label sits 6 px (±1 px) above its own control and consecutive fields are separated by at least 16 px

### Requirement: Loading status and progress follow the dark design system

While a speech model downloads, the loading status line SHALL use Sight Green (`#4ade80`) on the dark surface with a contrast ratio of at least 4.5:1, never the dark Floodlit Green accent as text on dark. The document SHALL declare `color-scheme: dark` on the root and via `<meta name="color-scheme">`. The `<progress>` element SHALL be presented dark with a Sight-Green fill (no bright default blue/white system bar), or be accompanied by the textual percentage plus a thin Sight-Green bar.

#### Scenario: Loading status is readable in Sight Green

- **WHEN** a model download reports progress on the voice input screen
- **THEN** the computed color of the loading status text is Sight Green (`rgb(74, 222, 128)`) and its contrast against the row surface is at least 4.5:1

#### Scenario: Color scheme is dark at root and meta

- **WHEN** the app shell is loaded
- **THEN** the root element computes `color-scheme: dark` and the document contains `<meta name="color-scheme" content="dark">`

#### Scenario: Progress bar uses dark system styling with Sight Green

- **WHEN** a model row shows download progress
- **THEN** the progress element computes a dark color scheme and a Sight-Green accent/fill, and the percentage remains readable as text

### Requirement: Focus-visible style for settings controls

Settings controls (buttons, inputs, selects, textareas and switches) SHALL show a custom visible focus indicator instead of the browser default: a 2 px solid Sight Green (`#4ade80`) outline with a 2 px offset. The indicator SHALL be visible when keyboard focus reaches a control, including the toggle switch.

#### Scenario: Keyboard focus draws the Sight-Green outline

- **WHEN** a user tabs through buttons, inputs, selects and switches on settings screens
- **THEN** the focused control matches `:focus-visible` and computes a solid 2 px outline in Sight Green with a 2 px offset

### Requirement: Focus after voice model download failure

When a speech model download fails, the app SHALL announce the failure through the `role="alert"` error banner and move focus to that error message/banner instead of leaving focus on `BODY`. The error text SHALL remain the English message from `errors.json`, while surrounding labels and buttons stay localized.

#### Scenario: Failed download focuses the error banner

- **WHEN** the user starts a speech model download and the download fails
- **THEN** the `role="alert"` error banner shows the English download error from `errors.json`, and `document.activeElement` is the error banner (or its message), not `BODY`

#### Scenario: Model row returns to the retry state after failure

- **WHEN** the speech model download fails
- **THEN** the model row shows „Nicht geladen“ with the secondary „Herunterladen“ action again, and no partial model is marked as loaded
