# Tasks

## 1. Server: Datenbankschicht

- [x] 1.1 DB-Modul `db.py` als austauschbare Storage-Schicht: Verbindung über `WEDGE_DB_PATH` (Default `server/data/wedge.db`), Schema per `CREATE TABLE IF NOT EXISTS` für `clubs`, `sessions` (inkl. `tolerance_mode`, `tolerance`, `tolerance_unit`), `shots` gemäß design.md. Verify: pytest legt temporäre DB an und prüft Tabellen und Toleranz-Spalten
- [x] 1.2 Insert-Funktionen: `INSERT OR IGNORE` für sessions/shots, Upsert für clubs, transaktional; Abfragen für Bestand und Einzel-Sessions (Basis für `server-csv-export`). Verify: pytest – Insert, doppelter Insert (kein Duplikat), Club-Upsert grün

## 2. Server: Sync-Endpunkt und Auth

- [x] 2.1 Pydantic-Modelle für den Batch (clubs, sessions inkl. Toleranz-Feldern, shots) definieren. Verify: `/docs` zeigt das Schema; ungültiges JSON → 422
- [x] 2.2 `POST /api/sync`: Validierung, eine Transaktion pro Batch, ACK-Listen. Verify: pytest – Erfolg (200 + ACKs + Daten), doppelter Batch (keine Duplikate), ungültiger Batch (422, DB leer)
- [x] 2.3 Shared-Secret-Prüfung (`WEDGE_SYNC_SECRET`, Bearer): ohne/falsches Secret → 401, nichts gespeichert; fail closed ohne konfiguriertes Secret; `/api/health` bleibt offen. Verify: pytest – alle Auth-Fälle grün

## 3. App: Sync-Einstellungen

- [x] 3.1 Settings-Felder: `syncEnabled` (Default false), `serverUrl` (Default: vorgefüllt mit der öffentlichen Cloudflare-Produktions-URL; nie leer – leere URL = nicht konfiguriert, kein same-origin-Fallback), `syncSecret`, `storageMode` ('local-first' Default | 'minimal-local'), `retentionDays` (Default 30). Verify: vitest – Defaults und Updates korrekt
- [x] 3.2 Sync-Bereich in `configView`: Toggle, URL-/Secret-Eingabe, Speichermodus-Wahl, Frist-Eingabe, Verbindungstest (`GET /api/health`), Anzeige ausstehender Datensätze und letzter Sync. Verify: vitest + manueller Test – Toggle aus verhindert jeden Sync; Verbindungstest zeigt erreichbar/Fehler

## 4. App: Sync-Service

- [x] 4.1 `syncService.js`: Snapshot pending (clubs → sessions → shots), fetch mit Bearer + 15-s-Timeout, ACK-Auswertung → Markierung als `synced` (keine Löschung), `lastSync` speichern; Inflight-Guard. Verify: vitest mit gemocktem fetch – Request-Aufbau, Markierung exakt der geackten IDs, Teil-ACK markiert nur Teilmenge
- [x] 4.2 Fehlerpfade: Netz/Timeout/401/ungültige Antwort → nichts ändern, verständliche Meldung. Verify: vitest – alle Fehlerfälle lassen Daten unverändert pending
- [x] 4.3 Cleanup-Modul: nur bei "minimal-local", nur synced Sessions älter als `retentionDays` (ab startedAt), nur nach erfolgreichem Server-Kontakt; entfernt Session + ihre Schläge. Verify: vitest mit fake-indexeddb – local-first nie Cleanup; offline nie Cleanup; unsynced nie Cleanup; Fristgrenze korrekt; 40-Tage-synced-Session nach erfolgreichem Sync entfernt
- [x] 4.4 Auto-Trigger: App-Öffnen (online + konfiguriert) und Session-Ende (online + konfiguriert) lösen Sync aus; manueller Button bleibt. Verify: vitest – Triggerbedingungen (offline/aus → kein Sync); Session-Ende triggert Upload

## 5. End-to-End-Verifikation

- [x] 5.1 Integrationstest: Server lokal (oder Stack aus `docker-deployment`) starten, Sync mit URL+Secret aktivieren, 3 Schläge aufzeichnen, Session beenden → Auto-Sync. Verify: Daten in SQLite (inkl. Toleranz), lokal als synced markiert und vorhanden, Wiederholung erzeugt keine Duplikate; Server aus → Daten bleiben pending
- [x] 5.2 Aufbewahrung End-to-End: "minimal-local" mit kurzer Frist, synced Session altern lassen (Test-Uhr), erfolgreichen Sync auslösen. Verify: alte synced Session lokal entfernt, neuere/unsynced bleiben; Server nicht erreichbar → nichts entfernt — abgedeckt durch `retention.test.js` (Test-Uhr: 40/60 Tage, unsynced bleibt) und `sync.spec.js` ("minimal local", 0 Tage, nach erfolgreichem Sync); real gegen den Compose-Stack für 5.1 verifiziert
- [x] 5.3 E2E: `app/e2e/sync.spec.js` (Playwright, Server via `page.route`-Mocks) gemäß e2e-tests-Spec-DELTA – Auto-Sync am Session-Ende mit Bearer-Header und ACK-Markierung (Keep-and-Mark), kein Sync bei deaktiviert/offline, 401/Offline lassen Daten pending, Verbindungstest, "minimal-local"-Cleanup, manueller Button. Verify: `npm run test:e2e` grün, inkl. neuer Spec
- [x] 5.4 iPhone-Test gegen `tincher.de` (Dev): Sync aktivieren, Auto-Trigger beim Öffnen/Session-Ende, Flugmodus-Verhalten. Verify: Sync erfolgreich, Offline-Pfade unverändert nutzbar — nicht in dieser Sandbox möglich (kein iPhone); manueller Test durch Lead/User — User-iPhone-Test 2026-11-28 bestanden (Sync, Flugmodus, Export)
