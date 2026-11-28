# Proposal

## Why

`scripts/docker-build.sh` stempelt den Web-Build korrekt, aber ein direktes `docker compose build` umgeht es. Der Nutzer hat genau das getan: Der ausgelieferte JS-Bundle enthält die neuen IA-Strings **und** den literalen Stempel `unknown 2026-11-28T14:38:40.796Z`. Der Settings-Footer nennt damit keinen Commit, und eine veraltete precache-Shell auf dem iPhone lässt sich nicht mehr vom aktuellen Build unterscheiden – obwohl der Build inhaltlich neu war. Die bisherige Doku bezeichnete „unknown“ als bewusst; das ist eine Falle, keine Entscheidung.

## What Changes

- **Guard statt Falle:** `app/Dockerfile` bekommt nach `ARG WEDGE_BUILD_STAMP` das `ARG WEDGE_ALLOW_UNSTAMPED="0"` und ruft vor `npm run build` `scripts/check-build-stamp.sh` auf. Ohne Stempel und ohne Opt-in bricht der Build mit einer Meldung ab, die `sh scripts/docker-build.sh`, `WEDGE_ALLOW_UNSTAMPED=1` und die Folge nennt („Build: unknown“, veraltete precaches nicht unterscheidbar).
- **Eine Quelle für Logik und Meldung:** Neu `scripts/check-build-stamp.sh` (POSIX sh) trägt den Guard; das Dockerfile kopiert und ruft es, statt die Meldung zu duplizieren. Das Skript ist direkt testbar (gestempelt → 0, leer → 1, leer + `WEDGE_ALLOW_UNSTAMPED=1` → 0 mit Warnung).
- **Compose-Verdrahtung:** `docker-compose.yml` reicht `WEDGE_ALLOW_UNSTAMPED: "${WEDGE_ALLOW_UNSTAMPED:-0}"` neben `WEDGE_BUILD_STAMP` an `web.build.args` durch.
- **Wrapper bleibt komfortabel:** `scripts/docker-build.sh` exportiert `WEDGE_ALLOW_UNSTAMPED=0` explizit und stempelt wie bisher. Ohne git warnt es und bricht ab, außer `WEDGE_ALLOW_UNSTAMPED=1` macht den ungestempelten Build zur bewussten Entscheidung – ein Deployment ohne git ist kein Zufall mehr.
- **Dokumentation:** README-Deployment und AGENTS.md-Docker-Abschnitt sagen: direktes `docker compose build` bricht jetzt bewusst ab, Deployment läuft über das Skript, `WEDGE_ALLOW_UNSTAMPED=1` ist der Escape Hatch für absichtliche ungestempelte Entwicklungs-Images, und „unknown“ ist nicht mehr versehentlich möglich. Auch die varlock-Beispiele bauen über das Skript.
- **Kein neues Browser-Verhalten:** Der Footer zeigt weiterhin denselben Stempel; geändert wird nur, ob ein Build ohne Stempel überhaupt entsteht. Abgedeckt als CI-/Smoke-Schritt.

## Capabilities

### New Capabilities

- keine

### Modified Capabilities

- `settings-screen`: Ein Web-Image-Build ohne Stempel wird abgelehnt; nur `WEDGE_ALLOW_UNSTAMPED=1` erlaubt ihn bewusst, mit Warnung und „Build: unknown“ im Footer.
- `e2e-tests`: Der dokumentierte Build-Smoke-Check deckt zusätzlich die Ablehnung ab (Guard-Skript dreimal direkt ausgeführt) und die unveränderte Suite bleibt grün; keine neue Playwright-Spec, da kein neues Browser-Verhalten entsteht.

`container-deployment`, `env-config`, `shot-sync` und die übrigen Capabilities bleiben unberührt.

## Impact

- **Build/Deployment:** `app/Dockerfile`, `docker-compose.yml`, neu `scripts/check-build-stamp.sh`, `scripts/docker-build.sh`.
- **Dokumentation:** `README.md` (Deployment inkl. varlock-Beispiel), `AGENTS.md` (Kommandos und Docker-Deployment).
- **Tests:** kein neuer App-Testcode; Guard-Smoke direkt per sh (drei Fälle), bestehendes Gate (`npm run build`, `npm run test:e2e`, `npm test`), `openspec validate docker-build-stamp-guard --strict`.
- **Out of scope:** `.git` in den Build-Kontext aufnehmen, Image-Tags/Labels, CI-Pipeline, Stempelformat oder Settings-UI ändern.
