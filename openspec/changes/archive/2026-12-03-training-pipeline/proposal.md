# Proposal

## Why

The target announcements should become adaptive: distances that the user frequently misses should be trained more often. That requires a reproducible training pipeline on the server that creates a weighted distance distribution per club from the synchronized shots and provides it to the app for download. The concrete model class deliberately stays open; v1 implements a transparent, weighted histogram behind an interchangeable export interface.

## What Changes

- **Training CLI** (`uv run train …`): reads the SQLite database, filters on mode Carry, trains per club (from a configurable minimum shot count, default 30)
- **Weighting**: miss = absolute deviation above threshold (default 5 m, configurable); weight of a distance proportional to the miss frequency with Laplace smoothing (unplayed distances keep a residual weight); additionally an exploration mix with uniform distribution (ε, default 0.15)
- **Export**: JSON model (club, unit meters, threshold, ε, timestamp, sample size, weights per distance) under `server/models/<club_id>/`, plus a model registry in the database (pointer to the respective current model); export via a format interface that can later also serve ONNX
- **ClearML optional**: if the package is available and configured, parameters, metrics and the model artifact are logged; if not, training continues unchanged (warning)
- **Server endpoints**: `GET /api/model/{club_id}` (current model as JSON, 404 if none exists) and `GET /api/models` (overview)

## Capabilities

### New Capabilities

- `e2e-tests`: Playwright E2E coverage of the change (see `specs/e2e-tests/spec.md`)

- `distance-model-training`: Creates a reproducible, weighted distance distribution (miss frequency) per club from the stored shots and exports it as a model artifact
- `model-distribution`: Provides the respective current model per club over HTTP for download

### Modified Capabilities

None.

## Impact

- `server/`: new subpackage `training/` (CLI, data preparation, weighting, export, optional ClearML), two new API endpoints, DB table `models` (registry), storage `server/models/` (gitignored)
- No app changes (the download comes in `model-inference-app`)
- Builds on `server-sync` (data basis) and `setup-project` (uv structure)
