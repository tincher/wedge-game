# app-startup Specification

## Purpose
Ensures that the app shows something honest from the very first moment – a loading line, an understandable error message instead of an empty area – and that startup does not load more code than the visible screen needs.

## Requirements

### Requirement: Visible content before the first render

The app SHALL deliver visible content before the app module runs: a status line and a short loading line („Wird geladen …“) inside the app container. This content SHALL come from the delivered HTML and MUST NOT depend on JavaScript. As soon as the first screen is rendered, the boot display SHALL be fully replaced; flickering or duplicated content MUST not occur.

#### Scenario: Cold start shows a loading line immediately

- **WHEN** the app is loaded and the app module has not yet run
- **THEN** the app container shows a loading line and the status line, not an empty area

#### Scenario: Boot display disappears with the first screen

- **WHEN** `initApp` has rendered the setup
- **THEN** the boot display is no longer in the DOM and the setup is fully visible

#### Scenario: Without JavaScript the explanation remains

- **WHEN** JavaScript is disabled
- **THEN** the page still explains that Wedge Game requires JavaScript

### Requirement: A failed start is explained

If the first render does not happen, the app SHALL, after a fixed waiting time (about 10 s), replace the loading line with an understandable error message and offer an action „Erneut laden“. If `initApp` fails with an error, the app SHALL render a styled error surface with a German cause line, a German action line and the same action. The error surface MUST not show the technical error text (`error.message`) as the primary text; it SHALL appear exclusively behind a disclosure „Technische Details“ as text (not as markup). The error surface MUST NOT leave a permanent loading indicator behind.

The cause line SHALL classify the error into exactly one of these classes:

- missing or blocked IndexedDB storage: „Der Speicher der App ist nicht verfügbar.“ with the action line „Schließe den Privatmodus oder gib Speicher frei und lade die App neu.“
- `QuotaExceededError`: „Der Gerätespeicher ist voll.“ with the action line „Gib Speicher frei und lade die App neu.“
- any other cause: „Ein unerwarteter Fehler ist aufgetreten.“ with the action line „Lade die App neu. Bleibt der Fehler, öffne Wedge Game außerhalb des Privatmodus.“

The heading „Die App konnte nicht gestartet werden.“ and the action „Erneut laden“ remain unchanged in all three classes.

#### Scenario: A missing start shows retry

- **WHEN** the app module is not loaded or not executed and 10 s pass
- **THEN** „Die App konnte nicht geladen werden.“ with an action „Erneut laden“ is on the screen

#### Scenario: A start error is shown as a surface

- **WHEN** `initApp` rejects with an error
- **THEN** an error surface appears with a German cause line, a German action line and „Erneut laden“, and no error text is interpreted as markup

#### Scenario: A successful start resets the watchdog

- **WHEN** the first screen was rendered successfully
- **THEN** the watchdog no longer triggers an error message, even if it fires later

#### Scenario: Missing storage names private mode

- **WHEN** `window.indexedDB` is missing or the database rejects with a blocked storage error
- **THEN** the error surface shows „Der Speicher der App ist nicht verfügbar.“ and „Schließe den Privatmodus oder gib Speicher frei und lade die App neu.“

#### Scenario: Full storage names freeing up space

- **WHEN** startup rejects with a `QuotaExceededError`
- **THEN** the error surface shows „Der Gerätespeicher ist voll.“ and „Gib Speicher frei und lade die App neu.“

#### Scenario: Unknown error stays German

- **WHEN** startup rejects with an error without a known class
- **THEN** the error surface shows „Ein unerwarteter Fehler ist aufgetreten.“, and the raw error text appears only after opening „Technische Details“

#### Scenario: Raw error text is never the primary line

- **WHEN** the error surface is rendered for an error with an English `error.message`
- **THEN** the visible cause line contains no English engine text, and `details` with the summary „Technische Details“ contains the message as a text node

### Requirement: Status line names no technical state

The status line SHALL, in all states, make a statement about the app, not about its initialization: ready „Offline-fähig“, offline „Offline – App funktioniert lokal weiter“, preparing „Wird vorbereitet …“, after failed setup „Offline-Modus konnte nicht eingerichtet werden.“. It SHALL keep `role="status"` with `aria-live="polite"`, persist as a single node across renders and screen changes, and update its states without a full rebuild.

The preparing state MUST be time-limited. A rejected service worker registration or a rejected `navigator.serviceWorker.ready` promise SHALL switch to the error state immediately. Without an active, installing or waiting registration, the status line SHALL switch to the error state after 15 s. If an installing or waiting registration exists, „Wird vorbereitet …“ SHALL remain and the check SHALL be scheduled again. The error state SHALL show the hint „Die App funktioniert weiter, ist aber nicht offline verfügbar.“ and the action „Erneut versuchen“; the action resets the status line to „Wird vorbereitet …“ and restarts the registration. When a worker becomes active, the status line SHALL show „Offline-fähig“ again.

