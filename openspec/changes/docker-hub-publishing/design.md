## Context

`scripts/docker-build.sh` builds the two images of the stack and stamps the web build with `<short HEAD> <UTC>` from the checkout, because the build context contains no `.git` (`.dockerignore`). `app/Dockerfile` refuses an unstamped build via `scripts/check-build-stamp.sh` unless `WEDGE_ALLOW_UNSTAMPED=1`; the settings footer then names the commit. The images are named `wedge-game-web:local` / `wedge-game-server:local` in `docker-compose.yml` and only exist on the building host.

The deployment target is one amd64 VM behind the Cloudflare tunnel; `app/e2e/deployment.spec.js` reads the resolved compose model of the default file set and asserts the pinned server values, the loopback web port and the tunnel service. `server/tests/test_compose_container_values.py` fails if a pinned container value becomes interpolable. There is no CI configuration in the repo today (no `.github/`, no `.gitea/`) and no registry publishing.

The change adds the missing distribution path: CI builds with the same script the developer uses, pushes the stamped images, and a standalone pull compose file deploys them.

## Goals / Non-Goals

**Goals:**

- The images the deployment runs are the images CI built and pushed, traceable to their commit via the `latest`/SHA tag pair and via the build stamp in the footer.
- One workflow file, one build implementation: the YAML only orchestrates `scripts/docker-build.sh` and `scripts/docker-push.sh`.
- The same workflow file works on GitHub Actions (primary host) and on a future Gitea runner without a second copy.
- A host without a checkout can deploy: `docker compose -f docker-compose.pull.yml pull && … up -d`.
- The pull compose file preserves every safety property of the build file: pinned container values, loopback-only web port, `wedge-data` volume, pinned cloudflared tag, healthcheck.
- No secret, token or namespace value inside a repo file or an image.

**Non-Goals:**

- Auto-deploy, watchtower-style pullers or a deploy step in CI. Publishing is push-only.
- Multi-arch images (arm64 manifests, buildx/QEMU); the target is amd64.
- A second registry (GHCR), image signing, SBOMs or vulnerability scanning.
- Changing `docker-compose.yml`, `docker-compose.varlock.yml`, the app or the server code.
- Declaring the namespace in `.env.schema`.

## Decisions

### 1. Docker Hub public repositories instead of GHCR or a private registry

Images: `bigmcjoe/wedge-game-web` and `bigmcjoe/wedge-game-server`, public. Pushing to public repos is free, pull-based self-hosting needs no registry account on the target host, and anonymous pulls (100 per 6 h per IP) are far above the need of one deployment host pulling a handful of layers per update. `cloudflared` and `caddy`/`python` base images are pulled, never pushed.

*Alternative:* GHCR – free for public packages too, and the repo already pulls `ghcr.io/dmno-dev/varlock`. Rejected because the deployment should not depend on a GitHub account/token; Docker Hub keeps the pull path anonymous and host-agnostic.

*Trade-off:* anonymous rate limits (100/6 h) are lower than authenticated ones (200/6 h). One deployment host pulling daily is orders of magnitude below that; README documents the limit and the `docker login` remedy.

### 2. Tag set `latest` + 7-character short SHA, SHA pushed first, in two phases

Each run publishes `:<7-char-sha>` and `:latest`. Phase 1 pushes **both** SHA tags (web, server), phase 2 only then pushes both `latest` tags. Consequences: a run that dies mid-way can never leave `latest` on a digest whose SHA tag is missing, and web/server never form a mixed pair on `latest`. `git rev-parse --short=7 HEAD` is used with the explicit length because plain `--short` silently lengthens when a prefix is ambiguous – the tag length must be predictable for scripts and docs.

*Alternative:* `latest` only – smaller, but no way to say "run exactly this commit" and no rollback target. *Alternative:* tag-per-release – requires a release process that does not exist.

*Trade-off:* `latest` moves, so a deployment that wants reproducibility must pin the SHA tag (documented procedure, decision 9).

### 3. Trigger: `push` to `master` + `workflow_dispatch`, push-only, no auto-deploy

Publishing is a consequence of merging to `master`; a manual run re-publishes the current `master` (useful after rotating the token or fixing a registry hiccup). There is no deployment step: the deployment host pulls deliberately. This keeps the CI credential scope at "push images" and leaves the deploy decision where the data lives.

*Alternative:* tag-based releases (`v*`) – more ceremony for a single-instance project. *Alternative:* a deploy step over SSH – widens the CI secret scope and bypasses the manual `pull && up -d` step that E2E and rollback rely on.

*Trade-off:* merging to `master` publishes immediately, including a merge that is later reverted – the reverted state simply becomes the next `latest`.

