# Spec Delta

## ADDED Requirements

### Requirement: E2E suite stays green with a varlock-configured server

Since `varlock-env-config` provides for no app code change, the existing Playwright suite SHALL ensure that the app runs with a server that was started via `varlock run --` with validated, typed configuration. The E2E aspect is a smoke test (`app/e2e/env-config.spec.js`, optionally as a CI step): server via `varlock run -- uv run uvicorn …`, app build via `vite preview`; it is checked that the health check and a sync/export endpoint are reachable via the server configured this way and that sensitive values do not end up in logs.

#### Scenario: All E2E tests run green
- **WHEN** the server has been started via `varlock run --` and `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures)

#### Scenario: Server starts only with valid configuration
- **WHEN** `varlock run -- uv run uvicorn server.api:create_app --factory …` is executed with an invalid value (e.g. non-numeric `WEDGE_PORT`)
- **THEN** the start aborts with an error message that names the variable and expected type; without the `varlock run` prefix the start also fails (no silent defaults) – checked as a shell/CI step, not as a Playwright test

#### Scenario: Secret redaction in server logs
- **WHEN** the server runs via `varlock run --` and a process outputs the value of `WEDGE_SYNC_SECRET`
- **THEN** the log output shows the redacted value, not the secret (shell/CI step)

#### Scenario: App behavior unchanged
- **WHEN** the app runs against the varlock-configured server (health check green)
- **THEN** session flow and offline operation work as specified in the rest of the E2E suite
