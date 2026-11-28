# Spec Delta

## ADDED Requirements

### Requirement: E2E-Suite deckt den App-CSV-Export ab

Die Playwright-E2E-Suite (`app/e2e/csv-export.spec.js`) SHALL sicherstellen, dass der Einzel-Export in der Session-Zusammenfassung und der Alle-Export in den Einstellungen in einem echten Browser gegen das gebaute Bundle einen Download mit korrektem Dateinamen und CSV-Inhalt auslösen – vollständig offline (Service Worker aktiv, `context.setOffline(true)`). Downloads werden über `page.waitForEvent('download')` abgefangen und der Inhalt per `download.createReadStream()` bzw. als Text geprüft.

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `csv-export.spec.js`

#### Scenario: Einzel-Export in der Session-Zusammenfassung
- **WHEN** eine Session mit 2 Schlägen gespielt und beendet wird und in der Zusammenfassung auf "CSV exportieren" (`#export-session-csv`) geklickt wird
- **THEN** feuert ein Download-Event mit Dateinamen-Muster `wedge-session-<datum>.csv`; der Inhalt beginnt mit der Header-Zeile des einheitlichen Schemas und enthält genau 2 Datenzeilen (eine pro Schlag) mit Session-Metadaten, Toleranz-Spalten und `within_threshold`

#### Scenario: Alle-Export in den Einstellungen
- **WHEN** in den Einstellungen auf "Alle exportieren" (`#export-all-csv`) geklickt wird
- **THEN** feuert ein Download-Event mit Dateinamen-Muster `wedge-all-sessions-<datum>.csv`; der Inhalt enthält eine Zeile pro aufgezeichnetem Schlag aller lokalen Sessions

#### Scenario: Export funktioniert offline
- **WHEN** der Service Worker aktiv ist, `context.setOffline(true)` gesetzt wird und ein CSV-Export ausgelöst wird
- **THEN** wird der Download trotzdem vollständig ausgeliefert (kein Server involviert)

#### Scenario: Leerfall ohne Sessions
- **WHEN** keine Sessions lokal gespeichert sind und "Alle exportieren" geklickt wird
- **THEN** erscheint ein Hinweis (statt Download), dass keine Daten vorhanden sind
