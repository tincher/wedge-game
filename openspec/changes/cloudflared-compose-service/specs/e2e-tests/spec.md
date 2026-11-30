## ADDED Requirements

### Requirement: Deployment smoke proves loopback binding and tunnel service

Since this change only modifies deployment configuration and introduces no new browser-visible behavior, the E2E coverage happens as a smoke step in the existing Playwright spec `app/e2e/deployment.spec.js` – no new spec is created. The spec SHALL check the resolved compose model instead of presupposing a running tunnel connection to Cloudflare: it reads `docker compose --profile tunnel config --format json` and proves on it the loopback binding of the static container as well as the configuration of the tunnel container. The existing scenarios (app shell, service worker, Vosk model, same-origin `/api/health`, persistence across container recreation) MUST remain unchanged. As before, the `E2E_BASE_URL` guard applies: without the variable set, `npm run test:e2e` stays green unchanged.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), and `app/e2e/deployment.spec.js` is skipped without `E2E_BASE_URL` as before

#### Scenario: Static container binds only to loopback

- **WHEN** the stack runs and `app/e2e/deployment.spec.js` reads the resolved compose model
- **THEN** the only host binding of the `web` service is a `127.0.0.1:<WEDGE_HTTP_PORT>` mapping to container port `80`, and no `0.0.0.0` binding exists

#### Scenario: Tunnel service is configured in the profile and without ports

- **WHEN** the spec executes `docker compose --profile tunnel config --format json`
- **THEN** the model contains a `cloudflared` service with the profile `tunnel`, a pinned image tag (not `latest`), without a `ports` entry and with `restart: unless-stopped`

#### Scenario: Tunnel ingress targets the internal service

- **WHEN** the spec checks the compose configuration of the tunnel service
- **THEN** the label `wedge.tunnel.ingress` names the internal service name of the static container (`http://web:80`) and no host port such as `localhost:8080`

#### Scenario: Running tunnel container without published ports

- **WHEN** the stack is started via the profile `tunnel` with `WEDGE_TUNNEL_TOKEN` set and the spec reads `docker compose --profile tunnel ps --format json`
- **THEN** the tunnel container is `running` and reports no published ports; without the token set the spec skips this scenario instead of failing

#### Scenario: Existing deployment scenarios remain

- **WHEN** `E2E_BASE_URL=http://localhost:8080 npx playwright test e2e/deployment.spec.js` is executed against the started stack
- **THEN** the previous scenarios for app shell, service worker, Vosk model, same-origin `/api/health` and persistence pass unchanged
