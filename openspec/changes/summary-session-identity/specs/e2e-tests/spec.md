# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E-Suite deckt die Session-Identität der Zusammenfassung ab

Die Playwright-Spec `app/e2e/summary-identity.spec.js` SHALL am gebauten Bundle prüfen, dass die Session-Zusammenfassung die angesehene Session mit Schläger, deutschem Datum und gerundeter Dauer benennt, dass diese Angaben zur angetippten Verlaufszeile passen, dass Altdaten und Sonderfälle ehrlich bleiben und dass die Zeile bei 320 px sowie 200 % Text ohne horizontalen Überlauf lesbar bleibt. Die Spec nutzt `installVoiceMocks` und `startSession` aus `app/e2e/helpers/voiceMocks.js`, `openSettings`, `addClub` und `readStore` aus `app/e2e/helpers/settings.js` sowie `seedSecurityData` aus `app/e2e/helpers/securityData.js` (App einmal laden, dann seeden, dann `#/statistik/<id>` bzw. `#/sessions` öffnen). Sie setzt den Viewport pro Test auf 390 × 844, misst per `boundingBox()`/`getComputedStyle()` und setzt die Wurzel-Schriftgröße für das 200 %-Szenario wie `app/e2e/setup-card.spec.js`.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `summary-identity.spec.js`

#### Scenario: Metazeile passt zur angetippten Verlaufszeile

- **WHEN** der Test eine abgeschlossene Session mit Schläger, Start- und Endzeit im Verlauf-Hub öffnet und die Metazeile der Zusammenfassung mit der zuvor angetippten Zeile vergleicht
- **THEN** nennt die Metazeile denselben Schläger, dasselbe lokale Datum und die aus den gespeicherten Zeitstempeln gerundete Dauer, und die Verlaufszeile nennt dieselbe Session

#### Scenario: Offene Session und Altdaten erfinden nichts

- **WHEN** eine Session ohne `endedAt` über `#/statistik/<id>` geöffnet wird und eine zweite Session ohne `clubName` und ohne gültiges `startedAt` geöffnet wird
- **THEN** fehlt bei der offenen Session das Dauer-Segment (kein `0 min`), und die Altdaten-Session zeigt `Unbekannter Schläger` ohne Datum und ohne Dauer

#### Scenario: Kein Überlauf bei 320 px und 200 % Text

- **WHEN** der Test die Zusammenfassung mit einem langen Schlägernamen bei 320 × 568 mit 16 px Wurzel-Schrift sowie bei 390 × 844 mit 32 px Wurzel-Schrift misst
- **THEN** ist jeweils `document.documentElement.scrollWidth === clientWidth`, die Metazeile bricht innerhalb der Seite um, und der Kopf bleibt einzeilig (bei 320 px etwa 57 px hoch, bei 200 % Text mit der größeren Schrift, aber ohne zweite Zeile)

#### Scenario: Überschrift wird durch die Metazeile beschrieben

- **WHEN** der Test die zugängliche Beschreibung der Überschrift und die Rolle der Metazeile prüft
- **THEN** trägt die Überschrift `aria-describedby="summary-identity"`, die Metazeile ist eine Gruppe mit voll ausgeschriebener Beschreibung (`Samstag`, `November`, `12 Minuten`), und es existiert keine zusätzliche Live-Region für dieselben Angaben
