# Voice Shot Entry Specification

## Purpose

Enables capturing the distance actually hit by voice – fully offline on the device, without audio ever leaving the device, without cost and with binding confirmation of the recognized value.

## Requirements

### Requirement: Voice recording via push-to-talk

During a running session, the app SHALL keep the microphone permanently active and continuously check the audio stream for valid distance numbers. Recording starts automatically after session start (triggered by the start button as a user gesture); a separate microphone button is not required. Microphone permission is requested on first access.

#### Scenario: Start and stop recording

- **WHEN** the user starts a session
- **THEN** recording begins automatically and runs continuously until the session is ended

#### Scenario: Denied microphone permission

- **WHEN** the user denies microphone permission
- **THEN** the app shows an understandable hint and manual entry remains fully usable

#### Scenario: Voice input without pressing a button

- **WHEN** the session runs and the user says "dreiundsiebzig" after the target announcement, without pressing a button
- **THEN** the app recognizes the value 73 and begins the 5-second correction phase

#### Scenario: Continuous listening between shots

- **WHEN** a shot was auto-confirmed and the app announces the next target
- **THEN** speech recognition stays active and waits for the next input

### Requirement: Fully local recognition

Speech recognition SHALL take place exclusively on the device. During recording and recognition, no network connection MUST be required and audio MUST not leave the device. The download of model files via the model list is the only permitted network access of this function. Recognition SHALL happen via grammar-restricted speech recognition (Vosk, WebAssembly), whose permitted phrases comprise exactly the number words 1–450 of the language of the model used (German or English) and the token `[unk]`.

#### Scenario: Recognition in airplane mode

- **WHEN** the voice model used was loaded once and the device is in airplane mode
- **THEN** recording and recognition of a distance work without restriction

#### Scenario: Grammar-restricted recognition of a distance

- **WHEN** the user says "dreiundsiebzig" and the grammar of the German model is restricted to number words 1–450
- **THEN** recognition returns "dreiundsiebzig" as transcript

#### Scenario: Grammar boundary 450 is recognized

- **WHEN** the user says "vierhundertfünfzig" (German) or "four hundred fifty" (English) and the model grammar covers number words 1–450
- **THEN** the transcript contains that number word, the parser extracts 450, and the grammar list has 451 entries (450 numbers plus `[unk]`)

#### Scenario: English grammar

- **WHEN** the English model is active and the user says "seventy three"
- **THEN** recognition returns "seventy three" as transcript

#### Scenario: Input outside the grammar

- **WHEN** the user says something that corresponds to no number word 1–450 of the model language (e.g. "hallo" / "hello" or "fünfhundert" / "five hundred")
- **THEN** recognition returns `[unk]` or an empty transcript, and the app reports "nicht verstanden" with an offer for renewed input

### Requirement: Confirmation obligation

The recognized value SHALL be stored automatically after a 5-second correction phase, provided the user speaks no other valid number and makes no manual entry. The app announces the recognized value via TTS and confirms the storage with a short low tone, followed by the announcement of the next target distance. Manual entries overwrite the recognized value at any time.

#### Scenario: Confirm the recognized value

- **WHEN** the app announced the value 73 and the user says nothing for 5 seconds
- **THEN** the shot is stored with the value 73, followed by a short confirmation tone and the announcement of the next target

#### Scenario: Discard the recognized value

- **WHEN** the app announced the value 73 and the user says "fünfundachtzig" within 5 seconds
- **THEN** 73 is discarded, the app announces "85" and restarts the 5-second phase

#### Scenario: Overwrite the recognized value by manual entry

- **WHEN** the app announced the value 73 and the user enters 88 in the numpad
- **THEN** 73 is replaced by 88 and after 5 seconds of silence the shot is stored with 88

#### Scenario: Shot stays unsaved before 5 seconds

- **WHEN** the app announced the value 73 and the user stays silent for 3 seconds
- **THEN** no shot is stored yet because the correction phase lasts 5 seconds

### Requirement: Audio feedback for recognized values

The app SHALL announce every recognized valid value immediately via TTS, so that the user knows what was understood; the announcement happens in the active UI language with localized number/unit text.

#### Scenario: Read out the recognized value

- **WHEN** the app recognized the value 73 from the audio stream
- **THEN** it announces „73 Yards" (German) or "73 yards" (English), depending on the active unit and UI language, before the 5-second phase begins

### Requirement: Audio feedback for auto-confirmation

The app SHALL signal the auto-confirmation of a shot with a short low tone, instead of giving a spoken confirmation.

#### Scenario: Confirmation tone after silence

- **WHEN** the 5-second correction phase ends without new input
- **THEN** the app emits a short low tone and subsequently announces the next target distance

### Requirement: Manual entry takes precedence over voice

During the correction phase, a manual entry SHALL overwrite every recognized voice input. The app uses the most recently manually entered value as the basis for the auto-confirmation.

