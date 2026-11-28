# Proposal

## Why

Die vollständige Historie liegt auf dem Server (Sync löscht lokal nichts, aber "minimal local" entfernt synced Sessions nach der Aufbewahrungsfrist; später kommen mehrere Geräte/Nutzer dazu). Ein server-seitiger CSV-Export macht den gesamten Datenbestand unabhängig vom Gerät exportierbar – mit denselben session-eigenen Toleranz-Informationen wie der App-Export.

## What Changes

- **Server: Export-Endpunkt** `GET /api/export` – liefert alle gespeicherten Schläge als CSV im einheitlichen Schema (inkl. Toleranz-Spalten der Session, `within_threshold` serverseitig aus der gespeicherten Session-Schwelle berechnet)
- **Server: Einzel-Export** `GET /api/export?session=<id>` – nur die Schläge dieser Session; unbekannte ID → 404
- **Auth**: beide Endpunkte sind durch das Shared Secret (`Authorization: Bearer`) geschützt; ohne oder mit falschem Secret → 401; ist serverseitig kein Secret konfiguriert, wird jeder Export abgelehnt (fail closed)
- **App: Button "Vom Server exportieren"** in den Einstellungen (sichtbar bei konfiguriertem Sync), lädt den Alle-Export über den Endpunkt (fetch mit Auth-Header → Blob-Download); Einzel-Export bleibt API-only (keine App-UI dafür)
- **Format** identisch zum App-Export: Komma/Punkt/ISO/UTF-8, Header, eine Zeile pro Schlag

## Capabilities

### New Capabilities

- `e2e-tests`: Playwright-E2E-Abdeckung des Changes (siehe `specs/e2e-tests/spec.md`)

- `server-export`: Server-seitiger, secret-geschützter CSV-Export des gesamten Datenbestands oder einer einzelnen Session im einheitlichen, self-describing Schema – plus App-Button für den Alle-Export

### Modified Capabilities

Keine. (Auth-Anforderungen des Sync-Endpunkts leben im `server-sync`-Change; dieser Change nutzt dieselbe Secret-Prüfung.)

## Impact

- **`server/`:** Export-Modul (CSV-Serialisierung, Abfrage über die Storage-Schicht), Endpunkte in der API-Factory, Shared-Secret-Prüfung (aus `server-sync`), pytest-Tests
- **`app/`:** Export-Service-Erweiterung (fetch mit Bearer-Header, Blob-Download), Button in `configView` (nur bei konfiguriertem Sync), Fehlerbehandlung (offline/nicht erreichbar/401)
- **Abhängigkeiten:** `server-sync`-Revision (Daten + Auth + Toleranz-Felder im Session-Payload) und `session-tolerance` (Schema-Felder); dieser Change ist explizit der letzte in der Kette
