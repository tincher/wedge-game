# App Startup Specification

## MODIFIED Requirements

### Requirement: A failed start is explained

If the first render does not happen, after a fixed wait (about 10 s) the app SHALL replace the loading line with an understandable error message and offer an action „Erneut laden“. If `initApp` fails with an error, the app SHALL render a styled error surface with a German cause line, a German action line and the same action. The error surface MUST not show the technical error text (`error.message`) as primary text; it SHALL stand exclusively behind a disclosure „Technische Details“ as text (not as markup). The error surface MUST NOT leave a permanent loading indicator.

The cause line SHALL classify the error into exactly one of these classes:

- missing or blocked IndexedDB storage: „Der Speicher der App ist nicht verfügbar.“ with the action line „Schließe den Privatmodus oder gib Speicher frei und lade die App neu.“
- `QuotaExceededError`: „Der Gerätespeicher ist voll.“ with the action line „Gib Speicher frei und lade die App neu.“
- any other cause: „Ein unerwarteter Fehler ist aufgetreten.“ with the action line „Lade die App neu. Bleibt der Fehler, öffne Wedge Game außerhalb des Privatmodus.“

The heading „Die App konnte nicht gestartet werden.“ and the action „Erneut laden“ stay unchanged in all three classes.

#### Scenario: Missing start shows retry

- **WHEN** the app module is not loaded or not executed and 10 s pass
- **THEN** „Die App konnte nicht geladen werden.“ with an action „Erneut laden“ stands on the screen

#### Scenario: Start error is shown as a surface

- **WHEN** `initApp` rejects with an error
- **THEN** an error surface appears with a German cause line, a German action line and „Erneut laden“, and no error text is interpreted as markup

#### Scenario: Successful start resets the watchdog

- **WHEN** the first screen has been rendered successfully
- **THEN** the watchdog no longer triggers an error message, even if it fires later

#### Scenario: Missing storage names private mode

- **WHEN** `window.indexedDB` is missing or the database rejects with a blocked storage error
- **THEN** the error surface shows „Der Speicher der App ist nicht verfügbar.“ and „Schließe den Privatmodus oder gib Speicher frei und lade die App neu.“

#### Scenario: Full storage names freeing up

- **WHEN** the start rejects with a `QuotaExceededError`
- **THEN** the error surface shows „Der Gerätespeicher ist voll.“ and „Gib Speicher frei und lade die App neu.“

#### Scenario: Unknown error stays German

- **WHEN** the start rejects with an error without a known class
- **THEN** the error surface shows „Ein unerwarteter Fehler ist aufgetreten.“, and the raw error text only appears after opening „Technische Details“

#### Scenario: Raw error text is never the primary line

- **WHEN** the error surface is rendered for an error with an English `error.message`
- **THEN** the visible cause line contains no English engine text, and `details` with the summary „Technische Details“ contains the message as a text node

### Requirement: Status line names no technical state

In all states the status line SHALL make a statement about the app, not about its initialization: ready „Offline-fähig“, offline „Offline – App funktioniert lokal weiter“, preparing „Wird vorbereitet …“, after failed setup „Offline-Modus konnte nicht eingerichtet werden.“. It SHALL keep `role="status"` with `aria-live="polite"`, persist as a single node across renders and screen changes and update its states without a complete rebuild.

The preparation state MUST be time-limited. A rejected service worker registration or a rejected `navigator.serviceWorker.ready` promise SHALL switch to the error state immediately. Without an active, installing or waiting registration, the status line SHALL switch to the error state after 15 s. If an installing or waiting registration exists, „Wird vorbereitet …“ SHALL persist and the check SHALL be scheduled again. The error state SHALL show the notice „Die App funktioniert weiter, ist aber nicht offline verfügbar.“ and the action „Erneut versuchen“; the action resets the status line to „Wird vorbereitet …“ and starts the registration again. If a worker becomes active, the status line SHALL show „Offline-fähig“ again.

#### Scenario: Preparation does not sound technical

- **WHEN** the app is online but the service worker is not yet ready
- **THEN** the status reads „Wird vorbereitet …“ and not „Initialisieren …“

#### Scenario: Offline state stays unchanged

- **WHEN** the device goes offline
- **THEN** the status still reads „Offline – App funktioniert lokal weiter“ and is updated without a full render

#### Scenario: Rejected registration ends in the error state

- **WHEN** the service worker registration rejects
- **THEN** the status line shows „Offline-Modus konnte nicht eingerichtet werden.“, the notice „Die App funktioniert weiter, ist aber nicht offline verfügbar.“ and „Erneut versuchen“, instead of permanently showing „Wird vorbereitet …“

#### Scenario: Hanging registration ends after 15 s

- **WHEN** no registration is active, installing or waiting while online and 15 s pass
- **THEN** the status line switches to the error state

#### Scenario: Running installation stays in preparation

- **WHEN** an installing or waiting registration exists after 15 s
- **THEN** „Wird vorbereitet …“ persists, and the status line reports no error

#### Scenario: Retry attempts the setup again

- **WHEN** the error state is visible and „Erneut versuchen“ is clicked
- **THEN** the status line shows „Wird vorbereitet …“ again, and the registration is started again

#### Scenario: Active worker replaces the error state

- **WHEN** a worker becomes active after the error state
- **THEN** the status line shows „Offline-fähig“

## ADDED Requirements

### Requirement: Boot failure is an actionable surface

