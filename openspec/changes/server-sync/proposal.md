# Proposal

## Why

Die auf dem Handy aufgezeichneten Schläge sollen auf Knopfdruck auf den Heimserver hochgeladen und dort dauerhaft gespeichert werden. Erst wenn der Server den Empfang gesichert bestätigt, dürfen die Daten lokal gelöscht werden – ein Datenverlust durch halbfertige Uploads muss ausgeschlossen sein.

## What Changes

- **Server: Sync-Endpunkt** `POST /api/sync` – nimmt einen Batch aus Schlägern, Sessions und Schläger-Stammdaten entgegen, speichert transaktional in SQLite, idempotent über die client-generierten IDs, und antwortet mit einer ACK-Liste aller gespeicherten IDs
- **Server: SQLite-Schema** – Tabellen `clubs`, `sessions`, `shots` (inkl. Einheit, Modus, Zeitpunkten, Server-Eingangszeit)
- **App: Sync-Bereich** – Button "Daten hochladen", Zähler ausstehender Datensätze, Statusanzeige (letzter erfolgreicher Sync), Server-URL aus den Einstellungen (Default `http://wedge.internal`) mit Verbindungstest
- **App: Sichere Löschung** – nach erfolgreichem Upload werden lokal exakt die IDs gelöscht, die der Server per ACK bestätigt hat; bei jedem Fehler (Netz, Serverfehler, unvollständige Antwort) bleibt alles lokal erhalten

## Capabilities

### New Capabilities

- `shot-store`: Serverseitige Annahme, Validierung und dauerhafte Speicherung der synchronisierten Übungsdaten in SQLite
- `shot-sync`: Appseitiger, verlustsicherer Upload mit bestätigungsbasierter lokaler Löschung (erst ACK, dann löschen)

### Modified Capabilities

Keine.

## Impact

- `server/`: neue Endpunkte, DB-Schema und -Zugriffsschicht, Tests mit FastAPI TestClient
- `app/`: Sync-Service (Sammeln, Senden, ACK-Auswertung, Löschung), Sync-UI; nutzt `serverUrl` aus den Einstellungen (Platzhalter aus `app-core-game`)
- Kein Auth (Heimnetz, Server unter `wedge.internal`); Baut auf `app-core-game` (local-shot-log) und `setup-project` auf
