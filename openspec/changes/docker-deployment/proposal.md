# Proposal

## Why

Die App soll bald öffentlich erreichbar sein (Cloudflare vor dem Heimserver). Heute existiert nur ein Dev-Betrieb: `npm run dev`/`preview` für die App und `uvicorn` auf `127.0.0.1` für den Server – ohne reproduzierbares Deployment, ohne Persistenz-Konzept und ohne öffentliche Erreichbarkeit.

## What Changes

- **Docker-Compose-Deployment mit zwei Containern**: Caddy serviert den Produktions-Build der PWA (inkl. Service Worker und Vosk-Modelle) und proxyt `/api/*` an den FastAPI-Container; ein öffentlicher Hostname, same-origin, kein CORS
- **Multi-Stage-Dockerfiles**: Node-Build-Stage → Caddy-Runtime; Python/uv-Stage → Server-Runtime (kein Node im finalen Image)
- **SQLite-Persistenz in einem Volume** (`WEDGE_DB_PATH` zeigt hinein); der Storage-Zugriff bleibt austauschbar (später z. B. Postgres)
- **Konfiguration über plain Umgebungsvariablen** (compose `environment:`); keine Secrets im Image
- **Optionaler varlock-Modus**: ein Compose-Override schaltet den Server-Entrypoint auf `varlock run --` (Schema-Validierung beim Start, Redaktion sensibler Werte in Logs); Default bleibt plain env für Self-Hoster
- **Cloudflare-ready, aber Cloudflare selbst ist Non-Goal**: ein HTTP-Port, TLS terminiert extern (Tunnel); keine Tunnel-Konfiguration in diesem Change
- **Kein Auth in diesem Change**; nichts wird verbaut, was Multi-User später blockiert (Auth kommt mit dem `server-sync`-Revision bzw. einem späteren User-Management-Change)

Keine **BREAKING**-Änderungen; der Dev-Workflow (`npm run dev`, `uv run uvicorn`) bleibt unverändert.

## Capabilities

### New Capabilities

- `e2e-tests`: Playwright-E2E-Abdeckung des Changes (siehe `specs/e2e-tests/spec.md`)

- `container-deployment`: Reproduzierbares Deployment der App und des Servers als zwei Container mit same-origin-API-Routing, persistenter Datenhaltung, Konfiguration über Umgebungsvariablen und optionalem varlock-Modus

### Modified Capabilities

Keine.

## Impact

- **Neu:** `app/Dockerfile`, `app/Caddyfile`, `server/Dockerfile`, `docker-compose.yml`, `docker-compose.varlock.yml`, `.dockerignore`
- **`server/`:** Bind im Container auf `0.0.0.0` über `WEDGE_HOST`/`WEDGE_PORT` (Deklaration aus `varlock-env-config`); SQLite-Datei im Volume; Storage-Schicht bleibt austauschbar
- **`app/`:** keine Code-Änderung – nur der Produktions-Build wird ausgeliefert
- **Doku:** README/AGENTS.md (Deployment-Kommandos); Koordination mit `varlock-env-config` (Secret-Deklaration, optionales Docker-Pattern) und `server-sync` (öffentlicher Betrieb)
- **Abhängigkeiten:** keine harten; `varlock-env-config` sollte die Variablen deklarieren, bevor der optionale varlock-Modus genutzt wird
