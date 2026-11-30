# Tasks

## Group 1 — Stamp source in the app build

- [x] 1.1 `app/vite.config.js`: read `WEDGE_BUILD_STAMP` (trimmed, taken over unchanged) before the existing `git HEAD + UTC` fallback; an empty value falls through; `unknown` remains the last fallback.
- [x] 1.2 `app/Dockerfile` (build stage): `ARG WEDGE_BUILD_STAMP=""`, pass on as `ENV` before `RUN npm run build`; leave `.dockerignore` unchanged (no `.git` in the context).

## Group 2 — Docker wiring and wrapper

- [x] 2.1 `docker-compose.yml` (`web.build.args`): `WEDGE_BUILD_STAMP: "${WEDGE_BUILD_STAMP:-}"`; empty = previous behaviour (git locally, `unknown` in the container).
- [x] 2.2 New `scripts/docker-build.sh` (executable, POSIX sh): `<short HEAD> <UTC ISO>` from the current checkout (also detached HEAD), export, `docker compose build "$@"`; without git a loud warning and build with an empty stamp, never an abort.

## Group 3 — Documentation

- [x] 3.1 `README.md` (deployment): `sh scripts/docker-build.sh && docker compose up -d`, note on „unknown“ with a direct `docker compose build`, footer stamp ↔ deployed commit for detecting stale precache shells, `docker compose restart` without rebuild as a pitfall.
- [x] 3.2 `AGENTS.md` (Docker deployment): switch the plain mode to the script and add the build-stamp bullet.

## Group 4 — Verification

- [x] 4.1 Build smoke: `WEDGE_BUILD_STAMP="deadbeef 2026-11-28T00:00:00Z" npm run build`, then `grep -l deadbeef app/dist/assets/*.js` (match expected) and check that the stamp is in the bundle.
- [x] 4.2 Build without env: `npm run build` and check that the stamp contains the short HEAD of the checkout (`git rev-parse --short HEAD`).
- [x] 4.3 `openspec validate docker-build-stamp --strict` succeeds.
- [x] 4.4 Final gate (exact): `export PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg" UV_NO_CONFIG=1` and `cd app && npm run build && npm run test:e2e && npm test` — build exit 0, E2E 0 failures, vitest green.
