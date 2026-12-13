## ADDED Requirements

### Requirement: Published images carry the commit tag and `latest`

The two images built by `scripts/docker-build.sh` SHALL be published to public Docker Hub by `scripts/docker-push.sh` as `<namespace>/wedge-game-web` and `<namespace>/wedge-game-server`, where the namespace comes from the **required** `DOCKERHUB_NAMESPACE` variable and MUST have no literal default. Each run MUST publish two tags per image: the 7-character short commit SHA (`git rev-parse --short=7 HEAD`) and `latest`. The script MUST NOT build: it retags the images produced by `scripts/docker-build.sh` and requires an already logged-in `docker login` from its caller, so the stamped image that was built is the image that lands in the registry.

#### Scenario: Publish run with a stamped build

- **WHEN** `sh scripts/docker-build.sh` succeeded in a git checkout and `sh scripts/docker-push.sh` runs with a logged-in Docker client
- **THEN** `<namespace>/wedge-game-web:<short sha>` and `<namespace>/wedge-game-server:<short sha>` are pushed, followed by the `:latest` tags of both images, and the pushed digest is the image the build produced

#### Scenario: `latest` moves only after the commit tags

- **WHEN** a publish run reaches the push phase
- **THEN** both `<short sha>` tags are in the registry before the first `latest` tag is pushed, so that a run failing in between leaves `latest` on the previous digest and never leaves web and server as a mixed pair on the same tag

#### Scenario: Failure between the tag phases leaves `latest` untouched

- **WHEN** the push fails after both SHA tags but before the `latest` tags
- **THEN** both `:<short sha>` tags exist in the registry, and `latest` still points at the previous digest

### Requirement: The push script fails closed

`scripts/docker-push.sh` MUST abort with a clear English `docker-push:` message and MUST NOT tag or push anything when `DOCKERHUB_NAMESPACE` is unset or empty, when git is unavailable, when the short SHA cannot be resolved, or when `wedge-game-web:local` / `wedge-game-server:local` is missing (the message names `sh scripts/docker-build.sh` as prerequisite). The namespace check MUST come first, so it is verifiable without git or Docker. Publishing MUST NOT offer an unstamped escape hatch comparable to `WEDGE_ALLOW_UNSTAMPED`.

#### Scenario: Missing or empty namespace aborts before anything else

- **WHEN** `scripts/docker-push.sh` runs with `DOCKERHUB_NAMESPACE` unset or empty (e.g. `env -u DOCKERHUB_NAMESPACE /bin/sh scripts/docker-push.sh`)
- **THEN** the script exits non-zero with an English `docker-push:` message naming `DOCKERHUB_NAMESPACE` and where to set it (Gitea Org/User Settings → Actions → Variables, GitHub Settings → Secrets and variables → Actions → Variables), and nothing is tagged or pushed

#### Scenario: Missing git aborts the push

- **WHEN** `scripts/docker-push.sh` runs with `DOCKERHUB_NAMESPACE` set but in an environment without git (or without a resolvable `HEAD`)
- **THEN** the script exits non-zero with an English message that names the missing checkout and states that publishing has no unstamped opt-out, and nothing is pushed

#### Scenario: Missing local image names the prerequisite

- **WHEN** `scripts/docker-push.sh` runs although `wedge-game-web:local` or `wedge-game-server:local` does not exist
- **THEN** the script exits non-zero with an English message naming the missing image and `sh scripts/docker-build.sh`, and nothing is retagged or pushed

### Requirement: Publishing workflow has a single source

The publishing workflow SHALL exist as exactly one file, `.github/workflows/docker-publish.yml`, committed only there. Gitea Actions MUST be able to run the same file through its `WORKFLOW_DIRS` default (`.gitea/workflows,.github/workflows`) without a `.gitea/workflows/` directory in the repository. Because any file in `.gitea/workflows/` would shadow the `.github` copy, that directory MUST either stay absent or contain a byte-identical mirror of the workflow and no other workflow file, enforced by a structure test.

#### Scenario: Workflow is discovered on both hosts from one file

- **WHEN** the repository contains `.github/workflows/docker-publish.yml` and no `.gitea/workflows/` directory
- **THEN** GitHub Actions runs the file from `.github/workflows/`, Gitea Actions discovers it through the first existing `WORKFLOW_DIRS` entry (`.gitea/workflows` absent, `.github/workflows` present), and `server/tests/test_workflow_layout.py` passes

#### Scenario: A shadowing `.gitea/workflows/` directory fails the guard

- **WHEN** `.gitea/workflows/` is created without a byte-identical copy of `.github/workflows/docker-publish.yml` (or with additional workflow files)
- **THEN** `server/tests/test_workflow_layout.py` fails with a message naming the shadowing rule, so the directory is either mirrored or removed

### Requirement: Publishing runs on `master` pushes and never deploys