#### Scenario: Preparing does not sound technical

- **WHEN** the app is online but the service worker is not yet ready
- **THEN** the status reads „Wird vorbereitet …“ and not „Initialisieren …“

#### Scenario: Offline state stays unchanged

- **WHEN** the device goes offline
- **THEN** the status still reads „Offline – App funktioniert lokal weiter“ and is updated without a full render

#### Scenario: Rejected registration ends in the error state

- **WHEN** the service worker registration rejects
- **THEN** the status line shows „Offline-Modus konnte nicht eingerichtet werden.“, the hint „Die App funktioniert weiter, ist aber nicht offline verfügbar.“ and „Erneut versuchen“, instead of permanently showing „Wird vorbereitet …“

#### Scenario: Hanging registration ends after 15 s

- **WHEN** online no registration is active, installing or waiting and 15 s pass
- **THEN** the status line switches to the error state

#### Scenario: Ongoing installation stays in preparing

- **WHEN** an installing or waiting registration exists after 15 s
- **THEN** „Wird vorbereitet …“ remains, and the status line reports no error

#### Scenario: Retry attempts setup again

- **WHEN** the error state is visible and „Erneut versuchen“ is clicked
- **THEN** the status line shows „Wird vorbereitet …“ again, and the registration is started again

#### Scenario: An active worker replaces the error state

- **WHEN** a worker becomes active after the error state
- **THEN** the status line shows „Offline-fähig“

### Requirement: Startup weight follows visible need

Without voice input enabled, the setup screen SHALL request neither the ASR/Vosk code bundle nor the language model. The voice stack SHALL be loaded only when voice input is enabled or a session starts with voice enabled. Enabling voice SHALL load the stack and still start the model download only after an explicit request. Warming up the stack MUST not delay the TTS announcement at session start; the announcement runs before waiting for the stack.

#### Scenario: Setup does not load Vosk

- **WHEN** the app is opened at `/` with voice input disabled
- **THEN** no requests to the `vosk-browser` bundle and no request to the model file occur

#### Scenario: Enabling loads the stack

- **WHEN** the user enables voice input in the settings
- **THEN** the voice stack is loaded, the model download starts only after consent, and progress remains visible

#### Scenario: Announcement stays in the user gesture

- **WHEN** the user starts a session with voice enabled
- **THEN** the target announcement begins before waiting for the voice stack to load, and recording starts afterwards

### Requirement: Boot error is an actionable surface

After the waiting time expires, the boot watchdog SHALL replace the loading state with a full-surface error surface, not with a status line: a heading „Die App konnte nicht geladen werden.“, a cause line „Die App wurde nicht rechtzeitig geladen. Prüfe deine Verbindung und lade neu.“, a disclosure „Details“ with connection state and attempt count, and the primary action „Erneut laden“. The action MUST be fully visible at 320×568 and 390×844 and lie in the lower third of the surface.

Every click on „Erneut laden“ SHALL increment an attempt counter in `sessionStorage`. From the second failure on, the cause line SHALL escalate: „Auch nach dem Neuladen wurde die App nicht geladen. Öffne sie mit Internetverbindung, damit sie sich speichern kann, und lade danach neu.“ After a successful start (`wedge:booted`), the counter SHALL be cleared.

Error surfaces SHALL keep their action at least 16 px above the home indicator. To that end, the bottom edge SHALL be `calc(16px + var(--safe-bottom))`, where `--safe-bottom` refers to `env(safe-area-inset-bottom, 0px)`. This applies equally to the watchdog surface and the start error surface from `main.js`.

#### Scenario: Watchdog becomes an error surface

- **WHEN** the app module never renders and the waiting time expires
- **THEN** `#boot` shows a heading „Die App konnte nicht geladen werden.“, the cause line, „Details“ and the button „Erneut laden“, and the loading line „Wird geladen …“ has disappeared

#### Scenario: Action lies in the lower third at 320 px

- **WHEN** the watchdog error surface is rendered at 320×568
- **THEN** the top edge of the button „Erneut laden“ lies below 378 px and the button is fully inside the viewport

#### Scenario: Second failure escalates

- **WHEN** the watchdog surface appears, the user clicks „Erneut laden“ and the app does not render again
- **THEN** the cause line reads „Auch nach dem Neuladen wurde die App nicht geladen. Öffne sie mit Internetverbindung, damit sie sich speichern kann, und lade danach neu.“

#### Scenario: Successful start clears the attempt counter

- **WHEN** the app renders successfully after one or more watchdog failures
- **THEN** the `sessionStorage` entry for the attempt count is removed, and a later failure starts again with the base explanation

