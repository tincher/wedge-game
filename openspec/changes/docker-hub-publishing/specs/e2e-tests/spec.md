## ADDED Requirements

### Requirement: Deployment smoke proves the pull-based compose model

Since this change only adds publishing and a second compose file (no new browser-visible behaviour), the coverage happens as a smoke step in the existing Playwright spec `app/e2e/deployment.spec.js` – no new spec is created. The spec SHALL read the resolved model `docker compose -f docker-compose.pull.yml config --format json` (with the tunnel profile where needed) and prove on it that the deployment references the published images and keeps every guarantee of the build file. It MUST reuse the existing `compose()`/`tunnelComposeConfig()` helpers and stay behind the existing `E2E_BASE_URL` guard, so `npm run test:e2e` without a started stack stays green and skips the spec as before. The new scenarios MUST NOT require a Docker Hub pull or a registry login: they assert the resolved model, not a running registry.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), and `app/e2e/deployment.spec.js` is skipped without `E2E_BASE_URL` as before

#### Scenario: Pull file references the published images without building

- **WHEN** `app/e2e/deployment.spec.js` runs against the started stack and reads `docker compose -f docker-compose.pull.yml config --format json`
- **THEN** `services.web.image` matches `^bigmcjoe/wedge-game-web:[^:]+$`, `services.server.image` matches `^bigmcjoe/wedge-game-server:[^:]+$`, and neither service has a `build` entry

#### Scenario: Pull file keeps the pinned server values and the loopback port

- **WHEN** the spec resolves the pull file with the host values `WEDGE_HOST=127.0.0.1`, `WEDGE_DB_PATH=server/data/wedge.db` and `WEDGE_ENV=development` exported
- **THEN** the resolved `server` environment still contains `0.0.0.0`, `/data/wedge.db` and `production`, and `web` has exactly one port mapping with `host_ip: 127.0.0.1` to container port `80`

#### Scenario: Pull file keeps the tunnel service and the volume

- **WHEN** the spec reads the model of the pull file with the tunnel profile
- **THEN** `cloudflared` is present with the profile `tunnel`, a pinned image tag (not `latest`), `restart: unless-stopped`, no published ports and the label `wedge.tunnel.ingress: http://web:80`, while `server` mounts the named volume `wedge-data` at `/data` and keeps the healthcheck on `/api/health`

#### Scenario: Pull file stays invisible to the default stack

- **WHEN** the spec executes `docker compose config --services` without `-f`
- **THEN** the default file set still resolves to `web` and `server` (plus `cloudflared` only in the tunnel profile), and the build-based model with `wedge-game-web:local` / `wedge-game-server:local` is unchanged

### Requirement: CI smoke proves the publishing layout and the fail-closed push script

Because the publishing workflow itself cannot run inside the Playwright suite, its assurances SHALL be covered as Docker-free structure/smoke steps, next to the existing repo-root structure tests (`server/tests/test_compose_container_values.py` precedent). The structure test `server/tests/test_workflow_layout.py` SHALL prove the single-source workflow placement and the Gitea shadowing rule; a shell smoke SHALL prove that `scripts/docker-push.sh` fails closed without the required `DOCKERHUB_NAMESPACE` and without git, and that the workflow never opts into an unstamped build; the compose-value guard SHALL include `docker-compose.pull.yml`. No step may require Docker, a registry login or network access.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), and the CI/structure steps below run in addition as part of `varlock run -- uv run --project server pytest` or as CI `run:` steps

#### Scenario: Workflow placement guard holds

- **WHEN** `server/tests/test_workflow_layout.py` runs
- **THEN** `.github/workflows/docker-publish.yml` exists, calls `sh scripts/docker-build.sh` and `sh scripts/docker-push.sh`, contains no `WEDGE_ALLOW_UNSTAMPED`, no `docker compose` command and no literal namespace fallback, and `.gitea/workflows/` is either absent or holds a byte-identical mirror of that file with no additional workflow files

#### Scenario: Push script aborts without the required namespace

- **WHEN** `env -u DOCKERHUB_NAMESPACE /bin/sh scripts/docker-push.sh` runs
- **THEN** it exits non-zero with an English `docker-push:` message naming `DOCKERHUB_NAMESPACE` and where to set it, and nothing is tagged or pushed – no Docker, git or registry login needed

#### Scenario: Push script fails closed without git

- **WHEN** `scripts/docker-push.sh` is executed as `DOCKERHUB_NAMESPACE=bigmcjoe env PATH=/nonexistent /bin/sh scripts/docker-push.sh`, so that its `command -v git` cannot resolve
- **THEN** it exits non-zero with an English `docker-push:` message naming the missing checkout, and nothing is tagged or pushed

#### Scenario: Compose value guard covers the pull file

- **WHEN** `server/tests/test_compose_container_values.py` runs
- **THEN** `docker-compose.pull.yml` is part of `COMPOSE_FILES`, its literal server environment equals the pinned values, and no `${WEDGE_HOST` / `${WEDGE_DB_PATH` / `${WEDGE_ENV` interpolation appears in it

#### Scenario: Server suite stays green

- **WHEN** `varlock run -- uv run --project server pytest` is executed
- **THEN** all tests run green, including the new workflow-layout guard and the extended compose-value guard