#### Scenario: Manual correction during speech recognition

- **WHEN** the app recognized the value 73 and the user then taps "+5"
- **THEN** the app shows 78 and stores the value 78 after silence

### Requirement: TTS muting during speech recognition

While the app itself speaks via TTS (target announcement or value feedback), speech recognition SHALL not interpret its own outputs as user input. Recording continues during this or is briefly muted.

#### Scenario: TTS output is not recognized as input

- **WHEN** the app announces "85 Yards"
- **THEN** this own TTS output is not interpreted as a shot entry

### Requirement: Model management

Models are loaded exclusively via the model list in the settings (see requirement "Speech models are manageable via a list"); model files are not included in the service worker precache. Separately from this, the executable ASR code (the `vosk-browser` bundle) SHALL be loaded only when the voice function is enabled or a session starts with voice enabled; a mere call of the setup with voice disabled MUST not request this code. After the first load, the code SHALL come from the service worker precache like the other app assets, so that the recognition engine starts without a network. Loading the code MUST not delay the TTS announcement at session start.

#### Scenario: First model download

- **WHEN** the user triggers the download of a model in the model list in the settings
- **THEN** the app downloads the model files with visible progress and reports readiness afterwards

#### Scenario: Model is cached

- **WHEN** the user uses the voice function again after a successful download
- **THEN** recognition is ready without a renewed download

#### Scenario: Model does not come from the precache

- **WHEN** the freshly installed PWA opens a session with voice enabled for the first time in airplane mode and no model was loaded via the list
- **THEN** the engine starts from the precache, but recognition reports the missing model (English error text) with a localized link to the settings

#### Scenario: ASR code comes from the precache

- **WHEN** the installed PWA starts a session with voice enabled in airplane mode
- **THEN** the ASR code loads from the service worker precache and the engine starts without a network

#### Scenario: Setup without voice loads no ASR code

- **WHEN** the app is opened with voice input disabled
- **THEN** the `vosk-browser` bundle is not requested

### Requirement: Manual fallback

Manual number entry SHALL be reachable at any time as an equal alternative next to voice input.

#### Scenario: Switch to manual entry

- **WHEN** the user uses the number keypad in the result step instead of the microphone button
- **THEN** capture works exactly as without the voice function

### Requirement: A speech start that cannot finish becomes a visible, actionable error

The app SHALL bound the wait for the speech recognizer worker becoming ready
(about 20 s) instead of waiting indefinitely. When the worker, the model or the
microphone cannot start within that bound, the app MUST leave the loading state
and report an error in both the settings voice status and the running session
(error banner). The message SHALL be written for the user: it names what
happened, what the user can do (reload or update the app) and that manual entry
via the numpad keeps working. It MUST NOT be a raw stack trace or expose policy
internals. The app MUST NOT claim to listen while the recorder is not running.

#### Scenario: Dead recognizer worker surfaces in the settings

- **WHEN** the recognizer worker never answers (e.g. blocked by the effective
  Content Security Policy) and voice input is enabled
- **THEN** within the bounded wait the voice status reads `Fehler: …` with the
  actionable text instead of `Wird geladen …` forever, and the entry names the
  reload/update step and the numpad alternative

#### Scenario: Dead recognizer worker surfaces in the session

- **WHEN** a session with voice enabled starts and the recognizer cannot start
- **THEN** an error banner with the same actionable text appears, the voice line
  does not read „Hört zu …“, and the numpad stays fully usable

#### Scenario: Message contains no implementation detail

- **WHEN** the bounded failure is rendered
- **THEN** the text contains neither a stack trace nor `EvalError`,
  `unsafe-eval` or `Content Security Policy`

### Requirement: The voice state reflects reality

The running session SHALL show a starting state („Sprache wird gestartet …“)
while the speech runtime, the model and the microphone permission are being
prepared, and SHALL show the listening state („Hört zu …“) only after the
recorder is actually running. A failed or denied start MUST not leave the
session claiming to listen.

#### Scenario: Waiting for the microphone is not listening

- **WHEN** a session starts with voice enabled and `getUserMedia` has not
  resolved yet
- **THEN** the voice line reads „Sprache wird gestartet …“ without the listening
  marker, and it switches to „Hört zu …“ only after the recorder starts

#### Scenario: Denied microphone never claims to listen

- **WHEN** `getUserMedia` rejects or the recorder cannot be created
- **THEN** the session shows the error state and never shows „Hört zu …“

#### Scenario: Listening after a recorder restart

- **WHEN** iOS interrupts the recorder and the capture restarts successfully
- **THEN** the session returns to the listening state only once the new recorder
  runs

### Requirement: Partial transcripts arrive with the worker's event shape

