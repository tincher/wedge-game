# Spec Delta

## MODIFIED Requirements

### Requirement: Fully local recognition

Speech recognition SHALL take place exclusively on the device. During recording and recognition no network connection MUST be required and audio MUST not leave the device. The one-time download of the model files is the only permitted network access of this feature. Recognition SHALL be performed via grammar-restricted speech recognition (Vosk, WebAssembly) whose permitted phrases comprise exactly the German number words 1–250 and the token `[unk]`.

#### Scenario: Recognition in airplane mode

- **WHEN** the speech model has been loaded once and the device is in airplane mode
- **THEN** recording and recognition of a distance work without restriction

#### Scenario: Grammar-restricted recognition of a distance

- **WHEN** the user says "dreiundsiebzig" and the grammar is restricted to number words 1–250
- **THEN** recognition returns "dreiundsiebzig" as the transcript

#### Scenario: Input outside the grammar

- **WHEN** the user says something that does not correspond to a number word 1–250 (e.g. "hallo")
- **THEN** recognition returns `[unk]` or an empty transcript, and the app reports "nicht verstanden" with an offer to enter again

### Requirement: German number parsing

The app SHALL extract the spoken distance as a number from the transcript – both from German number words (e.g. "dreiundsiebzig", "hundertfünf") and from digits. Only values from **1 to 250** are supported. Recognized values outside the plausible range are not adopted.

#### Scenario: Number word is recognized

- **WHEN** the transcript contains "dreiundsiebzig" and the active range is 60–110
- **THEN** the value 73 is shown in the confirmation dialog

#### Scenario: Number outside 1–250

- **WHEN** the transcript contains a number greater than 250 or 0 (e.g. "dreihundert")
- **THEN** no value is adopted and the app reports "nicht verstanden" with an offer to enter again

#### Scenario: Incomprehensible input

- **WHEN** no plausible number can be extracted from the transcript
- **THEN** the app shows a message and offers renewed voice input or manual input

### Requirement: Model management

On the first start of the voice feature, the app SHALL download the model files (Vosk speech model, ~45 MB, plus WebAssembly binaries) from the own app host, show the progress and cache the files so that they are available offline afterwards. The download happens only on explicit user request.

#### Scenario: First model download

- **WHEN** the user activates the voice feature for the first time and agrees to the download
- **THEN** the app downloads the model files with visible progress and reports readiness afterwards

#### Scenario: Model is cached

- **WHEN** the user uses the voice feature again after a successful download
- **THEN** recognition is ready without a renewed download
