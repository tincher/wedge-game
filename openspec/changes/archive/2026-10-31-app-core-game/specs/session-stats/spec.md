# Spec Delta

## Purpose

Shows at the end of a practice session the hit quality of the day: share of shots within the miss threshold and average absolute deviation – each across all shots and broken down per club.

## ADDED Requirements

### Requirement: Statistics after session end

After ending a session, the app SHALL automatically show the summary of this session.

#### Scenario: Summary appears

- **WHEN** the user ends a running session
- **THEN** the statistics view of the session is shown without a further user step

### Requirement: Hit-quality metrics

The statistics SHALL show for all shots of the session and separately per used club: (a) share of shots with absolute deviation ≤ miss threshold in percent, (b) average absolute deviation. Comparison and display happen in the active display unit.

#### Scenario: Metrics overall and per club

- **WHEN** a session with 10 shots (club SW: 6, club GW: 4) is ended, 5 of them within the threshold
- **THEN** the statistics show 50 % within the threshold overall plus the Ø deviation, as well as the corresponding two values separately for SW and for GW

### Requirement: Empty session

For a session without shots, the statistics SHALL show an understandable note instead of the metrics.

#### Scenario: Session ended without shots

- **WHEN** a session is ended without a single stored shot
- **THEN** a note such as "Keine Schläge aufgezeichnet" appears instead of percentage values

### Requirement: Offline availability

The statistics MUST be calculated entirely locally from the stored data, without network access.

#### Scenario: Statistics in airplane mode

- **WHEN** a session is ended in airplane mode
- **THEN** the complete statistics are shown correctly
