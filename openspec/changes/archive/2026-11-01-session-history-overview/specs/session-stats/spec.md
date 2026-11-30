# Spec Delta

## MODIFIED Requirements

### Requirement: Hit-quality metrics

The statistics SHALL show for all shots of the session and separately per used club: (a) share of shots with absolute deviation ≤ miss threshold in percent, (b) average absolute deviation. Per club the club name is shown; if it is missing, an understandable placeholder (e.g. "Unbekannter Schläger") SHALL appear instead of "undefined". Comparison and display happen in the active display unit.

#### Scenario: Metrics overall and per club

- **WHEN** a session with 10 shots (club SW: 6, club GW: 4) is ended, 5 of them within the threshold
- **THEN** the statistics show 50 % within the threshold overall plus the Ø deviation, as well as the corresponding two values separately for SW and for GW

#### Scenario: Club name instead of undefined

- **WHEN** the statistics render one row per club
- **THEN** every row contains the stored club name (or, for old data, the name from the session, or as the last fallback "Unbekannter Schläger") – never the text "undefined"

## ADDED Requirements

### Requirement: Access to past sessions

The session summary SHALL be callable not only after ending the running session, but also for any past session from the sessions overview (capability `session-history`).

#### Scenario: Review from the history

- **WHEN** the user selects a past session in the sessions overview
- **THEN** the statistics view of this session is shown with all its shots
