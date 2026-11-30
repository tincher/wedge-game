# Spec Delta

## ADDED Requirements

### Requirement: E2E suite covers the model-guided target announcement

The Playwright E2E suite (`app/e2e/model-inference.spec.js`) SHALL test the complete app path against the built bundle: `page.route('**/api/model/<club_id>', …)` delivers a controlled model JSON (or 404), so that no trained server is needed. Tested are model download/status in setup, the model-guided target announcement in the session and the random fallback.

#### Scenario: All E2E tests run green
- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `model-inference.spec.js`

#### Scenario: Load model and show status
- **WHEN** in session setup "Modell laden" (`#load-model`) is clicked for the selected club and `GET /api/model/<club_id>` delivers a valid model JSON
- **THEN** exactly one request goes to the endpoint; the status display shows "Modell aktiv" with generation date (`generated_at`) and sample size (`sample_count`); the model is stored locally in IndexedDB (reload: status stays "Modell aktiv", no renewed download needed)

#### Scenario: 404 and network errors show notices
- **WHEN** the endpoint answers 404 or is offline and "Modell laden" is clicked
- **THEN** a corresponding notice appears (no model present / not reachable); a previously loaded model remains unchanged

#### Scenario: Model-guided announcement follows the weights
- **WHEN** a model is loaded whose weights lie entirely on one distance (e.g. 80 m at range 60–110) and a session is started
- **THEN** every target announcement (`.target-value`) is 80 (converted into display unit); the badge "Modell aktiv" (`.model-badge`) is visible in the announcement view

#### Scenario: Fallback without model remains uniform random in the range
- **WHEN** no model is loaded (endpoint 404) and several sessions/shots are played
- **THEN** the announced targets lie within the configured range; the badge "Modell aktiv" is not visible

#### Scenario: Recording continues unchanged with the model
- **WHEN** a model-guided session with shots is ended
- **THEN** the shots are stored locally (`pending`) and appear in the history/summary – the app does not train itself
