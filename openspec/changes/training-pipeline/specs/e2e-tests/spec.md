# Spec Delta

## ADDED Requirements

### Requirement: E2E-Test deckt den Trainings- → Modell-Download-Pfad ab

Da die Trainings-Pipeline serverseitig läuft (pytest deckt CLI/Gewichtung/Endpunkte ab), SHALL ein Playwright-E2E-Test (`app/e2e/training-pipeline.spec.js`) den kompletten Pfad im Browser gegen einen leichtgewichtigen, lokal im Test gestarteten HTTP-Stub verifizieren: Training artefakt wird als Modell-JSON ausgeliefert, die App lädt es über `GET /api/model/<club_id>` und spielt eine Session mit modellgestützten Ansagen. Der Stub ersetzt den echten Server (`page.route` auf `**/api/model/**`), das Training selbst bleibt pytest-seitig.

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `training-pipeline.spec.js`

#### Scenario: Vom Training zum Modell in der App
- **WHEN** ein Modell-JSON (wie vom `uv run train`-Export erzeugt: `club_id`, `unit: "m"`, `weights`, `generated_at`, `sample_count`) über `page.route('**/api/model/<club_id>')` ausgeliefert wird, die App das Modell im Setup lädt und eine Session startet
- **THEN** erscheinen die Ziel-Ansagen gemäß den Modell-Gewichten (bei eindeutigem Maximalgewicht deterministisch dieser Wert), das Modell ist lokal gecacht

#### Scenario: Modell-Übersicht im Setup
- **WHEN** `GET /api/models` eine Liste mit Einträgen antwortet
- **THEN** zeigt die Modell-Statusanzeige die bekannten Schläger mit Erzeugungsdatum an

#### Scenario: 404 ohne trainiertes Modell
- **WHEN** `GET /api/model/<club_id>` 404 liefert
- **THEN** bleibt die Ziel-Auswahl uniform random in der konfigurierten Range; die App zeichnet weiterhin normal auf
