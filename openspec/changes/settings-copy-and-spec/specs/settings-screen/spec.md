# Spec Delta

## MODIFIED Requirements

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

### Requirement: Speech models section in the settings

The settings page SHALL show a „Sprachmodelle“ section with one row per voice model, named by its endonym ("Deutsch", "English") without a locale code or language tag. Each row SHALL carry a status (not loaded / loading with progress / loaded with size) and one action: „Herunterladen“ or „Löschen“. Downloads SHALL be secondary, not green primary; both downloads are peers with no preferred model. Only these actions download or delete; enabling voice or starting a session MUST not download implicitly.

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

## ADDED Requirements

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
