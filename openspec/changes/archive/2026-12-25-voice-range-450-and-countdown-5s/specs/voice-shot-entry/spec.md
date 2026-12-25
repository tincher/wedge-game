# Delta: voice-shot-entry

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Language-dependent number parsing

**Reason**: Replaced by "Language-dependent number parsing up to 450" with the raised 1–450 boundary and renamed out-of-range scenario; the parsing behavior is otherwise unchanged.

**Migration**: German and English number word parsing, digits, model-language parsing and all previous scenarios remain covered by the ADDED requirement.

## ADDED Requirements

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
