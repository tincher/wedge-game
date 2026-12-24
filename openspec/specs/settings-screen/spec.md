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

The app SHALL validate the failure threshold per mode before it reaches `settingsRepo`: absolute an integer > 0, percentage a decimal > 0; empty, 0 or invalid values MUST never persist. Invalid input stays in the field, shows an English inline error from `errors.json` (identical in both UI languages, no German error copy in `de.json`/`en.json`), sets `aria-invalid` and keeps focus; surrounding labels stay localized. While invalid, no autosave occurs. `session-tolerance` semantics are unchanged.

#### Scenario: Empty or 0 threshold is retained and not saved

- **WHEN** the failure threshold is empty or 0
- **THEN** the input is retained, an English inline error stands at the field (e.g. „The tolerance must be greater than 0.“), aria-invalid is set and focus lies in the field, while the field label stays German

#### Scenario: Non-integer absolute threshold is rejected

- **WHEN** the user enters a non-integer value in absolute mode
- **THEN** the app shows an English inline error (e.g. „The absolute tolerance must be a whole number.“), sets aria-invalid and does not save the value, while the field label stays German

#### Scenario: Percentage threshold allows decimal values

- **WHEN** the user enters 7.5 in percentage mode
- **THEN** the value is saved, without an error message

#### Scenario: Same English error text in both UI languages

- **WHEN** the same invalid threshold is entered once in the German and once in the English UI
- **THEN** the displayed inline error text is identical and English, while the surrounding labels follow the active UI language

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

- **WHEN** the user opens the group unit and tolerance from the index
- **THEN** `document.activeElement` is the heading „Einheit und Toleranz“

#### Scenario: Back focuses the index heading

- **WHEN** the user returns from a subpage to the index
- **THEN** `document.activeElement` is the heading „Einstellungen“

#### Scenario: Saving a club focuses the row

- **WHEN** the user creates or edits and saves a club
- **THEN** focus lies on the row button of the saved club

### Requirement: Threshold unit in label and hint

The app SHALL continue to store the absolute tolerance in `thresholdUnit` (semantics unchanged, `session-tolerance`). The visible label SHALL be named **„Toleranz“** and name the unit spelled out (e.g. „Toleranz (Meter)“, in percentage mode „(%)“). The hint SHALL explain in one sentence when a shot counts as a hit, then name the stored unit and give the equivalent in the active display unit rounded to at most one decimal place if this differs. The index summary SHALL state display unit and tolerance separately (e.g. „Yards · Toleranz 5 m“).

#### Scenario: Label and hint explain the stored unit

- **WHEN** the display unit is yards and the unit and tolerance subpage is opened
- **THEN** the label reads „Toleranz (Yards)“, and the hint explains the hit concept, names yards as the stored unit as well as the equivalent in the active display unit if this differs

#### Scenario: Percentage mode stays with percent

- **WHEN** the user chooses the percentage mode
- **THEN** the label reads „Toleranz (%)“, and the hint names the share of the target distance without a distance unit

#### Scenario: Index separates display unit and tolerance

- **WHEN** the user opens the index with display unit yards and absolute tolerance 5 m
- **THEN** the summary reads „Yards · Toleranz 5 m“

#### Scenario: Hit concept is explained

- **WHEN** the user opens the subpage „Einheit und Toleranz“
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

The settings page SHALL show a „Sprachmodelle“ section with one row per voice model, named only by its endonym without a locale code or language tag. Each row SHALL carry a status (not loaded / loading with progress / loaded with size) and one action: „Herunterladen“ or „Löschen“. Downloads SHALL be secondary, not green primary; both downloads are peers. Only these actions download or delete; enabling voice or starting a session MUST not download implicitly.

#### Scenario: Model status is visible

- **WHEN** the user opens the settings and only the German model is loaded
- **THEN** the English row shows „Herunterladen" and the German row shows „Geladen" with size and „Löschen"

#### Scenario: Model rows show endonyms without locale code

- **WHEN** the user opens the voice settings in the German or English UI
- **THEN** the German row names the language „Deutsch" and the English row names it „English", with no „DE", „EN", „de" or „en" tag and no `.voice-model-code` element in the row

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

- **WHEN** the user opens clubs, unit and tolerance, voice input, data and sync at 320×568 and at 390×844 with root font size 32 px
- **THEN** `document.documentElement.scrollWidth` equals `clientWidth` on each subpage

