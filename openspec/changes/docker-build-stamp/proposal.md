# Proposal

## Why

Der sichtbare Build-Stempel (`#build-stamp` im Settings-Footer) zeigt im Docker-Deployment immer „Build: unknown …“. Genau dieses Deployment testet der Nutzer auf dem iPhone, also ist die einzige Info, mit der sich eine veraltete precache-Shell erkennen lässt, dort wertlos.

Ursache (verifiziert): `app/vite.config.js` liest den Stempel aus `git rev-parse --short HEAD`. `.dockerignore` schließt `.git` aus, und `app/Dockerfile` baut `npm run build` im Container ohne Git-Metadaten. `readGitHead()` fällt deshalb auf `unknown` zurück, und jedes Web-Image trägt denselben nutzlosen Stempel.

## What Changes

- **Stempel-Quelle mit Vorrang:** `app/vite.config.js` liest zuerst `WEDGE_BUILD_STAMP` (getrimmt, unverändert übernommen), dann wie bisher `git HEAD + UTC`, sonst `unknown`. Leerer/fehlender Env-Wert ändert das lokale Verhalten nicht.
- **Build-Arg statt `.git` im Kontext:** `app/Dockerfile` nimmt `ARG WEDGE_BUILD_STAMP=""` an und reicht ihn als `ENV` an `npm run build` weiter. Der Build-Kontext bleibt unverändert (kein `.git`).
- **Compose-Verdrahtung:** `docker-compose.yml` übergibt `WEDGE_BUILD_STAMP: "${WEDGE_BUILD_STAMP:-}"` an `web.build.args`. Leer bleibt „unknown“ im Container.
- **Build-Wrapper:** Neu `scripts/docker-build.sh` (POSIX sh, ausführbar) berechnet `<kurzer HEAD> <UTC>` aus dem aktuellen Checkout (auch detached HEAD), exportiert den Wert und ruft `docker compose build "$@"`. Ohne Git: laute Warnung, Build läuft mit „unknown“ weiter – der Stempel darf kein Deployment verhindern.
- **Dokumentation:** README-Deployment und AGENTS.md-Docker-Abschnitt nennen `sh scripts/docker-build.sh`, erklären „unknown“ bei direktem `docker compose build`, den Vergleich Footer-Stempel ↔ deployter Commit gegen veraltete precache-Shells und die Falle `docker compose restart` ohne Rebuild.
- **Smoke-Check statt UI-Test:** Es ändert sich kein Browser-Verhalten, nur der zur Build-Zeit eingesetzte Wert. Nachgewiesen wird die Verdrahtung durch einen Build mit gesetztem `WEDGE_BUILD_STAMP` und einen Grep im gebauten Bundle; die bestehende Playwright-Spec `app/e2e/settings-build-stamp.spec.js` deckt die Anzeige weiter ab.

## Capabilities

### New Capabilities

- keine

### Modified Capabilities

- `settings-screen`: Der Build-Stempel im Footer nennt den vom Build gelieferten Commit auch dann, wenn der Build-Kontext kein `.git` enthält; ohne Env-Wert bleibt der bisherige Git-Fallback.
- `e2e-tests`: Dokumentierter Build-Smoke-Check (Stempel im gebauten Bundle) plus unveränderte, grüne E2E-Suite; keine neue Playwright-Spec, da kein neues Browser-Verhalten entsteht.

`voice-shot-entry`, `practice-session`, `shot-sync`, `session-export` und `server-export` bleiben unberührt.

## Impact

- **Build/Deployment:** `app/vite.config.js`, `app/Dockerfile`, `docker-compose.yml`, neu `scripts/docker-build.sh`.
- **Dokumentation:** `README.md` (Deployment), `AGENTS.md` (Docker-Deployment).
- **Tests:** kein neuer Testcode; Verifikation per Build-Smoke (Grep im Bundle) und bestehendem Gate (`npm run build`, `npm run test:e2e`, `npm test`).
- **Out of scope:** `.git` in den Build-Kontext aufnehmen, Image-Tags/Labels, CI-Pipeline, Änderungen an Settings-UI oder Stempelformat.
