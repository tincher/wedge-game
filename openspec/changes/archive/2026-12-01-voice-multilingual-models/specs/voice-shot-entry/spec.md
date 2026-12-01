# Spec Delta

## ADDED Requirements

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

### Requirement: Language-dependent number parsing

The app SHALL extract the spoken distance as a number from the transcript – from German number words (e.g. "dreiundsiebzig", "hundertfünf"), English number words (e.g. "seventy three", "one hundred five", "two hundred fifty") as well as from digits. The parsing language follows the language of the model used. Exclusively values from **1 to 250** are supported; recognized values outside the plausible range are not adopted.

#### Scenario: German number word is recognized

- **WHEN** the transcript contains "dreiundsiebzig" and the active range is 60–110
- **THEN** the value 73 is shown in the confirmation dialog

#### Scenario: English number word is recognized

- **WHEN** the transcript contains "one hundred five"
- **THEN** the value 105 is shown in the confirmation dialog

#### Scenario: Number outside 1–250

- **WHEN** the transcript contains a number greater than 250 or 0 (e.g. "dreihundert" / "three hundred")
- **THEN** no value is adopted and the app reports "nicht verstanden" with an offer for renewed input

#### Scenario: Incomprehensible input

- **WHEN** no plausible number can be extracted from the transcript
- **THEN** the app shows a message and offers renewed voice input or manual entry

## MODIFIED Requirements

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

### Requirement: Fully local recognition

Speech recognition SHALL take place exclusively on the device. During recording and recognition, no network connection MUST be required and audio MUST not leave the device. The download of model files via the model list is the only permitted network access of this function. Recognition SHALL happen via grammar-restricted speech recognition (Vosk, WebAssembly), whose permitted phrases comprise exactly the number words 1–250 of the language of the model used (German or English) and the token `[unk]`.

#### Scenario: Recognition in airplane mode

- **WHEN** the voice model used was loaded once and the device is in airplane mode
- **THEN** recording and recognition of a distance work without restriction

#### Scenario: Grammar-restricted recognition of a distance

- **WHEN** the user says "dreiundsiebzig" and the grammar of the German model is restricted to number words 1–250
- **THEN** recognition returns "dreiundsiebzig" as transcript

#### Scenario: English grammar

- **WHEN** the English model is active and the user says "seventy three"
- **THEN** recognition returns "seventy three" as transcript

#### Scenario: Input outside the grammar

- **WHEN** the user says something that corresponds to no number word 1–250 of the model language (e.g. "hallo" / "hello")
- **THEN** recognition returns `[unk]` or an empty transcript, and the app reports "nicht verstanden" with an offer for renewed input

### Requirement: Audio feedback for recognized values

The app SHALL announce every recognized valid value immediately via TTS, so that the user knows what was understood; the announcement happens in the active UI language with localized number/unit text.

#### Scenario: Read out the recognized value

- **WHEN** the app recognized the value 73 from the audio stream
- **THEN** it announces „73 Yards" (German) or "73 yards" (English), depending on the active unit and UI language, before the 3-second phase begins

## REMOVED Requirements

### Requirement: German number parsing

**Reason**: Replaced by language-dependent number parsing (see ADDED requirement); the German functionality remains fully included.

**Migration**: All previous German scenarios continue to apply unchanged; English number words are added.
