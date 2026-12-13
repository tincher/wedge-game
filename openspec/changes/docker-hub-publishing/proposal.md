# Proposal

## Why

Today the two images only exist on the machine that built them (`wedge-game-web:local`, `wedge-game-server:local`). Every further host – the deployment VM after a rebuild, a second self-hoster, a test box – needs a full checkout plus the Node/Python build toolchain and has to rebuild from scratch, and an image that was copied by hand can no longer be traced to its commit. The build stamp already proves which commit a web image contains, but nothing distributes the stamped image.

Publishing both images to public Docker Hub turns deployment into a pull: the image tag *is* the commit, the stamp names it in the settings footer, and a host without a checkout can run the stack. Pushing is a CI decision on `master` only – no host deploys automatically.

## What Changes

- **New `scripts/docker-push.sh`** (POSIX sh, `set -eu`): retags the images built by `scripts/docker-build.sh` and pushes them as `latest` and the 7-character short commit SHA, with the SHA tags pushed first (two phases: both SHA tags, then both `latest` tags), failing closed when `DOCKERHUB_NAMESPACE` is unset, when git is unavailable or when a local image is missing. The namespace is a **required** CI variable with no literal default: a misconfigured run aborts before anything is tagged. The caller exports the namespace and logs in; the script never builds.
- **New workflow `.github/workflows/docker-publish.yml`** – the single copy, not mirrored into `.gitea/`: `push` to `master` plus `workflow_dispatch`, `actions/checkout@v5` → `docker/login-action@v4` → `sh scripts/docker-build.sh` → `sh scripts/docker-push.sh`, amd64 only, a concurrency group against racing pushes, **no deployment step**. Namespace and login user name come from `${{ vars.DOCKERHUB_NAMESPACE }}` with no `|| 'bigmcjoe'` fallback, so a missing variable fails the login with a named error. No inline docker build logic in the YAML; `WEDGE_ALLOW_UNSTAMPED` is never set for published images.
- **Gitea compatibility without a second file**: Gitea Actions reads the first existing directory of its `WORKFLOW_DIRS` setting (default `.gitea/workflows,.github/workflows`). Because `.gitea/workflows/` does not exist, Gitea discovers the workflow in `.github/workflows/` natively – GitHub reads the same path. Creating any file under `.gitea/workflows/` would silently shadow it, so the placement is guarded by a structure test instead of enforced by duplication.
- **New standalone `docker-compose.pull.yml`**: a complete compose file (not an override) that references `bigmcjoe/wedge-game-web:latest` / `bigmcjoe/wedge-game-server:latest` instead of building, keeps the pinned container-internal server values, the loopback web port, the `wedge-data` volume, the healthcheck and the `cloudflared` profile. Deliberately **not** named `docker-compose.override.yml` – Compose would auto-load it and change the local build stack and `app/e2e/deployment.spec.js` invisibly.
- **Structure tests**: new `server/tests/test_workflow_layout.py` (workflow placement and the shadowing rule, no Docker needed) and `server/tests/test_compose_container_values.py` extended to the pull compose file, so its pinned literals cannot become interpolable.
- **E2E smoke**: `app/e2e/deployment.spec.js` gains scenarios over the resolved model of `docker-compose.pull.yml` (published images, no build sections, pinned values, loopback port, tunnel profile).
- **Documentation**: README section "Pulling published images", AGENTS.md Docker deployment section (published images, pull compose file, workflow, Gitea `WORKFLOW_DIRS`/shadowing caveat), `openspec/implementation-order.md` entry.

## Secrets & variables to create

Both values are created **once per owner** (Gitea ORG/USER level) and are read by the workflow only. They never appear in a repo file.

- **`DOCKERHUB_TOKEN` – SECRET**
  - Docker Hub → Account Settings → Personal access tokens → new token with scope **"Repo Read & Write"**. Never the account password.
  - Gitea: **Org Settings → Actions → Secrets** (org level) or **User Settings → Actions → Secrets** (user level). Secrets at org/user level are visible to **all repositories of that owner**.
  - GitHub: **Settings → Secrets and variables → Actions → Secrets** (repo or organization level).
- **`DOCKERHUB_NAMESPACE` – VARIABLE (not a secret), REQUIRED**
  - Value `bigmcjoe` (the Docker Hub user name is public, nothing is protected by hiding it).
  - Gitea: **Org Settings → Actions → Variables** / **User Settings → Actions → Variables**.
  - GitHub: **Settings → Secrets and variables → Actions → Variables**.
  - Mandatory: there is no literal fallback. Without it the login step receives an empty user name and fails, and `scripts/docker-push.sh` exits non-zero with a message naming `DOCKERHUB_NAMESPACE` – nothing is tagged or pushed. Set it at every level the publishing host reads (Gitea org/user, GitHub org/repo).
- The namespace is deliberately **not** declared in `.env.schema`: it is a build/CI-time value, and declaring it would regenerate `server/src/server/env.py` (precedent: `WEDGE_BUILD_STAMP` / `WEDGE_ALLOW_UNSTAMPED` are likewise absent). The token must never be written into any repo file; the versioned pre-commit hook (`varlock scan --staged`) blocks a resolved secret value.

## Capabilities

### New Capabilities

None. The change extends two existing capabilities; it adds no new one.

### Modified Capabilities

- `container-deployment`: the two images SHALL be publishable to Docker Hub with the commit as a tag (stamped build via `scripts/docker-build.sh`, retag and push via `scripts/docker-push.sh`, fail-closed without `DOCKERHUB_NAMESPACE` or git), the publishing workflow SHALL live in exactly one file, and a pull-based compose file SHALL deploy the published images without a build context.
- `e2e-tests`: the deployment smoke proves the resolved model of the pull compose file (published images, no `build:` sections, pinned server values, loopback port, tunnel profile) and the workflow layout guard; the existing suite stays green unchanged.

## Impact

- **Build/CI:** new `scripts/docker-push.sh`, new `.github/workflows/docker-publish.yml` (no `.gitea/workflows/`).
- **Deployment:** new `docker-compose.pull.yml`; `docker-compose.yml` and `docker-compose.varlock.yml` stay unchanged.
- **Tests:** new `server/tests/test_workflow_layout.py`, extension of `server/tests/test_compose_container_values.py`, new scenarios in `app/e2e/deployment.spec.js`.
- **Docs:** `README.md`, `AGENTS.md`, `openspec/implementation-order.md`.
- **Not affected / out of scope:** no auto-deploy (push-only; deployment stays a manual pull), no multi-arch images (amd64 only), no GHCR or a second registry, no image signing/SBOM, no change to app or server source code, no secrets in the repo, no `.env.schema` change.