### 4. ONE workflow file in `.github/workflows/`, no `.gitea/workflows/` directory

The workflow is committed **only** as `.github/workflows/docker-publish.yml`. GitHub Actions reads that path. Gitea Actions scans `WORKFLOW_DIRS`, whose default is `.gitea/workflows,.github/workflows`, and reads the **first existing** directory only – with no `.gitea/workflows/` in the repository, Gitea natively discovers and runs the file from `.github/workflows/`. One file, byte-identical by construction, no sync step.

*Alternatives rejected:*

- (a) Two byte-identical copies plus a `diff` sync check: pure duplication. Two files drift the moment someone edits one and the sync check is itself a thing to maintain; the commit that introduces drift is exactly the one the check has to catch.
- (b) Symlink `.gitea/workflows/docker-publish.yml → ../../.github/workflows/docker-publish.yml`: Gitea resolves workflow files from the git tree and does not follow symlinks – the blob content is the link target string, which is not valid YAML, so the workflow silently never runs.
- (c) A reusable workflow (`uses:`) cross-reference: Gitea would fetch the called workflow from github.com at runtime (`DEFAULT_ACTIONS_URL`), GitHub cannot call into a Gitea instance, and it adds a network dependency plus restrictions on private repositories – for one self-contained workflow there is nothing to reuse.

*Trade-off:* the design depends on the instance keeping the default `WORKFLOW_DIRS`. A customized value without `.github/workflows` breaks discovery, so README documents the check (app.ini `[actions]`, task 5.2) and the same paragraph warns never to add `.gitea/workflows/` without mirroring the file.

### 5. A structure test guards the placement instead of a diff of copies

`server/tests/test_workflow_layout.py` asserts: the workflow exists at `.github/workflows/docker-publish.yml`; it calls `scripts/docker-build.sh` and `scripts/docker-push.sh`; it reads `vars.DOCKERHUB_NAMESPACE` and contains no literal `bigmcjoe` (no fallback); it never sets `WEDGE_ALLOW_UNSTAMPED`; it contains no deployment command. And the shadowing rule: `.gitea/workflows/` **either does not exist**, or – if it ever does – contains a byte-identical copy of the workflow file and nothing that would shadow it. The test needs neither Docker nor a network and runs in the existing server pytest suite, next to `server/tests/test_compose_container_values.py`, which already reads repo-root files with `pathlib` (same precedent as the boot-copy drift test in `app/src/i18n/index.test.js`).

*Alternative:* the check as a CI `run:` step only – would not run locally and would not fail a commit before the runner sees it.

*Trade-off:* the moment someone creates `.gitea/workflows/`, the test fails and forces a conscious decision (mirror the file or delete the directory) instead of a silent switch of the directory Gitea reads.

### 6. The workflow calls the project scripts; no docker build logic in the YAML

`sh scripts/docker-build.sh` (stamp, fail-closed without git) and `sh scripts/docker-push.sh` (retag, push, fail-closed without git) are the only docker invocations. The YAML adds checkout, login, env and concurrency. Local `sh scripts/docker-build.sh` and CI therefore build the same way, and the stamp rule has one implementation (`app/Dockerfile` + `scripts/check-build-stamp.sh`). `WEDGE_ALLOW_UNSTAMPED` is never set in CI: a published image must always be traceable.

*Alternative:* `docker/build-push-action` with buildx and registry cache – more cache hits, but it would re-implement stamping and build args in the YAML and drift from the local build path.

*Trade-off:* no registry-backed layer cache, so a cold runner rebuilds the `npm ci` layer each run. Acceptable: GitHub-hosted runners are free for public repos and the build takes minutes.

### 7. Namespace: REQUIRED CI variable, fail-closed, deliberately NOT in `.env.schema`

`DOCKERHUB_NAMESPACE` is mandatory. `scripts/docker-push.sh` reads `${DOCKERHUB_NAMESPACE:-}` and aborts immediately – before the git and docker checks, so it is deterministic in a sandbox – when the value is empty; the workflow exports `DOCKERHUB_NAMESPACE`, `IMAGE_WEB`, `IMAGE_SERVER` and the login user name from `${{ vars.DOCKERHUB_NAMESPACE }}` with no fallback, so an unset variable yields an empty user name, the login step fails with a named error and the push script fails closed independently. There is no literal `bigmcjoe` default in script or workflow. The namespace is **not** declared in `.env.schema`: it is a build/CI-time value that no server or app process reads, and declaring it would regenerate `server/src/server/env.py` (the schema is the single source of that module). Precedent: `WEDGE_BUILD_STAMP` and `WEDGE_ALLOW_UNSTAMPED` are also deliberately absent from the schema.

