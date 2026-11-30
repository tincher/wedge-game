# Spec Delta

## MODIFIED Requirements

### Requirement: Result entry with confirmation

The app SHALL enable entering the actual distance via a numeric input. In addition, the app SHALL continuously listen for spoken distances during the entire session. After recognizing a value or after a manual entry, the app waits 3 seconds for a correction; on silence the shot is stored automatically with target distance, actual distance, unit, mode and timestamp.

#### Scenario: Confirming the entry saves the shot

- **WHEN** the app announces the target 80, the user says "dreiundsiebzig" and stays silent for 3 seconds
- **THEN** the shot is stored with target distance 80 and actual distance 73

#### Scenario: Correcting the entry discards the draft

- **WHEN** the app has announced the value 73 and the user taps "Korrigieren" during the correction phase
- **THEN** the current draft is discarded and a new entry is possible

#### Scenario: Manual entry saves shot

- **WHEN** the user enters 73 via the numpad in the result step and no further input occurs for 3 seconds
- **THEN** the shot is stored with actual distance 73

### Requirement: Continuous game flow

After storing a shot, the app SHALL immediately announce the next target distance and continue speech recognition without club, range or mode having to be chosen again or a button having to be pressed.

#### Scenario: Next shot in the same session

- **WHEN** a shot has been stored by auto-confirmation
- **THEN** the app announces a new target distance and the microphone remains active

## ADDED Requirements

### Requirement: Automatic switch to input mode

After the announcement of a target distance, the app SHALL automatically switch to result entry mode and activate speech recognition. The "Eingeben" button remains visible as a manual alternative.

#### Scenario: Target announcement activates input mode

- **WHEN** the app has announced a new target distance
- **THEN** speech recognition is active and the user can speak a distance immediately

#### Scenario: Manual entry via "Eingeben" button

- **WHEN** the user taps the "Eingeben" button after a target announcement
- **THEN** the app shows the numpad and speech recognition runs in parallel

### Requirement: End session via button at any time

The app SHALL offer a "Beenden" button in every state of the running session, through which the user can conclude the session. When ending, the running recording is stopped.

#### Scenario: Ending during speech recognition

- **WHEN** the user taps "Beenden" during the correction phase
- **THEN** the current draft is discarded, the recording stopped and the session ended
