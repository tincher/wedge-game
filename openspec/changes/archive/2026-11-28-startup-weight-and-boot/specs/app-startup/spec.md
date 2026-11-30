## Purpose

Ensures that the app shows something honest from the first moment – a loading line, an understandable error message instead of an empty surface – and that the start no longer loads more code than the visible screen needs.

## ADDED Requirements

### Requirement: Visible content before the first render

The app SHALL deliver visible content already before executing the app module: a status line and a concise loading line („Wird geladen …“) inside the app container. This content SHALL come from the delivered HTML and MUST NOT depend on JavaScript. As soon as the first screen is rendered, the boot display SHALL be fully replaced; flicker or duplicated content MUST not arise.

#### Scenario: Cold start immediately shows a loading line

- **WHEN** the app is loaded and the app module has not yet executed
- **THEN** the app container shows a loading line and the status line, not an empty surface

#### Scenario: Boot display disappears with the first screen

- **WHEN** `initApp` has rendered the setup
- **THEN** the boot display is no longer in the DOM and the setup is fully visible

#### Scenario: Without JavaScript the explanation remains

- **WHEN** JavaScript is disabled
- **THEN** the page still explains that Wedge Game requires JavaScript

### Requirement: A failed start is explained

If the first render does not happen, after a fixed wait (about 10 s) the app SHALL replace the loading line with an understandable error message and offer an action „Erneut laden“. If `initApp` fails with an error, the app SHALL render a styled error surface with the error text as text (not as markup) and the same action. The error surface MUST not show the technical state as the only information and MUST NOT leave a permanent loading indicator.

#### Scenario: Missing start shows retry

- **WHEN** the app module is not loaded or not executed and 10 s pass
- **THEN** „Die App konnte nicht geladen werden.“ with an action „Erneut laden“ stands on the screen

#### Scenario: Start error is shown as a surface

- **WHEN** `initApp` rejects with an error
- **THEN** an error surface appears with the error text and „Erneut laden“, and no raw error text is interpreted as markup

#### Scenario: Successful start resets the watchdog

- **WHEN** the first screen has been rendered successfully
- **THEN** the watchdog no longer triggers an error message, even if it fires later

### Requirement: Status line names no technical state

The status line SHALL make a statement about the app in all states, not about its initialization: ready „Offline-fähig“, offline „Offline – App funktioniert lokal weiter“, preparing „Wird vorbereitet …“. It SHALL keep `role="status"` with `aria-live="polite"` and update its states without a complete rebuild.

#### Scenario: Preparation does not sound technical

- **WHEN** the app is online but the service worker is not yet ready
- **THEN** the status reads „Wird vorbereitet …“ and not „Initialisieren …“

#### Scenario: Offline state stays unchanged

- **WHEN** the device goes offline
- **THEN** the status still reads „Offline – App funktioniert lokal weiter“ and is updated without a full render

### Requirement: Startup weight follows visible need

Without enabled voice input, the setup screen SHALL request neither the ASR/Vosk code bundle nor the language model. The voice stack SHALL only be loaded when voice input is enabled or a session with enabled voice starts. Enabling voice SHALL load the stack and still start the model download only on explicit request. Pre-warming the stack MUST not delay the TTS announcement at session start; the announcement runs before waiting for the stack.

#### Scenario: Setup does not load Vosk

- **WHEN** the app is opened on `/` with voice input disabled
- **THEN** no requests to the `vosk-browser` bundle and no request to the model file arise

#### Scenario: Enabling loads the stack

- **WHEN** the user enables voice input in the settings
- **THEN** the voice stack is loaded, the model download starts only after consent, and the progress stays visible

#### Scenario: Announcement stays in the user gesture

- **WHEN** the user starts a session with enabled voice
- **THEN** the target announcement begins before waiting for the loading of the voice stack, and the recording starts afterwards
