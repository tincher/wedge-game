## Why

Der Cloudflare-Tunnel läuft heute außerhalb des Repos: `docker ps` veröffentlicht den Caddy-Port auf `0.0.0.0:8080`, und ein `cloudflared`-Prozess wird separat (systemd oder ad hoc) betrieben. Damit hängt das öffentliche Deployment an einem zweiten, handgepflegten Mechanismus, der beim Neuaufsetzen der VM im Proxmox-Gastnetz vergessen wird – und der Web-Port ist im Gastnetz von jedem Gerät erreichbar, obwohl ihn ausschließlich der Tunnel braucht.

## What Changes

- **`cloudflared` als dritter Compose-Service**: token-basierter (remotely-managed) Tunnel mit gepinntem Image, `depends_on: web` und `restart: unless-stopped`; der Service hat keinen veröffentlichten Port und wird über das Compose-Profil `tunnel` aktiviert, damit lokaler Dev-Betrieb und E2E ohne Token unverändert laufen.
- **Ingress über das Compose-Netz statt über den Host-Port**: Der Tunnel zeigt auf `http://web:80`. Es gibt keinen Umweg mehr über `localhost:8080`.
- **`web` bindet nur noch an Loopback**: `127.0.0.1:${WEDGE_HTTP_PORT}:80` statt `0.0.0.0:${WEDGE_HTTP_PORT}:80`. Direkter Zugriff für lokale Prüfungen und die bestehende `deployment.spec.js` bleibt möglich, aus dem Gastnetz ist der Port aber nicht mehr erreichbar.
- **Neue Variable `WEDGE_TUNNEL_TOKEN`** in der `.env.schema` (`@sensitive`, kein Default); fehlt sie, scheitert der Tunnel-Container sofort mit sichtbarer cloudflared-Fehlermeldung (`docker compose ps`: `Restarting`), statt still ohne Tunnel weiterzulaufen.
- **Dokumentation**: README und AGENTS.md beschreiben den dreiteiligen Stack, den Token-Workflow und den Produktions-Startbefehl mit Profil.

Kein **BREAKING**-Wechsel für den Dev-Workflow: `docker compose up -d` startet weiterhin nur `web` und `server`. Die öffentliche Erreichbarkeit kommt mit `docker compose --profile tunnel up -d` hinzu.

## Capabilities

### New Capabilities

Keine.

### Modified Capabilities

- `container-deployment`: Der Stack umfasst einen dritten Container (`cloudflared`), der Web-Port wird nur noch an Loopback veröffentlicht, und der Tunnel-Ingress zielt auf den internen Service statt auf einen Host-Port.
- `e2e-tests`: Die Deployment-Spec belegt als Smoke-Schritt, dass `web` ausschließlich an `127.0.0.1` gebunden ist und der Tunnel-Service im Compose-Modell mit Profil `tunnel` vorhanden und ohne veröffentlichte Ports konfiguriert ist.

## Impact

- **`docker-compose.yml`**: neuer Service `cloudflared` (Profil `tunnel`), `web`-Portbindung auf `127.0.0.1`
- **`.env.schema`**: neue Variable `WEDGE_TUNNEL_TOKEN` (`@sensitive`)
- **`app/e2e/deployment.spec.js`**: zusätzliche Smoke-Szenarien (Loopback-Bindung, Tunnel-Service im Compose-Modell)
- **`README.md`, `AGENTS.md`**: Deployment-Kommandos und Tunnel-Token-Workflow
- **Nicht betroffen**: App-Code, Server-Code, Caddy-Konfiguration, varlock-Override (der Tunnel-Token bleibt in beiden Modi eine plain Umgebungsvariable), Dev-Workflow (`npm run dev`, `uv run uvicorn`)
