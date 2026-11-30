# Spec Delta

## Purpose

Guides the user through a practice session: choose club, range and mode, receive the target distance as a voice announcement, record the actual result, correct it if needed and end the session – completely offline.

## ADDED Requirements

### Requirement: Session setup

When opening the app, the user SHALL select a club, confirm or adjust the distance range (pre-filled from the club configuration) and choose the mode Carry or Total (default: Carry). After that the session begins.

#### Scenario: Start session with defaults

- **WHEN** the user selects a club and confirms without changes
- **THEN** the session starts with the configured range of the club and the mode Carry

#### Scenario: Adjust range only for this session

- **WHEN** the user changes the range values in the setup before starting the session
- **THEN** the session uses the adjusted range without changing the stored club configuration

### Requirement: Target selection and announcement

The app SHALL draw the target distance uniformly at random (uniform random) as an integer from the active range, provided no adaptive model is active (cf. capability `model-guided-targets`). The announcement is made via speech output (TTS) in German and additionally visually.

#### Scenario: Target distance is within the range

- **WHEN** the app announces a target distance from the range 60–110
- **THEN** the announced number is between 60 and 110 (inclusive) and is shown visually and announced via TTS

#### Scenario: TTS not available

- **WHEN** speech output on the device fails or is not available
- **THEN** the app still shows the target distance visually and the game flow remains fully usable

### Requirement: Result entry with confirmation

The app SHALL enable entering the actual distance via a numeric input and show the entered value for confirmation before saving. Only after explicit confirmation is the shot stored with target distance, actual distance, unit, mode and timestamp.

#### Scenario: Confirming the entry saves the shot

- **WHEN** the user enters 73 and confirms the confirmation dialog
- **THEN** the shot is permanently stored with target and actual distance

#### Scenario: Correcting the entry discards the draft

- **WHEN** the user taps "Korrigieren" in the confirmation dialog
- **THEN** nothing is stored and the entry can be made again

### Requirement: Continuous game flow

After storing a shot, the app SHALL immediately announce the next target distance without club, range or mode having to be chosen again.

#### Scenario: Next shot in the same session

- **WHEN** a shot has been stored
- **THEN** the app announces a new target distance from the same range and waits for the next result

### Requirement: Undo the last shot

The app SHALL enable deleting the last stored shot of the running session (undo).

#### Scenario: Undo removes the last shot

- **WHEN** the user triggers the undo function directly after storing a shot
- **THEN** this shot is no longer stored and does not appear in any evaluation

### Requirement: End session

The app SHALL enable ending the running session and thereby store the end time. After ending, the summary according to capability `session-stats` is shown.

#### Scenario: End session properly

- **WHEN** the user chooses "Session beenden"
- **THEN** the session is completed with the end time and the session statistics are shown

### Requirement: Full offline operation

The entire game flow (setup, announcement, entry, undo, end) MUST work without a network connection.

#### Scenario: Playing in airplane mode

- **WHEN** the device is in airplane mode and the user plays through a complete session
- **THEN** all shots are stored locally and no function is restricted
