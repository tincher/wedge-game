# Tasks

## Group 1 — Guard in the build

- [x] 1.1 New `scripts/check-build-stamp.sh` (POSIX sh, executable): trim the stamp; stamped → exit 0; empty + `WEDGE_ALLOW_UNSTAMPED=1` → exit 0 with warning; otherwise exit 1 with a message naming `sh scripts/docker-build.sh`, `WEDGE_ALLOW_UNSTAMPED=1` and the consequence („Build: unknown“, stale precaches indistinguishable).
- [x] 1.2 `app/Dockerfile` (build stage): add `ARG WEDGE_ALLOW_UNSTAMPED="0"` after `ARG WEDGE_BUILD_STAMP`, copy `scripts/check-build-stamp.sh` and call it before `npm run build`; no second copy of the message.
- [x] 1.3 `docker-compose.yml` (`web.build.args`): `WEDGE_ALLOW_UNSTAMPED: "${WEDGE_ALLOW_UNSTAMPED:-0}"` next to `WEDGE_BUILD_STAMP`.

## Group 2 — Wrapper and documentation

- [x] 2.1 `scripts/docker-build.sh`: behaviour unchanged, export `WEDGE_ALLOW_UNSTAMPED=0` explicitly; without git warn and abort, unless `WEDGE_ALLOW_UNSTAMPED=1` deliberately allows the unstamped build; the message says so.
- [x] 2.2 `README.md` (deployment): a direct `docker compose build` aborts deliberately, deployment via the script, escape hatch `WEDGE_ALLOW_UNSTAMPED=1`, „unknown“ no longer by accident; the varlock example builds via the script.
- [x] 2.3 `AGENTS.md` (commands + Docker deployment): switch the build command to `sh scripts/docker-build.sh` and update the build-stamp bullet accordingly.

## Group 3 — OpenSpec

- [x] 3.1 `proposal.md` with Why/What/Capabilities/Impact; delta specs `settings-screen` (rejection of unstamped builds) and `e2e-tests` (smoke covers the rejection).
- [x] 3.2 `openspec validate docker-build-stamp-guard --strict` succeeds.

## Group 4 — Verification

- [x] 4.1 Guard cases directly: `sh scripts/check-build-stamp.sh` without a stamp → exit 1 with message; `WEDGE_BUILD_STAMP="e1c4be2 2026-11-28T00:00:00Z" sh scripts/check-build-stamp.sh` → exit 0; `WEDGE_BUILD_STAMP="" WEDGE_ALLOW_UNSTAMPED=1 sh scripts/check-build-stamp.sh` → exit 0 with warning.
- [x] 4.2 Build smoke: `WEDGE_BUILD_STAMP="deadbeef 2026-11-28T00:00:00Z" npm run build`, then grep for `deadbeef` in `app/dist/assets/*.js`.
- [x] 4.3 Final gate (exact): `export PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg" UV_NO_CONFIG=1` and `cd app && npm run build && npm run test:e2e && npm test` — build exit 0, E2E 79 passed/3 skipped/0 failures, vitest 283/283.
