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
- **THEN** the app recognizes the value 73 and begins the 3-second correction phase

#### Scenario: Continuous listening between shots

- **WHEN** a shot was auto-confirmed and the app announces the next target
- **THEN** speech recognition stays active and waits for the next input

### Requirement: Fully local recognition

Speech recognition SHALL take place exclusively on the device. During recording and recognition, no network connection MUST be required and audio MUST not leave the device. The one-time download of the model files is the only permitted network access of this function. Recognition SHALL happen via grammar-restricted speech recognition (Vosk, WebAssembly), whose permitted phrases comprise exactly the German number words 1–250 and the token `[unk]`.

#### Scenario: Recognition in airplane mode

- **WHEN** the voice model was loaded once and the device is in airplane mode
- **THEN** recording and recognition of a distance work without restriction

#### Scenario: Grammar-restricted recognition of a distance

- **WHEN** the user says "dreiundsiebzig" and the grammar is restricted to number words 1–250
- **THEN** recognition returns "dreiundsiebzig" as transcript

#### Scenario: Input outside the grammar

- **WHEN** the user says something that corresponds to no number word 1–250 (e.g. "hallo")
- **THEN** recognition returns `[unk]` or an empty transcript, and the app reports "nicht verstanden" with an offer for renewed input

### Requirement: German number parsing

The app SHALL extract the spoken distance as a number from the transcript – both from German number words (e.g. "dreiundsiebzig", "hundertfünf") and from digits. Exclusively values from **1 to 250** are supported. Recognized values outside the plausible range are not adopted.

#### Scenario: Number word is recognized

- **WHEN** the transcript contains "dreiundsiebzig" and the active range is 60–110
- **THEN** the value 73 is shown in the confirmation dialog

#### Scenario: Number outside 1–250

- **WHEN** the transcript contains a number greater than 250 or 0 (e.g. "dreihundert")
- **THEN** no value is adopted and the app reports "nicht verstanden" with an offer for renewed input

#### Scenario: Incomprehensible input

- **WHEN** no plausible number can be extracted from the transcript
- **THEN** the app shows a message and offers renewed voice input or manual entry

### Requirement: Confirmation obligation

The recognized value SHALL be stored automatically after a 3-second correction phase, provided the user speaks no other valid number and makes no manual entry. The app announces the recognized value via TTS and confirms the storage with a short low tone, followed by the announcement of the next target distance. Manual entries overwrite the recognized value at any time.

#### Scenario: Confirm the recognized value

- **WHEN** the app announced the value 73 and the user says nothing for 3 seconds
- **THEN** the shot is stored with the value 73, followed by a short confirmation tone and the announcement of the next target

#### Scenario: Discard the recognized value

- **WHEN** the app announced the value 73 and the user says "fünfundachtzig" within 3 seconds
- **THEN** 73 is discarded, the app announces "85" and restarts the 3-second phase

#### Scenario: Overwrite the recognized value by manual entry

- **WHEN** the app announced the value 73 and the user enters 88 in the numpad
- **THEN** 73 is replaced by 88 and after 3 seconds of silence the shot is stored with 88

### Requirement: Audio feedback for recognized values

The app SHALL announce every recognized valid value immediately via TTS, so that the user knows what was understood.

#### Scenario: Read out the recognized value

- **WHEN** the app recognized the value 73 from the audio stream
- **THEN** it announces "73 Yards" (or the active unit) before the 3-second phase begins

### Requirement: Audio feedback for auto-confirmation

The app SHALL signal the auto-confirmation of a shot with a short low tone, instead of giving a spoken confirmation.

#### Scenario: Confirmation tone after silence

- **WHEN** the 3-second correction phase ends without new input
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

On first start of the voice function, the app SHALL download the model files (Vosk voice model, ~45 MB, plus WebAssembly binaries) from its own app host, show the progress and cache the files so that they are offline available afterwards. The download happens only on explicit user request. Separately from this, the executable ASR code (the `vosk-browser` bundle) SHALL be loaded only when the voice function is enabled or a session starts with voice enabled; a mere call of the setup with voice disabled MUST not request this code. After the first load, the code SHALL come from the service worker precache like the other app assets, so that recognition starts in airplane mode without a network. Loading the code MUST not delay the TTS announcement at session start.

#### Scenario: First model download

- **WHEN** the user enables the voice function for the first time and consents to the download
- **THEN** the app downloads the model files with visible progress and reports readiness afterwards

#### Scenario: Model is cached

- **WHEN** the user uses the voice function again after a successful download
- **THEN** recognition is ready without a renewed download

#### Scenario: Setup without voice loads no ASR code

- **WHEN** the app is opened with voice input disabled
- **THEN** the `vosk-browser` bundle is not requested

#### Scenario: ASR code comes from the precache

- **WHEN** the installed PWA starts a session with voice enabled in airplane mode
- **THEN** the ASR code loads from the service worker precache and recognition starts without a network

### Requirement: Manual fallback

Manual number entry SHALL be reachable at any time as an equal alternative next to voice input.

#### Scenario: Switch to manual entry

- **WHEN** the user uses the number keypad in the result step instead of the microphone button
- **THEN** capture works exactly as without the voice function