#### Scenario: Unit title and voice model info stay unclipped

- **WHEN** the unit screen and the voice screen are shown at 320×568 or at 390×844 with root font size 32 px
- **THEN** the title „Einheit und Toleranz“ is not cut off and each voice model row's name and status fit inside the screen without overflowing their row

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

### Requirement: Consistent tolerance terminology in the settings

In the settings area the configurable hit tolerance SHALL be named uniformly **„Toleranz“** in German and **„Tolerance“** in English: index row and subpage title „Einheit und Toleranz“ / "Unit and tolerance", mode selector „Toleranz-Modus“ / "Tolerance mode", value label „Toleranz (<unit>)“ / "Tolerance (<unit>)", index summary „Toleranz <value>“ / "Tolerance <value>". Stored fields, modes and `session-tolerance` semantics MUST stay unchanged.

#### Scenario: German settings use Toleranz consistently

- **WHEN** the user opens the settings index and the unit and tolerance subpage in the German UI
- **THEN** the index row and subpage title read „Einheit und Toleranz“, the mode label reads „Toleranz-Modus“, the value label reads „Toleranz (Yards)“, and „Schwellen-Modus“ appears nowhere on the subpage

#### Scenario: English settings use Tolerance consistently

- **WHEN** the user opens the settings index and the unit and tolerance subpage in the English UI
- **THEN** the index row and subpage title read "Unit and tolerance", the mode label reads "Tolerance mode", the value label reads "Tolerance (Yards)", and "Threshold mode" appears nowhere on the subpage

#### Scenario: Renaming keeps the stored semantics

- **WHEN** the user changes the tolerance mode or value on the subpage
- **THEN** the stored `thresholdMode`, `threshold` and `thresholdUnit` values and the session tolerance semantics behave exactly as before

### Requirement: Sync settings copy explains credentials without jargon

On the sync subpage, user-facing copy SHALL avoid unexplained jargon without changing auth or storage semantics: the single-mode credential, its placeholder, the minimal storage option and the auth-mode status lines SHALL use plain language that explains where the secret comes from, what minimal storage removes and whether the server uses accounts, in German and English alike.

#### Scenario: German sync copy is understandable

- **WHEN** the user opens the sync subpage in the German UI, expands „Erweitert“ and enables sync first with an unknown auth mode and then with a discovered single mode
- **THEN** the credential label reads „Server-Geheimnis (Shared Secret)“, the placeholder reads „Geheimnis aus der Server-Konfiguration“, the minimal storage option reads „Minimal lokal (alte synchronisierte Sessions entfernen)“, and the neutral status reads „Noch unbekannt, ob dieser Server Konten nutzt – das wird beim Verbinden geprüft.“; „Bearer-Secret“, „synced“ and „Anmeldeart“ appear nowhere

#### Scenario: English sync copy is understandable

- **WHEN** the user opens the sync subpage in the English UI, expands the sync disclosure and enables sync first with an unknown auth mode and then with a discovered single mode
- **THEN** the credential label reads "Server secret (shared secret)", the placeholder reads "Secret from the server configuration", the minimal storage option reads "Minimal local (remove old synchronized sessions)", and the neutral status reads "Not known yet whether this server uses accounts – it is checked on connect."; "bearer secret", "old synced sessions" and "sign-in method" appear nowhere

#### Scenario: Sync disclosure and step labels stay unchanged

- **WHEN** the sync subpage is opened with sync off and then with sync enabled in the German or English UI
- **THEN** the disclosure label introduced by the sync disclosure („Erweitert“ in German) and the step labels remain unchanged; this change only rewrites the existing credential, storage, hint and auth-mode status copy

#### Scenario: Unreachable and offline statuses avoid the term Anmeldeart

- **WHEN** the auth-mode probe fails or the device is offline while the mode is unknown
- **THEN** the status says the server is not reachable or offline and that whether it uses accounts is checked on the next attempt, without „Anmeldeart“ / "sign-in method"

#### Scenario: Copy change keeps auth and storage semantics

- **WHEN** the user saves the sync settings in single mode or switches the storage mode
- **THEN** the same `serverUrl`, `syncSecret`, `storageMode` and `retentionDays` values are persisted and the same credential and retention behavior applies as before
