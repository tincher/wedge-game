# Spec Delta

## MODIFIED Requirements

### Requirement: Voice recording via push-to-talk

During a running session, the app SHALL keep the microphone active permanently and continuously check the audio stream for valid distance numbers. Recording starts automatically after session start (triggered by the start button as a user gesture); a separate microphone button is not required. The microphone permission is requested on first access.

#### Scenario: Start and stop recording

- **WHEN** the user starts a session
- **THEN** recording begins automatically and runs continuously until the session is ended

#### Scenario: Denied microphone permission

- **WHEN** the user denies the microphone permission
- **THEN** the app shows an understandable note and manual entry remains fully usable

#### Scenario: Voice input without pressing a button

- **WHEN** the session is running and the user says "dreiundsiebzig" after the target announcement without pressing a button
- **THEN** the app recognizes the value 73 and begins the 3-second correction phase

#### Scenario: Continuous listening between shots

- **WHEN** a shot has been auto-confirmed and the app announces the next target
- **THEN** speech recognition remains active and waits for the next input

### Requirement: Mandatory confirmation

The recognized value SHALL be stored automatically after a 3-second correction phase, provided the user neither says another valid number nor makes a manual entry. The app announces the recognized value via TTS and confirms the storage with a short low tone, followed by the announcement of the next target distance. Manual entries override the recognized value at any time.

#### Scenario: Confirm recognized value

- **WHEN** the app has announced the value 73 and the user says nothing for 3 seconds
- **THEN** the shot is stored with the value 73, followed by a short confirmation tone and the announcement of the next target

#### Scenario: Discard recognized value

- **WHEN** the app has announced the value 73 and the user says "fünfundachtzig" within 3 seconds
- **THEN** 73 is discarded, the app announces "85" and restarts the 3-second phase

#### Scenario: Override recognized value by manual entry

- **WHEN** the app has announced the value 73 and the user enters 88 on the numpad
- **THEN** 73 is replaced by 88 and after 3 seconds of silence the shot is stored with 88

## ADDED Requirements

### Requirement: Audio feedback for recognized values

The app SHALL announce every recognized valid value immediately via TTS so that the user knows what was understood.

#### Scenario: Read out recognized value

- **WHEN** the app has recognized the value 73 from the audio stream
- **THEN** it announces "73 Yards" (or the active unit) before the 3-second phase begins

### Requirement: Audio feedback for auto-confirmation

The app SHALL signal the auto-confirmation of a shot with a short low tone instead of giving a spoken confirmation.

#### Scenario: Confirmation tone after silence

- **WHEN** the 3-second correction phase ends without new input
- **THEN** the app emits a short low tone and afterwards announces the next target distance

### Requirement: Manual input takes precedence over voice

During the correction phase, a manual entry SHALL override every recognized voice input. The app uses the last manually entered value as the basis for the auto-confirmation.

#### Scenario: Manual correction during speech recognition

- **WHEN** the app has recognized the value 73 and the user then taps "+5"
- **THEN** the app shows 78 and stores the value 78 after silence

### Requirement: TTS muting during speech recognition

While the app itself speaks via TTS (target announcement or value feedback), speech recognition SHALL not interpret its own outputs as user input. Recording continues in the meantime or is briefly muted.

#### Scenario: TTS output is not recognized as input

- **WHEN** the app announces "85 Yards"
- **THEN** this own TTS output is not interpreted as a shot entry