The streaming bridge SHALL consume partial transcripts from the recognizer's
`partialresult` event, the name the Vosk worker actually emits, and SHALL ignore
the legacy `partial` shape. The unit test SHALL assert the real wire shape, so a
rename in the bridge cannot silently drop partials again.

#### Scenario: Partial transcript reaches the session

- **WHEN** the worker emits `{ event: 'partialresult', result: { partial:
  'dreiund' } }` during an utterance
- **THEN** the streaming bridge forwards it and the session keeps its listening
  state; the final `result` still confirms the shot

#### Scenario: Wrong legacy shape is rejected

- **WHEN** a recognizer emits `{ event: 'partial', result: { partial: '…' } }`
- **THEN** the bridge does not forward it, and the unit test fails if the real
  shape stops being forwarded

### Requirement: Speech models are manageable via a list

The app SHALL keep a data-driven list of available voice models (initially: German `vosk-model-small-de-0.15`, English `vosk-model-small-en-us-0.15`). Through the settings the user SHALL be able to download none, one or several models and delete downloaded models again. Every download MUST happen only on explicit user request, come from the app's own host (`/models/`), run with visible progress and cache the model so that recognition is available offline afterwards. An automatic or implicit download (for example when enabling voice input) MUST not take place.

#### Scenario: Download a model

- **WHEN** the user downloads English in the model list
- **THEN** the app shows the progress, and afterwards the model appears as loaded (usable offline) in the list

#### Scenario: Several models in parallel

- **WHEN** the user loads both models
- **THEN** both are loaded and the language choice rule can decide between them

#### Scenario: Delete a model

- **WHEN** the user deletes a loaded model
- **THEN** the cache space is free again, the list shows it as not loaded, and the remaining loaded models keep working

#### Scenario: Fresh installation without a model

- **WHEN** no model is loaded yet in a freshly installed app and the user uses the microphone in a session
- **THEN** voice input stays active, the first recognition use shows an error message (text English from the error catalog, regardless of the UI language) with a localized reference (link/button) to the model list in the settings, and no silent download starts

### Requirement: Model and language choice

For recognition the app SHALL use the model that matches the active UI language, provided it is loaded; otherwise it SHALL use any loaded model (preference: most recently loaded). Number parsing SHALL follow the language of the model actually used, not the UI language. If no model is loaded, the error behaviour of the model list applies (English error text with a localized link).

#### Scenario: UI and model match

- **WHEN** the UI language is English and the English model is loaded
- **THEN** the English model is used for recognition

#### Scenario: Matching model is missing

- **WHEN** the UI language is English but only the German model is loaded
- **THEN** the German model is used, and English-spoken numbers are not understood, while German ones are (parsing follows the model)

#### Scenario: No model loaded

- **WHEN** voice input is active but no model is loaded and the user wants to speak a number
- **THEN** the app reports the missing model (English error text) with a localized reference to the settings instead of staying silent or downloading automatically

### Requirement: Announcement language follows the UI language

Speech output (TTS) SHALL happen in the active UI language (`de` → `de-DE`, `en` → `en-US`) and take the announced content (number plus unit) from the text catalogs of the active language. A separate, never visible TTS language setting does not exist.

#### Scenario: English announcement with an English UI

- **WHEN** the UI language is English and the value 73 is recognized
- **THEN** the app announces "73 yards" with an English voice (`lang="en-US"`)

#### Scenario: German announcement with a German UI

- **WHEN** the UI language is German and the value 73 is recognized
- **THEN** the app announces „73 Yards" with a German voice (`lang="de-DE"`)

### Requirement: Language-dependent number parsing up to 450

The app SHALL extract the spoken distance as a number from German and English number words (e.g. "dreiundsiebzig", "vierhundertfünfzig", "seventy three", "four hundred fifty") as well as from digits. The parsing language follows the language of the model used. Exclusively values from **1 to 450** are supported; recognized values outside the plausible range are not adopted.

#### Scenario: German number word is recognized

- **WHEN** the transcript contains "dreiundsiebzig" and the active range is 60–110
- **THEN** the value 73 is shown in the confirmation dialog

#### Scenario: English number word is recognized

- **WHEN** the transcript contains "one hundred five"
- **THEN** the value 105 is shown in the confirmation dialog

#### Scenario: Upper boundary 450 is recognized

- **WHEN** the transcript contains "vierhundertfünfzig" or "four hundred fifty" (or the English short form "four fifty")
- **THEN** the value 450 is shown in the confirmation dialog

#### Scenario: Number outside 1–450

- **WHEN** the transcript contains a number greater than 450 or 0 (e.g. "fünfhundert" / "five hundred")
- **THEN** no value is adopted and the app reports "nicht verstanden" with an offer for renewed input

#### Scenario: Incomprehensible input

- **WHEN** no plausible number can be extracted from the transcript
- **THEN** the app shows a message and offers renewed voice input or manual entry