*Alternative:* a literal `bigmcjoe` fallback (`${DOCKERHUB_NAMESPACE:-bigmcjoe}` in the script, `${{ vars.DOCKERHUB_NAMESPACE || 'bigmcjoe' }}` in the YAML) – rejected: it hides a misconfigured CI variable until images land in an unforeseen account or silently under a default name. Fail-closed matches the repo's posture elsewhere – `scripts/docker-build.sh` refuses an unstamped build instead of publishing an untraceable image. *Alternative:* declare it in `.env.schema` for one config surface everywhere – would add a build variable to the runtime env module and to every `varlock run --` process. *Alternative:* hardcode `bigmcjoe` in the script and YAML – forks could not publish under their own account.

*Trade-off:* publishing cannot run at all until the variable exists at org/user or repository level – that is intended: no silent default, one visible, named failure in the first run (migration step 2, acceptance 5.3).

**Not a fallback: the pull compose file.** `docker-compose.pull.yml` keeps the literal `bigmcjoe/wedge-game-web:latest` / `bigmcjoe/wedge-game-server:latest` image references. Those are the concrete names of the published artifact on the consuming host, not a default for a missing variable, and interpolating the namespace there was rejected in decision 9 (it would hide the running version and add an undeclared deployment variable).

### 8. `docker-compose.pull.yml`: standalone file, not an override

A complete compose file (services, volume, tunnel service) named `docker-compose.pull.yml`, started explicitly with `-f`. It must not be `docker-compose.override.yml`: Compose auto-loads that name on top of `docker-compose.yml`, so the local build stack, `docker-compose.varlock.yml` combinations and `app/e2e/deployment.spec.js` would silently switch to the published images. It is also not an override of the build file because an override would still inherit the `build:` sections – "pull the images" and "build them" must not be mixed in one model, and the pull file has to stay readable on the deployment host without the repo's build inputs.

*Alternative:* an override that only sets `image:` – Compose would treat the model as buildable and `docker compose up` would rebuild locally, defeating the purpose. *Alternative:* a second directory/stack – more paths, and the volume name would no longer be shared.

*Trade-off:* two compose files describe the same services. Mitigation: the pull file carries the same pinned literals, and `server/tests/test_compose_container_values.py` plus the deployment smoke cover both files; a comment in the pull file names the build file as the reference.

### 9. Pull file references `:latest`; pinning/rollback is a visible edit to a SHA tag

The committed file uses `bigmcjoe/wedge-game-web:latest` / `…-server:latest`, no `pull_policy`. The documented rollout is `docker compose -f docker-compose.pull.yml pull` and then `… up -d`, so "update" is an explicit command. Reproducibility and rollback set the two `image:` lines to `<7-char-sha>` tags – a small, reviewable diff in the deployment checkout rather than an invisible environment variable. No `pull_policy: always`, because it would make every restart – including a restart during a Docker Hub outage – depend on the registry being reachable.

*Alternative:* `${WEDGE_IMAGE_TAG:-latest}` interpolation – pins without an edit, but introduces a deployment variable that is not in `.env.schema` (decision 7 problem) and hides the running version from the file. *Alternative:* interpolating the namespace into the image names (`${DOCKERHUB_NAMESPACE:-…}/wedge-game-web`) – same objection, plus it would turn the deployment artifact into a second consumer of a CI variable; the literal names are the published truth (decision 7). *Alternative:* `pull_policy: always` – convenient, but couples restarts to the registry.

*Trade-off:* `latest` moves, so an unpinned host gets whatever CI published last. That is the intended self-hoster behaviour; the SHA tag and the footer stamp make the actual version identifiable.

### 10. amd64 only, set as `DOCKER_DEFAULT_PLATFORM: linux/amd64`

The deployment VM is amd64. Pinning the platform in the workflow env makes the build deterministic on any runner and documents the limitation in one line.

*Alternative:* multi-arch manifest via buildx + QEMU – doubles build time, needs `--provenance=false` juggling for some tooling, and no arm64 target exists today.

*Trade-off:* Apple-silicon developers cannot pull a native image; they build locally with `sh scripts/docker-build.sh` (emulation works for a quick check).

### 11. `docker tag` + `docker push` in the script instead of `docker compose push`

Compose's `push` is ambiguous once a service has both `image:` and `build:` (`docker/compose#13435`) – whether the built or the referenced image is pushed depends on tags present in the daemon. Plain `docker tag`/`docker push` names the source image and the destination tag explicitly and is deterministic; it also lets the script push SHA tags for both services before touching `latest` (decision 2).

