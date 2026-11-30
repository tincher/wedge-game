# Spec Delta

## ADDED Requirements

### Requirement: E2E test covers the training → model download path

Since the training pipeline runs server-side (pytest covers CLI/weighting/endpoints), a Playwright E2E test (`app/e2e/training-pipeline.spec.js`) SHALL verify the complete path in the browser against a lightweight HTTP stub started locally in the test: the training artifact is served as model JSON, the app loads it via `GET /api/model/<club_id>` and plays a session with model-guided announcements. The stub replaces the real server (`page.route` on `**/api/model/**`), the training itself remains on the pytest side.

#### Scenario: All E2E tests run green
- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `training-pipeline.spec.js`

#### Scenario: From training to the model in the app
- **WHEN** a model JSON (as created by the `uv run train` export: `club_id`, `unit: "m"`, `weights`, `generated_at`, `sample_count`) is served via `page.route('**/api/model/<club_id>')`, the app loads the model in setup and starts a session
- **THEN** the target announcements appear according to the model weights (with a unique maximum weight deterministically this value), the model is cached locally

#### Scenario: Model overview in setup
- **WHEN** `GET /api/models` answers with a list of entries
- **THEN** the model status display shows the known clubs with generation date

#### Scenario: 404 without trained model
- **WHEN** `GET /api/model/<club_id>` returns 404
- **THEN** the target selection remains uniform random in the configured range; the app keeps recording normally
