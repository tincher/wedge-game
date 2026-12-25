# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
