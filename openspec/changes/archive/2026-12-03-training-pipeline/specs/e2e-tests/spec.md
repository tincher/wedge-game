# Spec Delta

## Purpose

`training-pipeline` is a pure server change: the proposal states "No app changes",
so there is no training UI and no browser-visible behaviour in this change.
Following `AGENTS.md` ("pure server/config changes cover E2E as CI/smoke steps in
the same delta spec"), this delta covers the training path as server-side
smoke/CI coverage instead of a Playwright spec. The model-guided target
announcements in the app belong to `model-inference-app` and are verified by that
change's E2E delta; no `app/e2e` spec and no voice mocks are added here.

## ADDED Requirements

### Requirement: The training → registry → endpoint path is covered end to end on the server

The training path SHALL be verified without a browser: pytest seeds a database,
runs the training pipeline (the same functions the CLI calls), asserts the
exported artifact and the registry row, and reads both endpoints through
FastAPI's `TestClient`. The concrete modules are
`server/tests/test_training_export.py` (export, registry, unknown format,
reproducibility, ClearML fallback, CLI user targeting) and
`server/tests/test_model_api.py` (`GET /api/model/{club_id}`, `GET /api/models`,
404, freshness without restart, cross-user isolation). `server/tests/test_db.py`
additionally asserts that the registry table exists after `init_schema()` (the
same call the app factory and the CLI make).

#### Scenario: CI gate runs the training and model API suites
- **WHEN** `varlock run -- uv run --project server pytest` is executed
- **THEN** all tests pass (0 failures), including `test_training_export.py` and `test_model_api.py`

#### Scenario: Training creates the artifact and the registry, the endpoints serve them
- **WHEN** a seeded database is trained (CLI or pipeline) and `GET /api/model/<club_id>` and `GET /api/models` are called with the owner's credentials
- **THEN** the model file exists under `server/models/<user_id>/<club_id>/`, the registry row points at it, `GET /api/model/<club_id>` returns the complete model JSON (`club_id`, `club_name`, `unit`, `threshold`, `epsilon`, `generated_at`, `sample_count`, `weights`) and `GET /api/models` lists the club with `club_id`, `club_name`, `generated_at`, `sample_count`

#### Scenario: Untrained and foreign clubs answer 404
- **WHEN** `GET /api/model/<club_id>` is called for a club without a model, or for a club that belongs to another user
- **THEN** the endpoint answers HTTP 404 with the English text "No model is registered for club …" and never returns the other user's model

#### Scenario: No app E2E spec is added by this change
- **WHEN** the change is implemented
- **THEN** `app/e2e/` contains no spec file for this change and the existing suite still passes unchanged via `cd app && npm run test:e2e`

#### Scenario: Model-guided announcements stay with model-inference-app
- **WHEN** the app-side behaviour (download the model, choose targets by weight, fall back to uniform on 404) is to be verified in a browser
- **THEN** that verification comes from the `model-inference-app` E2E delta, not from this change
