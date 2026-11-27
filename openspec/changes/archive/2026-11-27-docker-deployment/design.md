# Design

## Context

Monorepo aus `app/` (Vite-PWA, Vanilla-JS, Offline-first mit Service Worker + Vosk-Modellen) und `server/` (FastAPI via uv, heute nur `GET /api/health`, SQLite-Pfad über `WEDGE_DB_PATH`). Die App soll bald öffentlich via Cloudflare erreichbar sein; Multi-User ist die Richtung, User-Management kommt später. Siehe proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Reproduzierbares Deployment mit einem Befehl; ein öffentlicher Hostname, same-origin API
- Persistente Datenhaltung; Konfiguration ohne Secrets im Image
- Optionaler varlock-Modus für agent-sicheres Debugging (Schema statt Werte, redigierte Logs)
- Cloudflare-ready: TLS terminiert extern, ein HTTP-Port

**Non-Goals:**
- Cloudflare-Tunnel-/DNS-Konfiguration (Infrastruktur noch unklar; eigener späterer Schritt)
- Auth/Multi-User (kommt mit `server-sync`-Revision bzw. User-Management-Change)
- Postgres o. ä. als Datenbank (bewusst später; Layout muss den Wechsel erlauben)
- Änderung des Dev-Workflows

## Decisions

1. **Zwei Container (Compose) statt kombiniertem Image.** Static-Container (Caddy) + Server-Container (FastAPI). *Alternativen:* (B) nur App-Container – verworfen, weil der Server öffentlich werden soll; (C) ein kombiniertes Image, FastAPI serviert StaticFiles – verworfen, weil die App bald öffentlich mit Multi-User-Richtung ist: getrennte Images erlauben unabhängige Rebuilds, einen schweren ML-Backend-Ausbau ohne PWA-Beeinträchtigung und saubere spätere Skalierung. Der Routing-Nachteil von A wird durch Entscheidung 3 aufgehoben.

2. **Caddy als Static-Server/Proxy.** *Alternative:* nginx – gleichwertig, aber Caddy hat die kleinere Konfiguration und sanfte Defaults. Wichtig hinter dem Tunnel: Site als `:80` (plain HTTP) konfigurieren, damit Caddys automatisches HTTPS keine ACME-Fehler oder Redirect-Loops mit Cloudflare ("Always Use HTTPS") produziert.

3. **Ein Hostname, `/api/*`-Proxy im Static-Container** statt zwei Hostnames (`wedge.` + `api.`). Same-origin: kein CORS, eine Tunnel-Ingress-Regel, eine öffentliche Oberfläche für späteres Auth. Der `/api/*`-Proxy bleibt für interne Aufrufe (Health-Checks, spätere same-origin-Nutzung) bestehen; die App selbst nutzt für Sync/Modell-Download die explizit konfigurierte `serverUrl` (Default vorgefüllt mit der Cloudflare-URL, siehe `server-sync`-Revision) – kein leerer Default, kein clientseitiger `/api`-Fallback. *Alternative:* zwei Hostnames – verworfen (CORS-Konfiguration, zwei Ingress-Regeln, App muss API-URL kennen).

4. **Multi-Stage-Builds.** App: Node-Build-Stage (`npm ci && npm run build`) → Caddy-Runtime mit `dist/`. Server: uv/Python-Stage → schlanke Runtime; kein Node im finalen Image. Das varlock-Binary wird aus versioniertem `ghcr.io/dmno-dev/varlock` in das Server-Image kopiert (kein curl/Node nötig; Alpine-Abhängigkeiten `ca-certificates`, `libstdc++` beachten).

5. **SQLite jetzt, austauschbar später.** Datenbank in einem Volume, Pfad über `WEDGE_DB_PATH`. Der Server-Zugriff bleibt hinter einer dünnen Storage-Schicht (aus `server-sync`); ein späterer Postgres-Wechsel ist ein abgegrenzter Change: neuer Container/Adapter, gleiche API. Nichts im Docker-Layout hardcodet SQLite über Volume/Konfiguration hinaus. *Alternative:* sofort Postgres – verworfen (Overhead für einen Ein-Nutzer-Heimserver; Wechsel bleibt offen).

6. **Plain env als Default, optionaler varlock-Modus per Compose-Override.** Standard: `environment:` in compose, Self-Hoster brauchen kein varlock. Optional: `docker-compose.varlock.yml` schaltet den Entrypoint auf `varlock run -- uvicorn …` und mountet `.env.schema` + verschlüsselte Env-Dateien; Validierung beim Start, Redaktion sensibler Werte in Logs, Agent-Debugging über die Schema ohne Secret-Exposition. *Alternativen (offizielle varlock-Docker-Pattern):* CI-only-Validation – verworfen, weil Agenten beim Debugging im Container Klartext-Secrets sähen; Deploy-time-Freeze – verworfen, weil kein varlock-Wrapper/Redaktion im Runtime läuft. Ehrliche Grenze: der Prozess hält das Sync-Secret im Speicher (unvermeidbar für ein inbound Secret); varlock schützt at-rest, in Logs und die Agent-Oberfläche. **Dev und Prod nutzen unterschiedliche Secrets**, damit das Restrisiko praktisch keines ist.

7. **Cloudflare-ready, aber nicht konfiguriert.** Ein HTTP-Port; ein späterer Tunnel zeigt auf den Static-Container. Caddy `:80` vermeidet Auto-HTTPS/Redirect-Loops; reale Client-IPs später über `trusted_proxies` (Cloudflare-Ranges) – relevant erst mit Auth/Rate-Limiting.

## Risks / Trade-offs

- [Caddy-Auto-HTTPS hinter Tunnel] → Site explizit als `:80` konfigurieren; Doku nennt den Redirect-Loop-Fall
- [varlock-Binary vergrößert das Server-Image] → akzeptiert (wenige zig MB); versioniertes GHCR-Image, kein Node
- [SQLite-Volume bindet das Layout an eine Datei-DB] → Storage-Schicht + env-Konfiguration halten den Postgres-Wechsel contained
- [Öffentlicher Stack ohne Auth bis zum Sync-Change] → Stack wird erst mit `server-sync`-Revision (Shared Secret) öffentlich exponiert; bis dahin nur lokal/LAN betrieben
- [Compose-Override drifted vom Haupt-Compose] → Override enthält nur Entrypoint/Mounts; gemeinsame Konfiguration bleibt in `docker-compose.yml`

## Migration Plan

1. Images bauen, `docker compose up -d` lokal starten; Health-Check über die App-Origin prüfen
2. Datenpersistenz prüfen (Volume übersteht `--force-recreate`)
3. Optionalen varlock-Modus mit dem Override testen (Validierung + Redaktion)
4. Später: Cloudflare-Tunnel auf den Static-Port zeigen lassen (eigener Change)
5. Rollback: `docker compose down`; Dev-Workflow ist unverändert nutzbar

## Open Questions

- Konkrete Cloudflare-Infrastruktur (Tunnel vs. direkter Proxy, Domain, Access-Policies) – bewusst vertagt; ändert Specs/Approach/Tasks dieses Changes nicht (ein HTTP-Port genügt allen Varianten)
