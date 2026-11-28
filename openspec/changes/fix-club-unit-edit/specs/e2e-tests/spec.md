# E2E Tests Specification

## ADDED Requirements

### Requirement: Club-Einheiten sind im Browser regressionsgetestet

Die Playwright-Spec `app/e2e/club-units.spec.js` SHALL die Anzeige und Speicherung der Schläger-Einheit am gebauten App-Bundle prüfen. Sie nutzt `openSettings` und `addClub` aus `app/e2e/helpers/voiceMocks.js`; Schläger werden für die Tests über die UI angelegt.

#### Scenario: Unverändertes Bearbeiten erhält eine Yards-Range

- **WHEN** der Test PW 100–135 yd über die UI anlegt, Meter als Anzeige-Einheit setzt und den Schläger unverändert speichert
- **THEN** bleibt die Zeile bei 91–123 m, beim Zurückschalten erscheint 100–135 yd, und IndexedDB enthält unit `yd` sowie minDistance 100 und maxDistance 135

#### Scenario: Neuer Schläger übernimmt die Meter-Einheit

- **WHEN** der Test Meter als Anzeige-Einheit setzt und einen Schläger mit 60–110 anlegt
- **THEN** enthält IndexedDB den Schläger mit unit `m`, minDistance 60 und maxDistance 110

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), einschließlich `club-units.spec.js` sowie der bestehenden `clubs.spec.js`, `settings.spec.js`, `settings-model-download.spec.js`, `sync.spec.js` und `offline.spec.js`
