# Spec Delta

## Purpose

Enables recording the actually played distance by voice – completely offline on the device, without audio ever leaving the device, without costs and with binding confirmation of the recognized value.

## ADDED Requirements

### Requirement: Voice recording via push-to-talk

In the result step of the game flow, the app SHALL enable voice recording via a microphone button (start/stop by tap, automatic stop after at most 6 seconds). The microphone permission is requested on first access.

#### Scenario: Start and stop recording

- **WHEN** the user taps the microphone button in the result step and says "dreiundsiebzig"
- **THEN** recording stops on another tap or automatically and recognition begins

#### Scenario: Denied microphone permission

- **WHEN** the user denies the microphone permission
- **THEN** the app shows an understandable note and manual entry remains fully usable

### Requirement: Fully local recognition

Speech recognition SHALL take place exclusively on the device. During recording and recognition no network connection MUST be required and audio MUST not leave the device. The one-time download of the model files is the only permitted network access of this feature.

#### Scenario: Recognition in airplane mode

- **WHEN** the speech model has been loaded once and the device is in airplane mode
- **THEN** recording and recognition of a distance work without restriction

### Requirement: German number parsing

The app SHALL extract the spoken distance as a number from the transcript – both from German number words (e.g. "dreiundsiebzig", "hundertfünf") and from digits. Recognized values outside the plausible range are not adopted.

#### Scenario: Number word is recognized

- **WHEN** the transcript contains "dreiundsiebzig" and the active range is 60–110
- **THEN** the value 73 is shown in the confirmation dialog

#### Scenario: Incomprehensible input

- **WHEN** no plausible number can be extracted from the transcript
- **THEN** the app shows a message and offers renewed voice input or manual input

### Requirement: Mandatory confirmation

The recognized value SHALL never be stored without explicit confirmation. The app shows the value in large type, speaks it via TTS and stores only after the button press on "Bestätigen".

#### Scenario: Confirm recognized value

- **WHEN** the value 73 has been recognized, shown and announced and the user taps "Bestätigen"
- **THEN** the shot is stored with the value 73

#### Scenario: Discard recognized value

- **WHEN** the user chooses "Korrigieren" in the confirmation dialog
- **THEN** nothing is stored and a renewed voice or manual entry is possible

### Requirement: Model management

On the first start of the voice feature, the app SHALL download the model files, show the progress and cache the files so that they are available offline afterwards. The download happens only on explicit user request.

#### Scenario: First model download

- **WHEN** the user activates the voice feature for the first time and agrees to the download
- **THEN** the app downloads the model files with visible progress and reports readiness afterwards

#### Scenario: Model is cached

- **WHEN** the user uses the voice feature again after a successful download
- **THEN** recognition is ready without a renewed download

### Requirement: Manual fallback

Manual number entry SHALL remain reachable and equivalent next to voice input at all times.

#### Scenario: Switch to manual entry

- **WHEN** the user uses the numeric keypad in the result step instead of the microphone button
- **THEN** the recording works exactly as without the voice feature
