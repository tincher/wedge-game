# Spec Delta

## MODIFIED Requirements

### Requirement: Hit-quality metrics

The statistics SHALL show for all shots of the session and separately per used club: (a) share of shots within the session's own miss threshold in percent, (b) average absolute deviation. A shot is within the threshold depending on the session's stored mode: `absolut` – absolute deviation ≤ threshold value; `prozentual` – absolute deviation ≤ target distance × threshold value / 100. The comparison SHALL be exact and without rounding (including the unit conversion of the threshold value); the display of the Ø deviation remains rounded as before. Per club the club name is shown; if it is missing, an understandable placeholder (e.g. "Unbekannter Schläger") SHALL appear instead of "undefined". Comparison and display happen in the active display unit.

#### Scenario: Metrics overall and per club

- **WHEN** a session with 10 shots (club SW: 6, club GW: 4) is ended, 5 of them within the threshold
- **THEN** the statistics show 50 % within the threshold overall plus the Ø deviation, as well as the corresponding two values separately for SW and for GW

#### Scenario: Percentage threshold

- **WHEN** a session with a percentage threshold of 10 % contains a shot with target 80 and actual 74 (deviation 6)
- **THEN** the shot counts as within the threshold, since 6 ≤ 80 × 10 / 100 = 8

#### Scenario: Absolute threshold in comparison

- **WHEN** a session with an absolute threshold of 5 yd contains the same shot (target 80, actual 74, deviation 6)
- **THEN** the shot counts as outside the threshold, since 6 > 5

#### Scenario: Exact comparison without rounding

- **WHEN** the absolute threshold is stored in a different unit than the display unit and the converted threshold is not an integer
- **THEN** the exact (unrounded) comparison decides within/outside

#### Scenario: Club name instead of undefined

- **WHEN** the statistics render one row per club
- **THEN** every row contains the stored club name (or, for old data, the name from the session, or as the last fallback "Unbekannter Schläger") – never the text "undefined"