*Alternative:* build directly as `<ns>/wedge-game-web:<sha>` in `docker-build.sh` – would change the local dev image names and the compose files. *Alternative:* `docker compose push web server` – shorter, but the ambiguity above.

*Trade-off:* the image names appear twice (compose files and script). They are asserted by tests in both directions (script pushes what the pull file references).

### 12. `concurrency: group: docker-publish`, `cancel-in-progress: false`

Two merges in quick succession must not race: with cancel-in-progress enabled, a cancelled run could be interrupted between phase 1 and phase 2, and the newer run would then publish a `latest` that no SHA tag backs. With cancellation disabled, the runs queue and each publishes a complete tag set.

*Alternative:* cancel-in-progress true – saves minutes, risks a half-published tag pair. *Alternative:* no group – parallel runs on the same tags.

*Trade-off:* a stuck run blocks later publishes until it times out (`timeout-minutes: 60`).

### 13. Token as secret, namespace as variable, workflow never echoes either

`DOCKERHUB_TOKEN` (secret, Docker Hub PAT with scope "Repo Read & Write", never the account password) is read only by `docker/login-action`. `DOCKERHUB_NAMESPACE` (variable, value `bigmcjoe`) is public information. The YAML contains only `${{ secrets.… }}` / `${{ vars.… }}` expressions – no value, so `varlock scan --staged` stays quiet and the pre-commit hook keeps working. Gitea org/user-level secrets are visible to all repos of that owner, which is the intended sharing model here (one owner, later more repos).

*Alternative:* a deploy key or Docker Hub robot account per repo – more credentials for no benefit at this size. *Alternative:* the namespace as a secret – hides nothing and makes the YAML less readable.

*Trade-off:* a missing secret or a missing namespace variable surfaces only at the login step (or in the push script, decision 7) on CI; both fail with a named error instead of publishing anywhere silently (documented in README, migration step 2).

## Drafts (ready to copy)

The four files below are the implementation. Comment language follows the file it lands in: the scripts are English (`scripts/docker-build.sh`, `scripts/check-build-stamp.sh`), the compose file is German (`docker-compose.yml`, `docker-compose.varlock.yml`).

### Draft: `scripts/docker-push.sh`

```sh
#!/bin/sh
# Push the two images built by scripts/docker-build.sh to Docker Hub.
#
# Contract: the caller has exported DOCKERHUB_NAMESPACE (the Docker Hub account
# or org the images are published to), has run `sh scripts/docker-build.sh`
# and is logged in to Docker Hub (`docker login`; the CI workflow does all
# three). This script never builds – the stamped image that was built is
# exactly what lands in the registry, so the settings footer and the image tag
# name the same commit.
#
# Tags per run: the 7-character short commit SHA and `latest`, pushed in two
# phases – first both SHA tags, then both `latest` tags. A partial failure
# therefore never leaves `latest` on a digest whose SHA tag is missing, and
# web/server never become a mixed pair on the same tag.
#
# Namespace: DOCKERHUB_NAMESPACE is REQUIRED and has no literal default – a
# misconfigured CI variable must fail here instead of publishing into an
# unforeseen account. IMAGE_WEB/IMAGE_SERVER override the full names. The
# namespace is build/CI-only and deliberately not declared in .env.schema (see
# openspec/changes/docker-hub-publishing/design.md, decision 7).
set -eu

namespace=${DOCKERHUB_NAMESPACE:-}
if [ -z "$namespace" ]; then
  echo "docker-push: ERROR: DOCKERHUB_NAMESPACE is not set – refusing to publish into an unforeseen Docker Hub account." >&2
  echo "docker-push: set the variable where CI reads it: Gitea Org/User Settings -> Actions -> Variables, or GitHub Settings -> Secrets and variables -> Actions -> Variables." >&2
  exit 1
fi

image_web=${IMAGE_WEB:-"$namespace/wedge-game-web"}
image_server=${IMAGE_SERVER:-"$namespace/wedge-game-server"}

if ! command -v git >/dev/null 2>&1; then
  echo "docker-push: ERROR: no git checkout – the commit tag cannot be resolved." >&2
  echo "docker-push: published images always carry the short SHA so a running container can be traced to its commit; unlike docker-build.sh there is no WEDGE_ALLOW_UNSTAMPED-style opt-out for publishing. Run this script from a git checkout." >&2
  exit 1
fi

# Fixed length on purpose: plain --short silently lengthens on ambiguous
# prefixes, which would make the tag unpredictable for docs and rollbacks.
sha=$(git rev-parse --short=7 HEAD 2>/dev/null || true)
if [ -z "$sha" ]; then
  echo "docker-push: ERROR: 'git rev-parse --short=7 HEAD' returned nothing – not a git checkout?" >&2
  exit 1
fi

for local_image in wedge-game-web:local wedge-game-server:local; do
  if ! docker image inspect "$local_image" >/dev/null 2>&1; then
    echo "docker-push: ERROR: local image '$local_image' is missing – run 'sh scripts/docker-build.sh' first." >&2
    exit 1
  fi
done

echo "docker-push: publishing commit $sha as $image_web and $image_server" >&2

# Phase 1: the SHA tags. Phase 2 only starts when both are in the registry.
docker tag wedge-game-web:local "$image_web:$sha"
docker push "$image_web:$sha"
docker tag wedge-game-server:local "$image_server:$sha"
docker push "$image_server:$sha"

# Phase 2: `latest` only after both SHA tags exist.
docker tag wedge-game-web:local "$image_web:latest"
docker push "$image_web:latest"
docker tag wedge-game-server:local "$image_server:latest"
docker push "$image_server:latest"

echo "docker-push: pushed $image_web:$sha, $image_server:$sha, then both :latest tags" >&2
```