After the wait expires, the boot watchdog SHALL replace the loading state with a full-surface error surface, not with a status line: a heading „Die App konnte nicht geladen werden.“, a cause line „Die App wurde nicht rechtzeitig geladen. Prüfe deine Verbindung und lade neu.“, a disclosure „Details“ with connection state and attempt number as well as the primary action „Erneut laden“. At 320×568 and 390×844 the action MUST be fully visible and lie in the lower third of the surface.

Every click on „Erneut laden“ SHALL increment an attempt counter in `sessionStorage`. From the second failure on, the cause line SHALL escalate: „Auch nach dem Neuladen wurde die App nicht geladen. Öffne sie mit Internetverbindung, damit sie sich speichern kann, und lade danach neu.“ After a successful start (`wedge:booted`), the counter SHALL be cleared.

Error surfaces SHALL keep their action at least 16 px above the home indicator. For this, the lower edge SHALL be `calc(16px + var(--safe-bottom))`, where `--safe-bottom` refers to `env(safe-area-inset-bottom, 0px)`. This applies equally to the watchdog surface and the start error surface from `main.js`.

#### Scenario: Watchdog becomes an error surface

- **WHEN** the app module never renders and the wait expires
- **THEN** `#boot` shows a heading „Die App konnte nicht geladen werden.“, the cause line, „Details“ and the button „Erneut laden“, and the loading line „Wird geladen …“ has disappeared

#### Scenario: Action lies in the lower third at 320 px

- **WHEN** the watchdog error surface is rendered at 320×568
- **THEN** the top edge of the button „Erneut laden“ lies below 378 px and the button is fully within the viewport

#### Scenario: Second failure escalates

- **WHEN** the watchdog surface appears, the user clicks „Erneut laden“ and the app does not render again
- **THEN** the cause line reads „Auch nach dem Neuladen wurde die App nicht geladen. Öffne sie mit Internetverbindung, damit sie sich speichern kann, und lade danach neu.“

#### Scenario: Successful start clears the attempt counter

- **WHEN** the app renders successfully after one or more watchdog failures
- **THEN** the `sessionStorage` entry for the attempt number is removed, and a later failure starts again with the base explanation

#### Scenario: Safe area keeps the action clear

- **WHEN** `--safe-bottom` is set to 34 px and an error surface is rendered at 390×844
- **THEN** the button „Erneut laden“ ends at least 50 px above the viewport lower edge, on the watchdog and on the start error surface

### Requirement: Sync failure is a quiet, dismissible notice

A pure sync error SHALL appear as a notice in the 16-px grid, not edge-to-edge across the full viewport width. It SHALL use the neutral surface with a `--warning` accent; the danger surface stays reserved for errors that affect data access. The notice SHALL carry `role="alert"`, show the message „Sync abgelehnt: Server-URL und Secret prüfen. Daten bleiben lokal.“, not carry the HTTP code in the message text and offer the actions „Erneut synchronisieren“ as well as „Schließen“. „Erneut synchronisieren“ SHALL trigger a sync; „Schließen“ SHALL only hide the currently displayed message. A new sync error SHALL appear again after dismissal.

#### Scenario: Sync error sits in the grid and is not red

- **WHEN** a sync rejects with 401 and the setup screen is rendered
- **THEN** the notice has at least 16 px spacing to the viewport edge on the left and right and does not use the danger background color

#### Scenario: Message leads with the action

- **WHEN** the sync notice appears
- **THEN** its text reads „Sync abgelehnt: Server-URL und Secret prüfen. Daten bleiben lokal.“, and it contains neither „401“ nor an English error message

#### Scenario: Dismiss removes the notice

- **WHEN** the sync notice is visible and „Schließen“ is clicked
- **THEN** the notice is no longer in the DOM, and the rest of the page stays unchanged

#### Scenario: New error appears again after dismissal

- **WHEN** the notice was dismissed and another sync rejects with 401
- **THEN** the notice appears again with the same message

#### Scenario: Resync starts a sync

- **WHEN** the sync notice is visible and „Erneut synchronisieren“ is clicked
- **THEN** exactly one more `POST /api/sync` goes to the configured server

#### Scenario: Data error remains a danger surface

- **WHEN** a data/load error (not sync) appears as a banner
- **THEN** the banner keeps the danger background color and is not styled as a sync notice

### Requirement: Live regions report only real changes

On a render or screen change without a state change, status line and error banner SHALL not be created again. The status line MUST remain the same DOM node across navigation; its text SHALL only be written when the state changes. With an unchanged message, the error banner SHALL stay and not be replaced; `role="alert"` SHALL only apply to a newly inserted message. An unchanged status line MUST not be announced again on a screen change.

#### Scenario: Status line survives the screen change

- **WHEN** the app navigates from the setup into the settings and back
- **THEN** `document.querySelector('.status-bar')` is the same node as before the navigation

#### Scenario: Unchanged state is not announced again

- **WHEN** the status line shows „Offline-fähig“ and a screen change without a status change is rendered
- **THEN** the text node of the status line does not change

#### Scenario: New error is announced

- **WHEN** a new sync error arrives
- **THEN** the notice is newly inserted into the DOM with `role="alert"`

#### Scenario: Same error is not announced again on a render

- **WHEN** the same sync error is already displayed and an unrelated render runs
- **THEN** the same banner node stays in the DOM, and no second `role="alert"` node is inserted
