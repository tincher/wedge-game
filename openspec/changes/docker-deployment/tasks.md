# Tasks

## 1. App-Image (Static + Proxy)

- [x] 1.1 `app/Caddyfile` anlegen: Site `:80`, `root` auf den Build, `file_server`, `reverse_proxy /api/* server:8000`; keine HTTPS-Weiterleitung. Verify: Caddy-Konfiguration validiert (`caddy validate`), Proxy-Regel vorhanden
- [x] 1.2 `app/Dockerfile` (Multi-Stage): Node-Stage mit `npm ci && npm run build`, Caddy-Runtime mit `dist/` + Caddyfile. Verify: `docker build` erfolgreich; finales Image enthält kein Node/node_modules, aber `dist/sw.js` und die Vosk-Modelle

## 2. Server-Image

- [x] 2.1 `server/Dockerfile` (Multi-Stage): uv/Python-Build-Stage (`uv sync`), schlanke Runtime; varlock-Binary per `COPY --from=ghcr.io/dmno-dev/varlock:<pin>` inkl. `ca-certificates`/`libstdc++`; Entrypoint startet uvicorn mit `WEDGE_HOST`/`WEDGE_PORT` (Default im Container `0.0.0.0:8000`). Verify: Build erfolgreich; Container startet und `GET /api/health` antwortet
- [x] 2.2 Entrypoint so bauen, dass plain env ohne varlock funktioniert und der varlock-Override nur Entrypoint/Mounts tauscht. Verify: Container startet ohne varlock-Konfiguration allein mit gesetzten Umgebungsvariablen

## 3. Compose-Stack

- [x] 3.1 `docker-compose.yml`: Services `web` (App-Image, Port-Mapping) und `server` (Server-Image, Volume für SQLite, `WEDGE_DB_PATH` ins Volume, `environment:` für Konfiguration); keine Secrets in der Datei. Verify: `docker compose up -d` startet beide Container; `GET /api/health` über den web-Port antwortet `{"status": "ok"}`
- [x] 3.2 `docker-compose.varlock.yml` (Override): Entrypoint `varlock run --`, Mounts für `.env.schema` + verschlüsselte Env-Dateien. Verify: Start mit Override validiert die Konfiguration; ungültiger Wert lässt den Server-Container mit benannter Fehlermeldung scheitern; sensitiver Wert erscheint redigiert in `docker compose logs`
- [x] 3.3 `.dockerignore` (node_modules, dist, .venv, data, models, certs, .env.local, .git). Verify: Build-Context enthält keine ignorierten Dateien; kein Secret landet im Image (Layer-Inspektion)

## 4. Persistenz und Konfiguration

- [x] 4.1 Volume-Persistenz verifizieren: Daten speichern, `docker compose up -d --force-recreate server`, Daten prüfen. Verify: Datenbestand unverändert
- [x] 4.2 Env-Override verifizieren: `WEDGE_DB_PATH` auf anderen Pfad im Volume setzen. Verify: Server nutzt den neuen Pfad; Health-Check grün

## 5. Doku und End-to-End

- [x] 5.1 README/AGENTS.md: Deployment-Kommandos (plain + varlock-Override), Volume-Hinweis, Cloud-ready-Notiz (ein HTTP-Port, TLS extern, `:80`-Konfiguration gegen Redirect-Loops). Verify: Kommandos copy-pastefähig
- [x] 5.2 End-to-End: Stack starten, PWA im Browser laden (Service Worker registriert, Assets aus dem Build), Sync-Health über same-origin prüfen, Container neu erstellen, Daten prüfen. Verify: alle Schritte grün; Dev-Workflow (`npm run dev`, `uv run uvicorn`) unverändert nutzbar
- [x] 5.3 E2E: `app/e2e/deployment.spec.js` (Playwright gegen den Compose-Stack, `E2E_BASE_URL` auf den Caddy-Test-Port, per Env-Guard übersprungen wenn kein Stack läuft) gemäß e2e-tests-Spec-DELTA – App-Shell + Service Worker + Vosk-Modelle aus dem Container, Offline nach `setOffline(true)`, same-origin `/api/health` über Caddy, Persistenz über `--force-recreate`. Verify: Spec gegen laufendem Stack grün; `npm run test:e2e` ohne Stack unverändert grün