### Draft: `.github/workflows/docker-publish.yml`

```yaml
# Publish the two Wedge Game images to Docker Hub.
#
# Single source: this file lives ONLY in .github/workflows/. GitHub Actions
# reads it natively. Gitea Actions discovers the same path because its
# WORKFLOW_DIRS default is ".gitea/workflows,.github/workflows" and the first
# entry does not exist in this repository. Never add a .gitea/workflows/
# directory without mirroring this file byte-identically: as soon as that
# directory exists, Gitea stops reading .github/workflows/ (silent shadowing).
# server/tests/test_workflow_layout.py guards the placement.
#
# Push-only: there is no deployment step. Deployment is a deliberate pull on
# the target host (docker-compose.pull.yml).
#
# Build logic stays in the repo scripts so local and CI builds cannot diverge:
# scripts/docker-build.sh stamps the web image (a published image is never
# unstamped – WEDGE_ALLOW_UNSTAMPED is deliberately not set here),
# scripts/docker-push.sh retags and pushes the SHA and latest tags.
name: docker-publish

on:
  push:
    branches: [master]
  workflow_dispatch:

permissions:
  contents: read

env:
  # DOCKERHUB_NAMESPACE is REQUIRED and has no fallback: an unset variable
  # yields an empty namespace, so the login step fails with a named error and
  # scripts/docker-push.sh aborts before tagging anything. Create it as an
  # Actions variable (Gitea: Org/User Settings -> Actions -> Variables,
  # GitHub: Settings -> Secrets and variables -> Actions -> Variables).
  DOCKERHUB_NAMESPACE: ${{ vars.DOCKERHUB_NAMESPACE }}
  IMAGE_WEB: ${{ vars.DOCKERHUB_NAMESPACE }}/wedge-game-web
  IMAGE_SERVER: ${{ vars.DOCKERHUB_NAMESPACE }}/wedge-game-server
  # The deployment target is one amd64 VM; a single-platform build keeps the
  # job deterministic and short.
  DOCKER_DEFAULT_PLATFORM: linux/amd64

# Rapid merges must not race two publishes, and a running publish must never be
# cancelled between the SHA phase and the latest phase. Queue instead.
concurrency:
  group: docker-publish
  cancel-in-progress: false

jobs:
  publish:
    runs-on: ubuntu-latest
    timeout-minutes: 60
    steps:
      - name: Checkout
        uses: actions/checkout@v5

      - name: Log in to Docker Hub
        uses: docker/login-action@v4
        with:
          username: ${{ vars.DOCKERHUB_NAMESPACE }}
          password: ${{ secrets.DOCKERHUB_TOKEN }}

      - name: Build (stamped)
        run: sh scripts/docker-build.sh

      - name: Push SHA and latest tags
        run: sh scripts/docker-push.sh
```

### Draft: `docker-compose.pull.yml`

