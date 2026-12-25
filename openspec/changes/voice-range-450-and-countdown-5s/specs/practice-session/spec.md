# Delta: practice-session

## MODIFIED Requirements

### Requirement: Result capture with confirmation

The app SHALL enable entering the actual distance via a numeric input. In addition, the app SHALL continuously listen for spoken distances during the entire session. After recognizing a value or after a manual entry, the app waits 5 seconds for a correction; on silence, the shot is stored automatically with target distance, actual distance, unit, mode and timestamp.

#### Scenario: Confirming input stores the shot

- **WHEN** the app announces the target 80, the user says "dreiundsiebzig" and stays silent for 5 seconds
- **THEN** the shot is stored with target distance 80 and actual distance 73

#### Scenario: Correcting input discards the draft

- **WHEN** the app announced the value 73 and the user taps "Korrigieren" during the correction phase
- **THEN** the current draft is discarded and a new input is possible

#### Scenario: Manual input stores the shot

- **WHEN** the user enters 73 via the numpad in the result step and no further input follows for 5 seconds
- **THEN** the shot is stored with actual distance 73

#### Scenario: No auto-save before 5 seconds

- **WHEN** the app announced the value 73 and 3 seconds pass without further input
- **THEN** the shot is not stored yet; it is stored only after the full 5-second correction phase

## REMOVED Requirements

### Requirement: Valid inputs before the start

**Reason**: Replaced by "Valid input before the start up to 450" with the raised voice-input range bound (1–450) and updated scenarios; all other validation rules are unchanged.

**Migration**: Inline validation, integer/positive range rules, Min < Max, tolerance validation, decimal comma handling, no window.alert and aria-describedby remain covered by the ADDED requirement.

## ADDED Requirements

### Requirement: Valid input before the start up to 450

The card SHALL validate min/max and tolerance before the start and show errors inline at the affected row with `aria-invalid`, focus in the field, and a locked primary action until fixed. `window.alert` MUST NOT be used. Min/Max MUST be integers with `Min < Max` and > 0; with voice input active the range MUST lie within 1–450, otherwise 1–999. Tolerance and decimal comma rules stay unchanged; a locked action's reason SHALL be linked via `aria-describedby`.

#### Scenario: Invalid range shows an inline error

- **WHEN** the user enters min 200 and max 150 and taps „Session starten“
- **THEN** an error text appears below the range row, both fields are marked as invalid, focus stands in the affected field, and no session starts

#### Scenario: Range up to 450 with active voice is accepted

- **WHEN** voice input is active and the user enters min 100 and max 450
- **THEN** the hint names 1 to 450, the start is not blocked, and the session stores rangeMax 450

#### Scenario: Range above 450 with active voice

- **WHEN** voice input is active and the user enters max 500
- **THEN** the card shows an error naming the upper bound 450, and the start stays locked

#### Scenario: Decimal comma is not silently removed

- **WHEN** the user enters „12,5“ in the percentage tolerance field
- **THEN** the value is taken over as 12.5 or rejected with an inline error, never stored as 125
