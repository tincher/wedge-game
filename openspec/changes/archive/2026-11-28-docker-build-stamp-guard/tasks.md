# Tasks

## Gruppe 1 — Guard im Build

- [x] 1.1 Neu `scripts/check-build-stamp.sh` (POSIX sh, ausführbar): Stempel trimmen; gestempelt → Exit 0; leer + `WEDGE_ALLOW_UNSTAMPED=1` → Exit 0 mit Warnung; sonst Exit 1 mit Meldung, die `sh scripts/docker-build.sh`, `WEDGE_ALLOW_UNSTAMPED=1` und die Folge („Build: unknown“, veraltete precaches nicht unterscheidbar) nennt.
- [x] 1.2 `app/Dockerfile` (Build-Stage): nach `ARG WEDGE_BUILD_STAMP` das `ARG WEDGE_ALLOW_UNSTAMPED="0"` ergänzen, `scripts/check-build-stamp.sh` kopieren und vor `npm run build` aufrufen; keine zweite Kopie der Meldung.
- [x] 1.3 `docker-compose.yml` (`web.build.args`): `WEDGE_ALLOW_UNSTAMPED: "${WEDGE_ALLOW_UNSTAMPED:-0}"` neben `WEDGE_BUILD_STAMP`.

## Gruppe 2 — Wrapper und Dokumentation

- [x] 2.1 `scripts/docker-build.sh`: Verhalten unverändert, `WEDGE_ALLOW_UNSTAMPED=0` explizit exportieren; ohne git warnen und abbrechen, außer `WEDGE_ALLOW_UNSTAMPED=1` erlaubt den ungestempelten Build bewusst; Meldung sagt das.
- [x] 2.2 `README.md` (Deployment): direktes `docker compose build` bricht bewusst ab, Deployment über das Skript, Escape Hatch `WEDGE_ALLOW_UNSTAMPED=1`, „unknown“ nicht mehr versehentlich; varlock-Beispiel baut über das Skript.
- [x] 2.3 `AGENTS.md` (Kommandos + Docker-Deployment): Build-Kommando auf `sh scripts/docker-build.sh` umstellen und das Build-Stempel-Bullet entsprechend aktualisieren.

## Gruppe 3 — OpenSpec

- [x] 3.1 `proposal.md` mit Why/What/Capabilities/Impact; Delta-Specs `settings-screen` (Ablehnung ungestempelter Builds) und `e2e-tests` (Smoke deckt die Ablehnung).
- [x] 3.2 `openspec validate docker-build-stamp-guard --strict` erfolgreich.

## Gruppe 4 — Verifikation

- [x] 4.1 Guard-Fälle direkt: `sh scripts/check-build-stamp.sh` ohne Stempel → Exit 1 mit Meldung; `WEDGE_BUILD_STAMP="e1c4be2 2026-11-28T00:00:00Z" sh scripts/check-build-stamp.sh` → Exit 0; `WEDGE_BUILD_STAMP="" WEDGE_ALLOW_UNSTAMPED=1 sh scripts/check-build-stamp.sh` → Exit 0 mit Warnung.
- [x] 4.2 Build-Smoke: `WEDGE_BUILD_STAMP="deadbeef 2026-11-28T00:00:00Z" npm run build`, danach Grep nach `deadbeef` in `app/dist/assets/*.js`.
- [x] 4.3 Finales Gate (exakt): `export PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg" UV_NO_CONFIG=1` und `cd app && npm run build && npm run test:e2e && npm test` — Build exit 0, E2E 79 passed/3 skipped/0 failures, Vitest 283/283.