```yaml
# Wedge Game – Pull-basierte Deployment-Variante (öffentliche Images).
#
# Eigenständiges File, kein Override: es ersetzt docker-compose.yml auf dem
# Zielhost vollständig, statt es zu ergänzen. Gestartet wird es explizit mit
# `-f`. Der Dateiname ist bewusst NICHT docker-compose.override.yml: Compose
# lädt den Override-Namen automatisch zusätzlich und würde damit den lokalen
# Build-Stack und app/e2e/deployment.spec.js unbemerkt auf fertige Images
# umstellen.
#
# Herkunft der Images: .github/workflows/docker-publish.yml baut auf jedem
# Push nach master (und per workflow_dispatch) mit scripts/docker-build.sh
# (Stempel) und pusht über scripts/docker-push.sh `latest` + den 7-stelligen
# Commit nach Docker Hub. Gitea Actions liest dasselbe File, sobald kein
# .gitea/workflows/ existiert (WORKFLOW_DIRS-Default).
#
# Rollout auf dem Deployment-Host:
#   docker compose -f docker-compose.pull.yml pull
#   docker compose -f docker-compose.pull.yml --profile tunnel up -d
# (ohne Profil nur web + server)
#
# Rollback/Pinning: die beiden `image:`-Zeilen auf einen Commit-Tag setzen,
# z. B. bigmcjoe/wedge-game-web:1a2b3c4 – ein bewusster, sichtbarer Diff statt
# eines unsichtbaren Variablen-Werts.
#
# Projektname und Volume sind absichtlich identisch zu docker-compose.yml: ein
# Host, der von „selbst bauen“ auf „fertige Images pullen“ umstellt, behält
# Container-Namen und die Datenbank im Volume `wedge-data`.
#
# Die container-internen Server-Werte stehen hier genauso fest wie im Build-
# File und werden NICHT interpoliert (Begründung dort und in AGENTS.md
# „Container values are pinned“); server/tests/test_compose_container_values.py
# prüft auch dieses File.

name: wedge-game

services:
  web:
    # Kein build:-Block: das Image kommt fertig aus der Registry.
    image: bigmcjoe/wedge-game-web:latest
    ports:
      # Nur Loopback wie im Build-File: lokale Prüfungen und E2E erreichen den
      # Port, das Gastnetz nicht; öffentlich erreichbar ist der Stack allein
      # über cloudflared.
      - "127.0.0.1:${WEDGE_HTTP_PORT:-8080}:80"
    depends_on:
      server:
        condition: service_healthy
    restart: unless-stopped

  server:
    image: bigmcjoe/wedge-game-server:latest
    environment:
      # Fest verdrahtet, bewusst nicht interpoliert – Host-Werte aus
      # varlock/compose dürfen nie in den Container gelangen.
      WEDGE_HOST: "0.0.0.0"
      WEDGE_PORT: "${WEDGE_PORT:-8000}"
      WEDGE_DB_PATH: "/data/wedge.db"
      WEDGE_ENV: "production"
    # Secrets stehen nie in dieser Datei; eine gitignorierte .env daneben
    # liefert z. B. WEDGE_SYNC_SECRET, darf aber fehlen.
    env_file:
      - path: .env
        required: false
    volumes:
      - wedge-data:/data
    expose:
      - "8000"
    healthcheck:
      test:
        - CMD
        - python
        - -c
        - "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=2)"
      interval: 5s
      timeout: 3s
      retries: 12
      start_period: 5s
    restart: unless-stopped

  cloudflared:
    # Wie im Build-File: gepullt (nie gepusht), nur im Profil `tunnel`, ohne
    # Ports, Token zur Laufzeit aus der Umgebung.
    profiles:
      - tunnel
    image: cloudflare/cloudflared:2026.11.2
    environment:
      TUNNEL_TOKEN: "${WEDGE_TUNNEL_TOKEN:-}"
    command: tunnel --no-autoupdate run
    labels:
      wedge.tunnel.ingress: "http://web:80"
    depends_on:
      web:
        condition: service_started
    restart: unless-stopped

volumes:
  wedge-data:
```

### Draft: `server/tests/test_workflow_layout.py`

