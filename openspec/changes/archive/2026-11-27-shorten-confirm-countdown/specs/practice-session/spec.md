# Delta: practice-session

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
