# Spec Delta

## ADDED Requirements

### Requirement: E2E-Suite deckt den Server-Export-Button in der App ab

Die Playwright-E2E-Suite (`app/e2e/server-csv-export.spec.js`) SHALL den App-seitigen Teil des Server-Exports testen: `page.route('**/api/export', …)` liefert eine kontrollierte CSV-Antwort bzw. 401, sodass kein echter Server nötig ist. Der serverseitige Endpunkt selbst ist über pytest (TestClient) abgedeckt (`server-csv-export` Tasks 2.x).

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `server-csv-export.spec.js`

#### Scenario: Button nur bei konfiguriertem Sync sichtbar
- **WHEN** die App geöffnet wird
- **THEN** ist "Vom Server exportieren" (`#export-server-csv`) in den Einstellungen nicht sichtbar, solange kein Sync (URL + Secret) konfiguriert ist; nach dem Konfigurieren ist der Button sichtbar

#### Scenario: Alle-Export lädt CSV mit Bearer-Header
- **WHEN** Sync konfiguriert ist, `GET /api/export` eine CSV antwortet und auf "Vom Server exportieren" geklickt wird
- **THEN** geht genau ein Request mit `Authorization: Bearer <secret>` an `/api/export`; es feuert ein Download-Event mit CSV-Inhalt (Header + Datenzeilen); der Request-Header ist im Route-Handler prüfbar

#### Scenario: 401 zeigt Fehlermeldung
- **WHEN** `/api/export` mit 401 antwortet und der Export-Button geklickt wird
- **THEN** erscheint eine verständliche Fehlermeldung (z. B. "nicht autorisiert"); es wird kein Download ausgelöst

#### Scenario: Offline zeigt Fehlermeldung
- **WHEN** `context.setOffline(true)` aktiv ist und der Export-Button geklickt wird
- **THEN** erscheint eine Fehlermeldung (Server nicht erreichbar); kein Download, keine Datenänderung