```python
"""Guard the single-source workflow placement.

Gitea Actions reads the first existing directory of its ``WORKFLOW_DIRS``
setting (default ``.gitea/workflows,.github/workflows``). With no
``.gitea/workflows/`` in the repository, Gitea runs the workflow from
``.github/workflows/`` – the same file GitHub reads. The moment any file lands
in ``.gitea/workflows/``, Gitea silently stops reading ``.github/workflows/``
and a second, drifting copy becomes the executed one.

This test keeps the placement honest without Docker, network or a runner, next
to ``test_compose_container_values.py`` (same read-the-repo-root precedent).
"""

from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
WORKFLOW = REPO_ROOT / ".github" / "workflows" / "docker-publish.yml"
GITEA_DIR = REPO_ROOT / ".gitea" / "workflows"


def test_publish_workflow_exists_once() -> None:
    assert WORKFLOW.is_file()
    assert WORKFLOW.read_text(encoding="utf-8").strip()


def test_workflow_calls_the_project_scripts() -> None:
    code = "\n".join(
        line
        for line in WORKFLOW.read_text(encoding="utf-8").splitlines()
        if not line.lstrip().startswith("#")
    )

    assert "sh scripts/docker-build.sh" in code
    assert "sh scripts/docker-push.sh" in code
    # A published image must always be stamped (see check-build-stamp.sh).
    assert "WEDGE_ALLOW_UNSTAMPED" not in code
    # Push-only: no deployment step in CI.
    assert "docker compose" not in code


def test_workflow_has_no_namespace_fallback() -> None:
    """DOCKERHUB_NAMESPACE is required; a literal default would hide a
    misconfigured CI setup and publish into an unforeseen account."""

    code = "\n".join(
        line
        for line in WORKFLOW.read_text(encoding="utf-8").splitlines()
        if not line.lstrip().startswith("#")
    )

    assert "vars.DOCKERHUB_NAMESPACE" in code
    assert "bigmcjoe" not in code


def test_no_gitea_workflow_directory_shadows_the_github_copy() -> None:
    if not GITEA_DIR.exists():
        return

    mirror = GITEA_DIR / WORKFLOW.name
    assert mirror.is_file(), (
        "'.gitea/workflows/' exists but does not mirror "
        f"'{WORKFLOW.relative_to(REPO_ROOT)}'. Gitea reads only the first "
        "existing WORKFLOW_DIRS entry, so .github/workflows/ would be "
        "shadowed. Mirror the file byte-identically or remove the directory."
    )
    assert mirror.read_bytes() == WORKFLOW.read_bytes(), (
        "'.gitea/workflows/docker-publish.yml' drifted from "
        "'.github/workflows/docker-publish.yml'. Gitea executes the former "
        "once the directory exists; keep them byte-identical or delete the "
        "directory."
    )
    assert [entry.name for entry in GITEA_DIR.iterdir() if entry.is_file()] == [
        WORKFLOW.name
    ], (
        "'.gitea/workflows/' must not contain further workflow files – Gitea "
        "would read them instead of .github/workflows/."
    )
```

## Risks / Trade-offs

- [Runner images move on] GitHub's `ubuntu-latest` is Ubuntu 26.04 with Docker CLI, buildx and Compose preinstalled (verified Dec 2026); Compose 5.x dropped the internal builder in favour of Bake. → `scripts/docker-build.sh` keeps calling `docker compose build`, which is backed by BuildKit/buildx on the runner images. Mitigation if a future runner image breaks it: rely on runner-provided Docker (no pinned `docker:24`-era container), and the build fails loudly on the stamp guard before anything is pushed.
- [Docker Hub anonymous pull limit 100/6 h per IP] → one deployment host pulling a few layers per update is far below it; README documents `docker login` (200/6 h) as the remedy for shared egress IPs.
- [Old `act_runner` 0.2.x lacks node24] `actions/checkout@v5` and `docker/login-action@v4` are node24 actions → a Gitea runner older than `gitea/runner` v6 (needs Gitea ≥ 1.26.2) would fail. Mitigation: use the official runner image (`docker.io/gitea/runner:6-dind`), fall back to `actions/checkout@v4` + `docker/login-action@v3` if the instance cannot be upgraded; recorded in README.
- [`.gitea/workflows/` created later shadows the file] → structure test (decision 5) and README/AGENTS.md warning; the failure is loud and immediate.
- [Customised `WORKFLOW_DIRS`] An instance whose `[actions] WORKFLOW_DIRS` omits `.github/workflows` would never see the workflow → acceptance step 5.2 checks app.ini; documented in README.
- [Missing `vars.*` support or a missing namespace variable] Without the removed literal fallback (decision 7) publishing fails closed instead of landing in a default account: an instance/runner without the `vars.*` context, or an owner without the `DOCKERHUB_NAMESPACE` variable, gets an empty user name at login and an aborting push script → upgrade Gitea/runner and create the variable at org/user/repo level; the error is immediate and names the step.
- [Repo mirrored to a second host that also runs Actions] Both sides would publish the same tags → double push of identical digests (harmless but noisy) or a race on `latest`. Mitigation: only one host runs Actions, or add a `github.server_url` guard to the job; recorded as an open question.
- [`latest` moves] → SHA tag + footer stamp identify the running commit; pinning procedure documented (decision 9).
- [Token leak] Only `${{ secrets.DOCKERHUB_TOKEN }}` is in the repo, never a value → pre-commit `varlock scan --staged` plus the Docker Hub PAT scope ("Repo Read & Write", no account password, revocable) bound the damage.
- [Two compose files drift apart] → pinned values are test-asserted for both files; the pull file comments point at the build file as reference.

## Notes for the Gitea side

