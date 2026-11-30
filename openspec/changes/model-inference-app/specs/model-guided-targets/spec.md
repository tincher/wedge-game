# Spec Delta

## Purpose

Controls the target announcement with a model loaded from the server and stored locally: distances with a high miss frequency are suggested for practice more often – usable offline, with random fallback and transparent status display.

## ADDED Requirements

### Requirement: Model download at the push of a button

In session setup the app SHALL provide a button for loading the current model for the selected club (`GET /api/model/{club_id}` of the configured server URL). A successfully loaded model is stored locally in IndexedDB; loading again replaces the previous one. The download requires network, using it afterwards does not.

#### Scenario: Load model successfully

- **WHEN** the server provides a model for the club and the user presses the load button
- **THEN** the model is stored locally and the status display shows the generation date and sample size of the model

#### Scenario: No model on the server

- **WHEN** the server answers with HTTP 404
- **THEN** the app shows an understandable notice ("Noch kein Modell verfügbar"), a possibly existing older local model is retained and stays usable

#### Scenario: Download fails

- **WHEN** the server is not reachable
- **THEN** the app shows an error message and the local model (if present) stays active unchanged

### Requirement: Weighted target selection

If a model exists for the active club, the app SHALL draw the target distance according to the model weights. The drawn distance is always within the range covered by the model.

#### Scenario: Frequently missed distance is announced more often

- **WHEN** the model carries a significantly higher weight for distance 80 m than for 100 m and many target announcements occur
- **THEN** 80 m (or its display equivalent) is announced significantly more often than 100 m

#### Scenario: Announcement stays within the model range

- **WHEN** a target distance is drawn via the model
- **THEN** it lies within the distance range that the model covers

### Requirement: Random fallback without model

If no model exists for the active club, the target selection MUST be uniformly random from the configured range (behavior according to `practice-session`).

#### Scenario: No model loaded

- **WHEN** no local model exists for the club and a target announcement occurs
- **THEN** the distance is drawn uniformly at random from the range

### Requirement: Display in active unit

The model-guided target distance (base unit meters) SHALL be converted into the active display unit and rounded to whole numbers for announcement and display.

#### Scenario: Model in meters, display in yards

- **WHEN** the model delivers the distance 80 m and the display unit is yards
- **THEN** the app announces and shows 87 yards

### Requirement: Model status and transparency

The app SHALL show in session setup whether a model is active, including generation date and sample size. If the range covered by the model deviates from the currently configured range, a notice SHALL be shown.

#### Scenario: Status visible

- **WHEN** a model is active and the user opens session setup
- **THEN** they see "Modell aktiv", the generation date and the number of training shots

### Requirement: Recording remains unchanged

Model-guided shots MUST be recorded locally with target and actual distance as before (sync status `pending`). The app SHALL not perform any training or model update.

#### Scenario: Model-guided shot is recorded

- **WHEN** a shot is played on a model-guided announcement and confirmed
- **THEN** it is stored locally like any other shot with all mandatory fields and status `pending`

### Requirement: Offline use of the model

A loaded model SHALL be usable for target announcements without a network connection.

#### Scenario: Model announcements in airplane mode

- **WHEN** the model was loaded beforehand and the device is in airplane mode
- **THEN** the target announcements continue to be model-guided
