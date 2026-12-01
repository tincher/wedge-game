# Spec Delta

## ADDED Requirements

### Requirement: English server messages are CI/E2E-verified

The English message rule SHALL be secured in two stages: (1) pytest tests against the app factory (test client) assert identical status codes, headers and English `detail` texts for every cataloged error case with `Accept-Language: de`, `en` and without a header; (2) the deployment spec `app/e2e/deployment.spec.js` checks as a smoke step against the started stack that the same rejection case (401 without/wrong secret) returns the same status and the same English message text with and without `Accept-Language`. In addition, a client-side Playwright spec proves that the German-pinned interface shows English error texts when a server export fails (see `ui-internationalization`). No test may need real user data for this.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), and the smoke block of the deployment spec contains the language check (skipped without `E2E_BASE_URL` as before)

#### Scenario: pytest ignores the language header

- **WHEN** `varlock run -- uv run --project server pytest` is executed
- **THEN** tests with `Accept-Language: de`, `en` and without a header exist for auth 401 and export 404 cases, each asserting identical status codes and the same English text

#### Scenario: Smoke against the live stack

- **WHEN** the deployment spec sends the same unauthorized request against `E2E_BASE_URL` with and without `Accept-Language: de`
- **THEN** the status is 401 both times, the `WWW-Authenticate` header is identical and the message is the same English text both times

#### Scenario: German client shows an English export error

- **WHEN** the German-pinned interface triggers a server export against an unreachable server or with a wrong secret
- **THEN** the message shows an English error text without a German error fragment
