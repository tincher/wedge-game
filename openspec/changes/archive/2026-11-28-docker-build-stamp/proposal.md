# Proposal

## Why

In the Docker deployment the visible build stamp (`#build-stamp` in the settings footer) always shows „Build: unknown …“. That is exactly the deployment the user tests on the iPhone, so the only piece of information that can reveal a stale precache shell is worthless there.

Cause (verified): `app/vite.config.js` reads the stamp from `git rev-parse --short HEAD`. `.dockerignore` excludes `.git`, and `app/Dockerfile` runs `npm run build` in the container without git metadata. `readGitHead()` therefore falls back to `unknown`, and every web image carries the same useless stamp.

## What Changes

- **Stamp source with precedence:** `app/vite.config.js` first reads `WEDGE_BUILD_STAMP` (trimmed, taken over unchanged), then as before `git HEAD + UTC`, otherwise `unknown`. An empty/missing env value does not change the local behaviour.
- **Build arg instead of `.git` in the context:** `app/Dockerfile` accepts `ARG WEDGE_BUILD_STAMP=""` and passes it on as `ENV` to `npm run build`. The build context remains unchanged (no `.git`).
- **Compose wiring:** `docker-compose.yml` passes `WEDGE_BUILD_STAMP: "${WEDGE_BUILD_STAMP:-}"` to `web.build.args`. When empty, it stays „unknown“ in the container.
- **Build wrapper:** new `scripts/docker-build.sh` (POSIX sh, executable) computes `<short HEAD> <UTC>` from the current checkout (also detached HEAD), exports the value and calls `docker compose build "$@"`. Without git: loud warning, the build continues with „unknown“ – the stamp must not block a deployment.
- **Documentation:** the README deployment section and the AGENTS.md Docker section name `sh scripts/docker-build.sh`, explain „unknown“ on a direct `docker compose build`, the comparison of footer stamp ↔ deployed commit against stale precache shells and the pitfall of `docker compose restart` without a rebuild.
- **Smoke check instead of a UI test:** no browser behaviour changes, only the value set at build time. The wiring is proven by a build with a set `WEDGE_BUILD_STAMP` and a grep in the built bundle; the existing Playwright spec `app/e2e/settings-build-stamp.spec.js` continues to cover the display.

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `settings-screen`: the build stamp in the footer names the commit supplied by the build also when the build context contains no `.git`; without an env value the previous git fallback remains.
- `e2e-tests`: documented build smoke check (stamp in the built bundle) plus an unchanged, green E2E suite; no new Playwright spec, since no new browser behaviour arises.

`voice-shot-entry`, `practice-session`, `shot-sync`, `session-export` and `server-export` remain untouched.

## Impact

- **Build/deployment:** `app/vite.config.js`, `app/Dockerfile`, `docker-compose.yml`, new `scripts/docker-build.sh`.
- **Documentation:** `README.md` (deployment), `AGENTS.md` (Docker deployment).
- **Tests:** no new test code; verification via build smoke (grep in the bundle) and the existing gate (`npm run build`, `npm run test:e2e`, `npm test`).
- **Out of scope:** including `.git` in the build context, image tags/labels, CI pipeline, changes to the settings UI or the stamp format.
