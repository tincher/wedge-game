# Spec Delta

## MODIFIED Requirements

### Requirement: Session setup

When opening the app, the user SHALL select a club, confirm or adjust the distance range (pre-filled from the club configuration), choose the mode Carry or Total (default: Carry) and confirm or adjust the miss threshold for this session. The threshold is pre-filled from the settings (mode and value); an absolute value is converted into the unit of the session. After that the session begins. The session SHALL store threshold mode, value and unit permanently with itself; after the start they are unchangeable. A subsequent adjustment of the threshold in the session summary is not provided.

#### Scenario: Start session with defaults

- **WHEN** the user selects a club and confirms without changes
- **THEN** the session starts with the configured range of the club, the mode Carry and the miss threshold configured in the settings

#### Scenario: Adjust range only for this session

- **WHEN** the user changes the range values in the setup before starting the session
- **THEN** the session uses the adjusted range without changing the stored club configuration

#### Scenario: Adjust threshold only for this session

- **WHEN** the user changes the threshold mode or value in the setup before starting the session
- **THEN** the session uses the adjusted threshold without changing the stored settings

#### Scenario: Threshold becomes part of the session

- **WHEN** a session is started with an adjusted threshold and opened again later
- **THEN** the threshold chosen at start (mode, value, unit) is stored unchanged with the session

#### Scenario: Absolute threshold follows the session unit

- **WHEN** the default is 5 m and a session is started in the unit yards
- **THEN** the absolute threshold value is stored in yards for this session (exact conversion, no rounding of the stored value)
