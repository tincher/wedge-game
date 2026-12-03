# distance-model-training Specification

## Purpose

Creates a reproducible, weighted distribution over the distances per club from the synchronized shots – distances with a high miss frequency are suggested for training more often – and exports it as a machine-readable model artifact.

## Requirements

### Requirement: Training CLI per club

The system SHALL provide a command-line application (`uv run train`) that runs the training for a specific club or for all clubs. Only shots in mode Carry are used.

#### Scenario: Training for all clubs

- **WHEN** the user starts the training without a club filter
- **THEN** a separate model is created for each club with sufficient Carry data

### Requirement: Minimum data situation

The training SHALL skip a club if fewer valid shots are present than the configured minimum count (default 30, changeable via CLI parameter), and output an understandable message.

#### Scenario: Too little data

- **WHEN** a club has only 12 Carry shots and the training runs
- **THEN** no model is exported for this club and the output names reason and shot count

### Requirement: Unit normalization

Before evaluation, the training SHALL convert all distances into the base unit meters (1 yard = 0.9144 m) and round target distances to whole meters. The exported model carries the unit meters.

#### Scenario: Mixed units in the data

- **WHEN** the database contains shots in yards and in meters
- **THEN** the model is based uniformly on meter values and declares `unit: "m"`

### Requirement: Miss weighting with smoothing

The training SHALL determine the miss frequency per integer target distance in the observed target range (miss = absolute deviation greater than the configured threshold, default 5 m) and from it form weights proportional to the miss frequency using Laplace smoothing. Unplayed distances in the range MUST keep a weight greater than zero; the weights are normalized to sum 1.

#### Scenario: Higher miss rate yields higher weight

- **WHEN** distance 80 m was missed in 70 % of the cases and distance 100 m in 20 %
- **THEN** the weight of 80 m in the exported model is higher than that of 100 m

#### Scenario: Unplayed distance keeps residual weight

- **WHEN** a distance in the observed range was never played
- **THEN** its weight in the model is greater than zero

### Requirement: Exploration mix

The exported model SHALL mix the weighted distribution with a uniform distribution: `(1 − ε) · weighted + ε · uniform`, with configurable ε (default 0.15).

#### Scenario: Exploration is included

- **WHEN** a model is exported with default ε
- **THEN** the smallest weight in the model is at least `ε / number of distances` (rounding tolerance)

### Requirement: Reproducibility

The training MUST produce identical weights for identical data and parameters.

#### Scenario: Two runs, same data

- **WHEN** the training runs twice in succession on unchanged data
- **THEN** the exported weights of both models do not differ

### Requirement: Model export and registry

The training SHALL store the model as a JSON file under `server/models/<club_id>/<timestamp>.json` with the fields `club_id`, `club_name`, `unit`, `threshold`, `epsilon`, `generated_at`, `sample_count` and `weights` (list of `distance` and `weight`), and make the registry entry of the club in the database point to this model.

#### Scenario: Export creates file and registry entry

- **WHEN** the training for a club completes successfully
- **THEN** the JSON file exists at the expected location with all fields, and the registry references it

### Requirement: Interchangeable export interface

The export SHALL run through a format abstraction (default `json`), so that further formats (e.g. ONNX) can be added later without changing the training logic. Unknown formats are rejected with an understandable error.

#### Scenario: Unknown format

- **WHEN** the training is started with an unsupported format parameter
- **THEN** it aborts with an error message without writing files

### Requirement: Optional ClearML logging

If the package `clearml` is available and configured, the training SHALL log parameters, metrics (e.g. miss rates) and the model artifact. If ClearML is not available, the training MUST still run completely and merely output a warning.

#### Scenario: Training without ClearML

- **WHEN** ClearML is not installed or not configured and the training runs
- **THEN** it ends with exit code 0, the model is exported, and a warning points to the missing logging
