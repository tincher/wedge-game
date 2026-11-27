# Spec Delta

## ADDED Requirements

### Requirement: E2E-Suite deckt die modellgestützte Ziel-Ansage ab

Die Playwright-E2E-Suite (`app/e2e/model-inference.spec.js`) SHALL den kompletten App-Pfad gegen das gebaute Bundle testen: `page.route('**/api/model/<club_id>', …)` liefert ein kontrolliertes Modell-JSON (bzw. 404), sodass kein trainierter Server nötig ist. Getestet werden Modell-Download/-Status im Setup, die modellgestützte Ziel-Ansage in der Session und der Random-Fallback.

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `model-inference.spec.js`

#### Scenario: Modell laden und Status anzeigen
- **WHEN** im Session-Setup für den gewählten Schläger auf "Modell laden" (`#load-model`) geklickt wird und `GET /api/model/<club_id>` ein valides Modell-JSON liefert
- **THEN** geht genau ein Request an den Endpunkt; die Statusanzeige zeigt "Modell aktiv" mit Erzeugungsdatum (`generated_at`) und Stichprobengröße (`sample_count`); das Modell liegt lokal in IndexedDB (Reload: Status bleibt "Modell aktiv", kein erneuter Download nötig)

#### Scenario: 404 und Netzwerkfehler zeigen Hinweise
- **WHEN** der Endpunkt 404 antwortet bzw. offline ist und "Modell laden" geklickt wird
- **THEN** erscheint ein entsprechender Hinweis (kein Modell vorhanden / nicht erreichbar); ein zuvor geladenes Modell bleibt unverändert erhalten

#### Scenario: Modellgestützte Ansage folgt den Gewichten
- **WHEN** ein Modell geladen ist, dessen Gewichte vollständig auf einer Distanz liegen (z. B. 80 m bei Range 60–110), und eine Session gestartet wird
- **THEN** lautet jede Ziel-Ansage (`.target-value`) 80 (in Anzeige-Einheit umgerechnet); das Badge "Modell aktiv" (`.model-badge`) ist im Ansage-View sichtbar

#### Scenario: Fallback ohne Modell bleibt uniform random in der Range
- **WHEN** kein Modell geladen ist (Endpunkt 404) und mehrere Sessions/Schläge gespielt werden
- **THEN** liegen die angesagten Ziele innerhalb der konfigurierten Range; das Badge "Modell aktiv" ist nicht sichtbar

#### Scenario: Aufzeichnung läuft mit Modell unverändert weiter
- **WHEN** eine modellgestützte Session mit Schlägen beendet wird
- **THEN** sind die Schläge lokal gespeichert (`pending`) und erscheinen in der Historie/Zusammenfassung – die App trainiert nicht selbst
