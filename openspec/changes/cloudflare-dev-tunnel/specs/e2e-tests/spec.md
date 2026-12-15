# Spec Delta

## ADDED Requirements

### Requirement: Deployment smoke covers the dev tunnel profile and derived auth

E2E coverage SHALL combine the Playwright deployment smoke `app/e2e/deployment.spec.js` (compose model via `docker compose --profile dev-tunnel config --format json`, no live Cloudflare connection, existing production tunnel checks unchanged) with server pytest coverage in `server/tests/test_dev_tunnel_auth.py`. No shared Playwright helper is needed because no app screen changes.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), and `app/e2e/deployment.spec.js` remains skipped without `E2E_BASE_URL` as before

#### Scenario: Dev tunnel service is in the compose model

- **WHEN** `app/e2e/deployment.spec.js` reads `docker compose --profile dev-tunnel config --format json`
- **THEN** the model contains `cloudflared-dev` with profile `dev-tunnel`, a pinned `cloudflare/cloudflared` image tag (not `latest`), no published ports, `restart: unless-stopped`, no token requirement and the internal target `http://web:80`

#### Scenario: Dev tunnel profile stays out of default and production starts

- **WHEN** the spec reads `docker compose config --services`
- **THEN** `cloudflared-dev` is absent from the default services, while `cloudflared` remains exclusive to the `tunnel` profile and the existing production tunnel scenarios pass unchanged

#### Scenario: Server tests cover host-derived auth

- **WHEN** `varlock run -- uv run --project server pytest` is executed from the repo root
- **THEN** `server/tests/test_dev_tunnel_auth.py` passes and proves that `*.trycloudflare.com` hosts derive magic-link base, WebAuthn `rpId` and expected origin, while non-tunnel and lookalike hosts keep the configured values