- **Actions must be enabled per repository** (repository settings); an instance-wide default does not replace the per-repo switch.
- **Runner:** modern is `gitea/runner` v6.x (needs Gitea ≥ 1.26.2, node24). Easiest free setup: a `docker.io/gitea/runner:6-dind` container with `--privileged` on any always-on Docker host, registered with the label `ubuntu-latest:docker://docker.gitea.com/runner-images:ubuntu-latest` – the official runner images ship Docker, Buildx, Compose and Node 24, so `docker compose build` works without setup.
- **Actions are fetched from github.com** (`actions/checkout`, `docker/login-action`); an offline instance needs `DEFAULT_ACTIONS_URL` plus mirrors for both actions and the base images.
- **Compatibility of the workflow syntax:** `${{ github.* }}` is a valid alias, `$GITHUB_OUTPUT` works on both, `workflow_dispatch` is supported from Gitea 1.23 (the file must exist on the default branch) and `on: push: branches: [master]` is supported. `permissions:` is accepted but has no effect. `vars.*` context support depends on the Gitea version – and without a literal fallback (decision 7) an instance or runner that does not provide `vars.*` cannot publish at all: the login step receives an empty user name and `scripts/docker-push.sh` aborts. Mitigation: upgrade Gitea/runner to a version that supports `vars.*`, and create the variable at org/user/repo level so it resolves; the failure is immediate and named, never a silent push into a default account.
- **No `.gitea/workflows/` in this repo** (decision 4, guard in decision 5); this is what makes the single file work on both hosts.

## Migration Plan

1. Create the two public Docker Hub repositories `bigmcjoe/wedge-game-web` and `bigmcjoe/wedge-game-server` (empty, no autobuild).
2. Create the Docker Hub PAT with scope "Repo Read & Write"; store it as secret `DOCKERHUB_TOKEN` (Gitea org/user level and GitHub org/repo level). Create the variable `DOCKERHUB_NAMESPACE=bigmcjoe` at Gitea org/user level **and** at GitHub org/repo level – it is mandatory, the login step gets an empty user name and `scripts/docker-push.sh` aborts without it (see proposal, "Secrets & variables to create").
3. On Gitea: enable Actions for the repository and confirm app.ini `[actions]` uses the default `WORKFLOW_DIRS` (`.gitea/workflows,.github/workflows`); register the runner with the `ubuntu-latest` label.
4. Implement `scripts/docker-push.sh`, `.github/workflows/docker-publish.yml`, `docker-compose.pull.yml`, the two test extensions and the docs (tasks 1–4); run `sh scripts/docker-build.sh` locally once so the push script has local images.
5. First publish: merge to `master` (or `workflow_dispatch`). Verify in the run log and on Docker Hub that `:<sha>` exists **before** `latest`, for both repositories.
6. Smoke the public images: `docker manifest inspect bigmcjoe/wedge-game-web:<sha>`; on a host without a checkout `docker compose -f docker-compose.pull.yml pull && … up -d`, then check the footer stamp against the tag and `curl http://localhost:8080/api/health`.
7. Switch the deployment VM from the build stack to the pull stack in a maintenance window: `docker compose down` (keeps the volume), then `docker compose -f docker-compose.pull.yml up -d` in the same project – the volume `wedge-data` and the container names are shared, so the database continues.
8. Rollback (publish side): delete the affected SHA/`latest` tags on Docker Hub and re-run the workflow from the last good commit; the older SHA tag is untouched by a failed run. Rollback (deployment side): set the two `image:` lines to the previous SHA tag, `pull`, `up -d`; `docker compose -f docker-compose.pull.yml down` without `-v` keeps the data.
9. Full opt-out: remove the workflow file or disable Actions for the repository; the local build stack (`docker-compose.yml`) never depended on the registry.

## Open Questions

- Should the job carry a `github.server_url` guard if the repository is ever mirrored to a second host that also runs Actions? Today only one host is expected to run Actions, so the guard stays out of the YAML (it would hardcode instance URLs); noted in README/AGENTS.md instead.
- Do we want registry-backed build cache (`buildx --cache-to type=registry`) once builds get slow? It needs a separate cache repo or `mode=max` on the image tags; deliberately left out of the first version.
- Should a later change add a `pull`-based E2E job (deploy the published images in CI before the smoke spec)? It would couple CI to the registry; today the smoke reads the resolved compose model instead.
- Which minimum Gitea version provides the `vars.*` context reliably? Publishing now depends on it (decision 7, no fallback). The documented expectation is Gitea ≥ 1.26.2 together with `gitea/runner` v6; whether to support an older instance via a repository-level workaround (e.g. an `env:` block edited into the YAML, which would hardcode the namespace in the repo) is open – the current answer is "upgrade, do not work around".
