## MODIFIED Requirements

### Requirement: Threshold unit in label and hint

The app SHALL continue to store the absolute tolerance in `thresholdUnit` (semantics unchanged, `session-tolerance`). The visible label SHALL be **„Toleranz“** and spell out the unit (e.g. „Toleranz (Meter)“, in percent mode „(%)“). The hint SHALL explain in one sentence when a shot counts as a hit, then name the stored unit and state the equivalent in the active display unit rounded to at most one decimal place, when the latter differs. The index summary SHALL state display unit and tolerance separately (e.g. „Yards · Toleranz 5 m“).

#### Scenario: Label and hint explain the stored unit

- **WHEN** the display unit is yards and units and tolerance is opened
- **THEN** the label reads „Toleranz (Meter)“, and the hint explains the hit term, names meters as the stored unit as well as the equivalent in yards (5,5 yd)

#### Scenario: Percent mode stays with percent

- **WHEN** the user selects the percentage mode
- **THEN** the label reads „Toleranz (%)“, and the hint names the share of the target distance without a distance unit

#### Scenario: Index separates display unit and tolerance

- **WHEN** the user opens the index with display unit yards and absolute tolerance 5 m
- **THEN** the summary reads „Yards · Toleranz 5 m“

#### Scenario: Hit term is explained

- **WHEN** the user opens the subpage „Einheit und Schwelle“
- **THEN** the hint contains a sentence saying that a shot counts as a hit when its deviation is at most the tolerance
