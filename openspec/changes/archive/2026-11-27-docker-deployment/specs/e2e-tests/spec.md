# Spec Delta

## ADDED Requirements

### Requirement: E2E suite checks the production build behind the Caddy proxy

The Playwright E2E suite (`app/e2e/deployment.spec.js`) SHALL run against the production-like stack: `docker compose up -d` (Caddy on a test port, e.g. 8080, proxies `/api/*` to the FastAPI container), Playwright `baseURL` set to this port via env override. This ensures that the production build (service worker, precache incl. Vosk model, same-origin `/api`) works in the container setup – not only under `vite preview`.

#### Scenario: All E2E tests run green
- **WHEN** the stack is running and `E2E_BASE_URL=http://localhost:8080 npx playwright test e2e/deployment.spec.js` is executed
- **THEN** all tests pass (0 failures)

#### Scenario: App shell and service worker from the container
- **WHEN** the app is loaded under the Caddy port and the service worker is activated
- **THEN** the app shell, `sw.js` and the Vosk model zips are reachable via Caddy (no 404, correct MIME type); after `context.setOffline(true)` + reload the app works (offline-first also in the deployment)

#### Scenario: Same-origin API routing via Caddy
- **WHEN** `GET /api/health` is called via the Caddy port
- **THEN** the FastAPI container responds with `{"status": "ok"}` (proxy rule `/api/*` applies, no CORS needed)

#### Scenario: Persistence across container restart
- **WHEN** data is stored via the API, `docker compose up -d --force-recreate` is executed and the data is queried again
- **THEN** the data stock is unchanged (SQLite volume)

Note: This spec only runs when the stack is started locally (guard via `process.env.E2E_BASE_URL` or `test.skip`), so that `npm run test:e2e` remains green unchanged without Docker.
