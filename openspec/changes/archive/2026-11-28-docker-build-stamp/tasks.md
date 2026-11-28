# Tasks

## Gruppe 1 — Stempel-Quelle im App-Build

- [x] 1.1 `app/vite.config.js`: `WEDGE_BUILD_STAMP` (getrimmt, unverändert übernommen) vor dem bestehenden `git HEAD + UTC`-Fallback lesen; leerer Wert fällt durch; `unknown` bleibt letzter Fallback.
- [x] 1.2 `app/Dockerfile` (Build-Stage): `ARG WEDGE_BUILD_STAMP=""`, als `ENV` vor `RUN npm run build` durchreichen; `.dockerignore` unverändert lassen (kein `.git` im Kontext).

## Gruppe 2 — Docker-Verdrahtung und Wrapper

- [x] 2.1 `docker-compose.yml` (`web.build.args`): `WEDGE_BUILD_STAMP: "${WEDGE_BUILD_STAMP:-}"`; leer = bisheriges Verhalten (lokal Git, Container `unknown`).
- [x] 2.2 Neu `scripts/docker-build.sh` (ausführbar, POSIX sh): `<kurzer HEAD> <UTC ISO>` aus dem aktuellen Checkout (auch detached HEAD), exportieren, `docker compose build "$@"`; ohne Git laute Warnung und Build mit leerem Stempel, nie Abbruch.

## Gruppe 3 — Dokumentation

- [x] 3.1 `README.md` (Deployment): `sh scripts/docker-build.sh && docker compose up -d`, Hinweis auf „unknown“ bei direktem `docker compose build`, Footer-Stempel ↔ deployter Commit zur Erkennung veralteter precache-Shells, `docker compose restart` ohne Rebuild als Falle.
- [x] 3.2 `AGENTS.md` (Docker-Deployment): Plain-Modus auf das Skript umstellen und Build-Stempel-Bullet ergänzen.

## Gruppe 4 — Verifikation

- [x] 4.1 Build-Smoke: `WEDGE_BUILD_STAMP="deadbeef 2026-11-28T00:00:00Z" npm run build`, danach `grep -l deadbeef app/dist/assets/*.js` (Treffer erwartet) und Kontrolle, dass der Stempel im Bundle steht.
- [x] 4.2 Build ohne Env: `npm run build` und prüfen, dass der Stempel den kurzen HEAD des Checkouts (`git rev-parse --short HEAD`) enthält.
- [x] 4.3 `openspec validate docker-build-stamp --strict` erfolgreich.
- [x] 4.4 Finales Gate (exakt): `export PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg" UV_NO_CONFIG=1` und `cd app && npm run build && npm run test:e2e && npm test` — Build exit 0, E2E 0 failures, Vitest grün.