The workflow MUST be triggered by `push` to `master` and by `workflow_dispatch`. It MUST build through `sh scripts/docker-build.sh` and push through `sh scripts/docker-push.sh` (no inline docker build in the YAML), MUST NOT set `WEDGE_ALLOW_UNSTAMPED`, MUST build `linux/amd64` only and MUST NOT contain a deployment step. It MUST read the token exclusively from `secrets.DOCKERHUB_TOKEN` and the namespace from `vars.DOCKERHUB_NAMESPACE` **without any fallback** (no `|| 'bigmcjoe'`, no literal default); the namespace MUST NOT be declared in `.env.schema`.

#### Scenario: Merge to master publishes

- **WHEN** a commit lands on `master`
- **THEN** the workflow runs checkout, Docker Hub login, `sh scripts/docker-build.sh` and `sh scripts/docker-push.sh`, and publishes the SHA and `latest` tags – without deploying anything

#### Scenario: Manual run republishes master

- **WHEN** the workflow is started via `workflow_dispatch`
- **THEN** the same build and push steps run, and the commit tag equals the head that was dispatched

#### Scenario: Missing namespace fails closed

- **WHEN** the variable `DOCKERHUB_NAMESPACE` is not set and the workflow or `scripts/docker-push.sh` runs
- **THEN** the script exits non-zero with an English `docker-push:` message naming `DOCKERHUB_NAMESPACE` (or the login step fails on an empty user name), nothing is tagged or pushed, and `.env.schema` contains no entry for the namespace

#### Scenario: No secret in the repository

- **WHEN** the repository and the published images are searched for the Docker Hub token value
- **THEN** no resolved value is found: the workflow references only `secrets.DOCKERHUB_TOKEN`, and `varlock scan --staged` in the pre-commit hook stays silent on the change

### Requirement: Pull-based deployment references the published images

The repository SHALL provide a standalone `docker-compose.pull.yml` that deploys the published images instead of building them. It MUST NOT be named `docker-compose.override.yml` and MUST NOT be auto-loaded by the default file set; it MUST reference the concrete published artifacts `bigmcjoe/wedge-game-web:latest` and `bigmcjoe/wedge-game-server:latest` (literal names, not an interpolated variable – they are the deployment truth on the consuming host, see design decision 7/9) and MUST contain no `build:` section.

#### Scenario: Deployment without a checkout pulls and starts

- **WHEN** a host without a repository checkout runs `docker compose -f docker-compose.pull.yml pull` followed by `docker compose -f docker-compose.pull.yml up -d`
- **THEN** `web` and `server` start from the published images, the app is reachable on `127.0.0.1:<WEDGE_HTTP_PORT>`, and `/api/health` answers `{"status": "ok"}`

#### Scenario: The default file set is unchanged

- **WHEN** `docker compose config` is executed without `-f`
- **THEN** it resolves `docker-compose.yml` as before (build sections, `wedge-game-*-:local` images, two default services), and the pull file remains invisible to the default start and to `app/e2e/deployment.spec.js`

### Requirement: Pull-based deployment preserves the stack guarantees

The pull file MUST preserve the deployment guarantees of the build file: the pinned literal server values (`WEDGE_HOST: "0.0.0.0"`, `WEDGE_DB_PATH: "/data/wedge.db"`, `WEDGE_ENV: "production"`, with `WEDGE_PORT` the only interpolated container value), the loopback-only web port, the named volume `wedge-data` at `/data`, the Python healthcheck on `/api/health`, `depends_on: service_healthy` for web, and the `cloudflared` service in the profile `tunnel` with a pinned image tag, no published ports and the label `wedge.tunnel.ingress: "http://web:80"`. Project name and volume name MUST stay identical to `docker-compose.yml`, so a host switching from building to pulling keeps its containers and its database.

#### Scenario: Pull file keeps the container-internal values pinned

- **WHEN** the pull file is resolved with host values exported (`WEDGE_HOST=127.0.0.1`, `WEDGE_DB_PATH=server/data/wedge.db`, `WEDGE_ENV=development`)
- **THEN** the server container still receives `0.0.0.0`, `/data/wedge.db` and `production`, and `server/tests/test_compose_container_values.py` covers the pull file in its interpolation guard

#### Scenario: Pull file publishes only the loopback port

- **WHEN** the resolved model of `docker-compose.pull.yml` is inspected
- **THEN** `web` has exactly one port mapping bound to `127.0.0.1` (container port 80), `server` exposes 8000 without publishing it, and `cloudflared` has no port mapping

#### Scenario: Tunnel stays optional and pinned

- **WHEN** `docker compose -f docker-compose.pull.yml --profile tunnel config` is executed
- **THEN** `cloudflared` is part of the model with the profile `tunnel`, the pinned `cloudflare/cloudflared` tag, the ingress label `http://web:80` and `TUNNEL_TOKEN` taken from the environment; without the profile only `web` and `server` start

#### Scenario: Data survives the switch to the pull stack

- **WHEN** a host that ran the build stack stops it (`docker compose down`, keeping the volume) and starts `docker-compose.pull.yml` in the same project
- **THEN** the containers are recreated from the published images, and the SQLite data in the volume `wedge-data` is still present
