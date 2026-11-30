# Spec Delta

## MODIFIED Requirements

### Requirement: Configure miss threshold

The app SHALL make the miss threshold configurable as the default for new sessions – consisting of mode and value. Mode `absolut`: a distance in the active display unit (default 5 m), integer. Mode `prozentual`: a share of the target distance in percent, decimal values allowed (e.g. 7.5 %). The threshold serves the statistics evaluation and later the miss definition in training. Every session receives its own, unchangeable copy of the threshold at start (capability `practice-session`).

#### Scenario: Change threshold

- **WHEN** the user changes the default value or mode of the miss threshold in the settings
- **THEN** every newly started session uses the new threshold as pre-assignment; already running or ended sessions keep their stored threshold

#### Scenario: Configure percentage threshold

- **WHEN** the user sets the mode to percentage and enters 7.5 as the value
- **THEN** the default for new sessions is a tolerance of 7.5 % of the target distance

#### Scenario: Absolute threshold remains integer

- **WHEN** the user enters a non-integer value in absolute mode
- **THEN** the app shows an error message and does not save the value
