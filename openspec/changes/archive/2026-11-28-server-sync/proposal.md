# Proposal

## Why

Die aufgezeichneten Schläge sollen dauerhaft auf einem Server gespeichert werden – künftig öffentlich erreichbar via Cloudflare, nicht mehr nur im Heimnetz. Der Sync soll automatisch laufen (App-Öffnen, Session-Ende), standardmäßig aus sein und von jedem Self-Hoster mit eigener Server-URL genutzt werden können. Datenverlust ist in jedem Pfad ausgeschlossen; die lokale Historie bleibt offline-first erhalten.

**Revision des ursprünglichen Proposals:** Heimnetz-Annahme ("Kein Auth", `wedge.internal`) und manueller Upload mit Delete-after-ACK sind überholt. Entscheidungen: öffentlicher Betrieb mit Shared Secret (User-Management kommt später), Auto-Sync, Keep-and-Mark statt Löschung, konfigurierbare Aufbewahrung, Server-URL immer explizit (Default vorgefüllt mit der Cloudflare-Produktions-URL, kein leerer/leerer Default, kein same-origin-Fallback).

## What Changes

- **Server: Sync-Endpunkt** `POST /api/sync` – Batch aus Clubs, Sessions (inkl. Toleranz-Feldern aus `session-tolerance`) und Schlägen; transaktional, idempotent über client-generierte IDs, ACK-Listen
- **Server: Shared-Secret-Auth** – `Authorization: Bearer <secret>` gegen `WEDGE_SYNC_SECRET` (Umgebungsvariable, `@sensitive` in `.env.schema`); fail closed: ohne konfiguriertes Secret wird jeder Sync abgelehnt; `GET /api/health` bleibt offen. Dev und Prod nutzen unterschiedliche Secrets
- **Server: SQLite-Schema** – `clubs`, `sessions` (inkl. `tolerance_mode`, `tolerance`, `tolerance_unit`), `shots`; Zugriff über eine dünne Storage-Schicht (austauschbar, z. B. später Postgres)
- **App: Sync-Konfiguration** – Sync standardmäßig **aus**; aktivieren mit Server-URL (Default: vorgefüllt mit der öffentlichen Cloudflare-URL; Entwicklung: `tincher.de`; immer explizit, nie leer) + Secret; Verbindungstest; Speichermodus und Aufbewahrungsfrist konfigurierbar
- **App: Auto-Sync** – bei App-Öffnen (online + konfiguriert) und am Session-Ende (online + konfiguriert); manueller Button bleibt als Alternative
- **App: Keep-and-Mark statt Delete** – nach ACK werden Datensätze lokal als `synced` markiert, niemals durch den Sync gelöscht
- **App: Aufbewahrung** – Speichermodus "local first" (Default: alles bleibt lokal) oder "minimal local" (synced Sessions älter als die Frist werden lokal entfernt); Frist Default 30 Tage, konfigurierbar; Entfernung nur nach erfolgreichem Server-Kontakt und nur für synced Sessions; bei Sync aus wird nichts entfernt
- **App: Sichere Fehlerpfade** – bei jedem Fehler (Netz, 401, Serverfehler, unvollständige Antwort) bleibt alles lokal unverändert

## Capabilities

### New Capabilities

- `e2e-tests`: Playwright-E2E-Abdeckung des Changes (siehe `specs/e2e-tests/spec.md`)

- `shot-store`: Serverseitige Annahme, Validierung und dauerhafte Speicherung der Übungsdaten in SQLite, secret-geschützt und öffentlich betreibbar
- `shot-sync`: App-seitiger, verlustfreier Sync (Auto + manuell) mit Keep-and-Mark, konfigurierbarem Speichermodus/Aufbewahrung und Shared-Secret-Konfiguration

### Modified Capabilities

- `session-history`: die Sessions-Übersicht zeigt alle **lokal gespeicherten** Sessions; bei "minimal local" können synced Sessions jenseits der Aufbewahrungsfrist nach erfolgreichem Server-Kontakt lokal entfallen (bei Sync aus / "local first" unverändert vollständig)
- `local-shot-log`: der Sync-Status-Lebenszyklus wird von "Löschen nach ACK" auf "Markieren nach ACK + optionale Aufbewahrungs-Entfernung" umgestellt; `local-shot-log` löscht weiterhin nie selbstständig Daten

## Impact

- **`server/`:** Endpunkte, DB-Schema/Storage-Schicht, Secret-Prüfung, Tests (FastAPI TestClient)
- **`app/`:** Sync-Service (Snapshot, Upload, ACK-Markierung, Cleanup), Sync-Einstellungen (Toggle, URL, Secret, Speichermodus, Frist, Verbindungstest), Auto-Trigger in `app.js`/`sessionMachine`, Statusanzeige
- **Abhängigkeiten:** `session-tolerance` (Toleranz-Felder im Session-Payload); Koordination mit `docker-deployment` (öffentlicher Stack, same-origin `/api`) und `varlock-env-config` (`WEDGE_SYNC_SECRET` `@sensitive`); `server-csv-export` baut auf diesem Change auf
- **Später:** User-Management ersetzt das Shared Secret durch echte Per-User-Auth; Multi-User/Download-Sync sind Non-Goals dieser Revision