#### Scenario: Safe area keeps the action clear

- **WHEN** `--safe-bottom` is set to 34 px and an error surface is rendered at 390×844
- **THEN** the button „Erneut laden“ ends at least 50 px above the viewport bottom edge, on both the watchdog surface and the start error surface

### Requirement: Sync error is a calm, dismissible notice

A sync-only error SHALL appear as a notice on the 16-px grid, not edge to edge across the full viewport width. It SHALL use the neutral surface with a `--warning` accent; the danger surface stays reserved for errors that affect data access. The notice SHALL carry `role="alert"`, show the message „Sync abgelehnt: Server-URL und Secret prüfen. Daten bleiben lokal.“, not carry the HTTP code in the message text, and offer the actions „Erneut synchronisieren“ and „Schließen“. „Erneut synchronisieren“ SHALL trigger a sync; „Schließen“ SHALL only hide the currently displayed message. A new sync error SHALL appear again after closing.

#### Scenario: Sync error sits on the grid and is not red

- **WHEN** a sync rejects with 401 and the setup screen is rendered
- **THEN** the notice has at least 16 px distance to the viewport edge on the left and right and does not use the danger background color

#### Scenario: Message leads with the action

- **WHEN** the sync notice appears
- **THEN** its text reads „Sync abgelehnt: Server-URL und Secret prüfen. Daten bleiben lokal.“, and it contains neither „401“ nor an English error message

#### Scenario: Closing removes the notice

- **WHEN** the sync notice is visible and „Schließen“ is clicked
- **THEN** the notice is no longer in the DOM, and the rest of the page stays unchanged

#### Scenario: A new error appears again after closing

- **WHEN** the notice was closed and another sync rejects with 401
- **THEN** the notice appears again with the same message

#### Scenario: Sync again starts a sync

- **WHEN** the sync notice is visible and „Erneut synchronisieren“ is clicked
- **THEN** exactly one further `POST /api/sync` goes to the configured server

#### Scenario: Data error stays a danger surface

- **WHEN** a data/load error (not sync) appears as a banner
- **THEN** the banner keeps the danger background color and is not styled as a sync notice

### Requirement: Live regions announce only real changes

Status line and error banner SHALL not be recreated on a render or screen change without a state change. The status line MUST remain the same DOM node across navigation; its text SHALL be written only when the state changes. The error banner SHALL persist when the message is unchanged and not be replaced; `role="alert"` SHALL apply only to a newly inserted message. An unchanged status line MUST not be announced again on a screen change.

#### Scenario: Status line survives the screen change

- **WHEN** the app navigates from setup to settings and back
- **THEN** `document.querySelector('.status-bar')` is the same node as before the navigation

#### Scenario: Unchanged state is not announced again

- **WHEN** the status line shows „Offline-fähig“ and a screen change without status change is rendered
- **THEN** the status line's text node does not change

#### Scenario: A new error is announced

- **WHEN** a new sync error arrives
- **THEN** the notice is newly inserted into the DOM with `role="alert"`

#### Scenario: The same error is not announced again on a render

- **WHEN** the same sync error is already displayed and an unrelated render runs
- **THEN** the same banner node stays in the DOM, and no second `role="alert"` node is inserted

### Requirement: Boot texts follow the browser language

All static texts of the boot phase (loading line, action labels, `noscript` hint) SHALL appear in German or English, determined by the browser language (`de*` → German, otherwise English); the decision MUST be possible without network access and without a loaded app module. Error and diagnostic texts of the boot error surface (heading, cause, escalation, detail line, technical details) SHALL, by contrast, be English regardless of the browser language and come from the same English source as the app errors (see `internationalization`). Once the app has rendered, the boot text language SHALL follow the active UI language. The `lang` attribute of the delivered HTML SHALL match the detected language before the first app render.

#### Scenario: English browser shows an English loading line

- **WHEN** the app is loaded with browser language `en-US` and the app module has not run yet
- **THEN** the boot display shows its loading line in English, and the document carries `lang="en"`

#### Scenario: German browser unchanged

- **WHEN** the app is loaded with browser language `de-DE`
- **THEN** the boot display shows „Wird geladen …" as before

#### Scenario: Without JavaScript the bilingual explanation remains

- **WHEN** JavaScript is disabled
- **THEN** the `noscript` page explains in German and English that Wedge Game requires JavaScript

#### Scenario: Watchdog errors are always English

- **WHEN** the boot watchdog shows the error surface after a timeout, regardless of whether the browser language is German or English
- **THEN** the heading, explanation and detail line of the error surface are English, while the loading line follows the browser language and the "Erneut laden" action stays localized; raw error text remains exclusively in the details area
