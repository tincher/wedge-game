# Proposal

## Why

`scripts/docker-build.sh` stamps the web build correctly, but a direct `docker compose build` bypasses it. The user did exactly that: the delivered JS bundle contains the new IA strings **and** the literal stamp `unknown 2026-11-28T14:38:40.796Z`. The settings footer therefore names no commit, and a stale precache shell on the iPhone can no longer be distinguished from the current build – although the build was new in content. The previous documentation described „unknown“ as deliberate; that is a trap, not a decision.

## What Changes

- **Guard instead of trap:** after `ARG WEDGE_BUILD_STAMP`, `app/Dockerfile` gets `ARG WEDGE_ALLOW_UNSTAMPED="0"` and calls `scripts/check-build-stamp.sh` before `npm run build`. Without a stamp and without opt-in, the build aborts with a message naming `sh scripts/docker-build.sh`, `WEDGE_ALLOW_UNSTAMPED=1` and the consequence („Build: unknown“, stale precaches indistinguishable).
- **One source for logic and message:** new `scripts/check-build-stamp.sh` (POSIX sh) carries the guard; the Dockerfile copies and calls it instead of duplicating the message. The script is directly testable (stamped → 0, empty → 1, empty + `WEDGE_ALLOW_UNSTAMPED=1` → 0 with warning).
- **Compose wiring:** `docker-compose.yml` passes `WEDGE_ALLOW_UNSTAMPED: "${WEDGE_ALLOW_UNSTAMPED:-0}"` to `web.build.args` next to `WEDGE_BUILD_STAMP`.
- **Wrapper stays convenient:** `scripts/docker-build.sh` explicitly exports `WEDGE_ALLOW_UNSTAMPED=0` and stamps as before. Without git it warns and aborts, unless `WEDGE_ALLOW_UNSTAMPED=1` makes the unstamped build a deliberate decision – a deployment without git is no longer an accident.
- **Documentation:** the README deployment section and the AGENTS.md Docker section state: a direct `docker compose build` now aborts deliberately, deployment runs via the script, `WEDGE_ALLOW_UNSTAMPED=1` is the escape hatch for intentional unstamped development images, and „unknown“ is no longer possible by accident. The varlock examples also build via the script.
- **No new browser behaviour:** the footer still shows the same stamp; only whether a build without a stamp comes into existence at all changes. Covered as a CI/smoke step.

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `settings-screen`: a web image build without a stamp is rejected; only `WEDGE_ALLOW_UNSTAMPED=1` allows it deliberately, with a warning and „Build: unknown“ in the footer.
- `e2e-tests`: the documented build smoke check additionally covers the rejection (guard script run directly three times) and the unchanged suite stays green; no new Playwright spec, since no new browser behaviour arises.

`container-deployment`, `env-config`, `shot-sync` and the remaining capabilities remain untouched.

## Impact

- **Build/deployment:** `app/Dockerfile`, `docker-compose.yml`, new `scripts/check-build-stamp.sh`, `scripts/docker-build.sh`.
- **Documentation:** `README.md` (deployment incl. varlock example), `AGENTS.md` (commands and Docker deployment).
- **Tests:** no new app test code; guard smoke directly via sh (three cases), existing gate (`npm run build`, `npm run test:e2e`, `npm test`), `openspec validate docker-build-stamp-guard --strict`.
- **Out of scope:** including `.git` in the build context, image tags/labels, CI pipeline, changing the stamp format or the settings UI.
