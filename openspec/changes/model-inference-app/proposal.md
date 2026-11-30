# Proposal

## Why

The models trained on the server should control the target announcements in the app: distances with a high miss frequency are announced more often. The model runs exclusively locally in the app – training still happens only on the server; the app records all shots unchanged so that the next training has better data.

## What Changes

- **Model download at the push of a button**: In session setup, the current model can be loaded from the server for the selected club (`GET /api/model/{club_id}`); it is stored locally in IndexedDB (including the retrieval time)
- **Model-guided target announcement**: If a model exists for the active club, the target distance is drawn according to the model weights (the exploration share is already contained in the model); without a model it stays uniform random
- **Unit bridge**: The model delivers distances in meters; the announcement happens in the active display unit (conversion as before)
- **Model status in the UI**: Display whether a model is active, with generation date and sample size; notice when the model range deviates from the currently configured range; loading again updates the model
- **Recording continues**: Every model-guided shot is stored locally as before (sync status `pending`) – the app never trains itself

## Capabilities

### New Capabilities

- `e2e-tests`: Playwright E2E coverage of the change (see `specs/e2e-tests/spec.md`)

- `model-guided-targets`: Model-guided selection of the target distance with local model cache, random fallback and transparent status display

### Modified Capabilities

None – `practice-session` already defines the target selection with the restriction "provided no adaptive model is active"; this capability delivers exactly that model case.

## Impact

- `app/`: module for model retrieval/storage (IndexedDB store `models`), sampling module, UI extension in session setup, intervention in the target selection of the state machine
- No server changes (endpoints come from `training-pipeline`)
- Builds on `app-core-game` (game flow, units) and `training-pipeline` (model contract); upload remains unchanged (`server-sync`)
