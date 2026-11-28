# Proposal

## Why

Die Trainingsdaten sollen für externe Auswertung (Excel, Numbers, pandas) und als Backup exportierbar sein – vollständig offline, da die App offline-first ist und die Daten lokal in IndexedDB liegen.

## What Changes

- **CSV-Export einer einzelnen Session** über einen Button in der Session-Zusammenfassung
- **CSV-Export aller lokal gespeicherten Sessions** (eine kombinierte Datei) über einen Button in den Einstellungen
- **Eine Zeile pro Schlag**, Session-Metadaten pro Zeile wiederholt; identisches Schema für Einzel- und Alle-Export
- **Rohwerttreue**: gespeicherte Werte und Einheiten ohne Umrechnung/Rundung; Abweichung als exakte ganzzahlige Differenz in der Einheit des Schlags
- **Self-describing Schema** mit den Toleranz-Feldern der Session (`tolerance_mode`, `session_tolerance`, `tolerance_unit` – immer gefüllt) und `within_threshold`, berechnet aus der session-eigenen Schwelle (exakter Check)
- **Format**: Komma-getrennt, Punkt-Dezimal, ISO-Zeitstempel, UTF-8, Header; Dateinamen `wedge-session-<datum>.csv` / `wedge-all-sessions-<datum>.csv`
- Export ist vollständig offline (kein Server beteiligt)

## Capabilities

### New Capabilities

- `e2e-tests`: Playwright-E2E-Abdeckung des Changes (siehe `specs/e2e-tests/spec.md`)

- `session-export`: App-seitiger CSV-Export einzelner Sessions und aller lokal gespeicherten Sessions – rohwerttreu, self-describing und offline

### Modified Capabilities

Keine. (Die Export-Buttons ergänzen bestehende Views, ohne deren Anforderungen zu ändern.)

## Impact

- **`app/`:** neues CSV-Modul (`logic/`), Export-Service (liest Sessions/Shots aus den Repos), Buttons in `statsView` (Einzel-Export) und `configView` (Alle-Export), Download über Blob/Anchor (iOS-Safari-tauglich), Tests
- **Abhängigkeit:** `session-tolerance` (Session-Felder `toleranceMode`/`tolerance`/`toleranceUnit` und exakter Innerhalb-Check); Annahme: keine Alt-Sessions ohne diese Felder
- **Composition:** `server-csv-export` nutzt dasselbe Schema serverseitig; Zusammen mit der `server-sync`-Revision deckt der App-Export alle unsynced Sessions + synced Sessions der letzten Aufbewahrungsfrist ab (bei "minimal local"), bei "local first" die gesamte Historie
