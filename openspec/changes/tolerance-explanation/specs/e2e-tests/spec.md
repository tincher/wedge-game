# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E-Suite deckt die erklärte Trefferquote ab

Die Playwright-Spec `app/e2e/tolerance-explanation.spec.js` SHALL am gebauten Bundle prüfen, dass die Session-Zusammenfassung die zweite Karte `Trefferquote` nennt, die session-eigene Schwelle in der Anzeige-Einheit zeigt, den Erklärsatz nur beim ersten Anzeigen sichtbar rendert und ihn danach als zugängliche Beschreibung behält. Sie nutzt `installVoiceMocks` und `startSession` aus `app/e2e/helpers/voiceMocks.js` und `seedSecurityData` aus `app/e2e/helpers/securityData.js` (App einmal laden, dann seeden, dann `#/statistik/<id>` öffnen). Sie setzt den Viewport pro Test auf 390 × 844 und misst per `boundingBox()`, `getComputedStyle()` und `document.documentElement.scrollWidth`; für 200 % Text setzt sie `document.documentElement.style.fontSize` wie `app/e2e/setup-card.spec.js`.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `tolerance-explanation.spec.js` sowie der bestehenden `summary-payoff.spec.js`, `navigation-hub.spec.js`, `session-tolerance.spec.js` und `csv-export.spec.js`

#### Scenario: Trefferquote nennt die umgerechnete Schwelle

- **WHEN** eine Session mit absoluter Schwelle 5 m bei Anzeige-Einheit Yards geöffnet wird
- **THEN** lautet das Label der zweiten Karte `Trefferquote` und die Schwellenzeile `innerhalb 5,5 yd`

#### Scenario: Erklärung nur beim ersten Mal, danach für Screenreader

- **WHEN** die Zusammenfassung im frischen Browser-Kontext geöffnet und anschließend neu geladen wird
- **THEN** ist der Satz „Sie zählt die Schläge, die innerhalb der Schwelle am Ziel liegen.“ beim ersten Anzeigen sichtbar, nach dem Reload visuell nicht mehr sichtbar, aber weiterhin Inhalt des `aria-describedby`-Ziels der Karte

#### Scenario: Altdaten ohne Schwelle zeigen keine erfundene Quote

- **WHEN** eine Session ohne gespeicherte Schwelle geöffnet wird
- **THEN** zeigt die Karte `Trefferquote`, den Wert `–` und `ohne Schwelle`, aber weder einen Erklärsatz noch `0 %`

#### Scenario: Kein Überlauf bei 320 px und 200 % Text

- **WHEN** die Zusammenfassung bei 320 × 568 mit 16 px Wurzel-Schrift sowie bei 390 × 844 mit 32 px Wurzel-Schrift geöffnet wird
- **THEN** ist jeweils `document.documentElement.scrollWidth === clientWidth`, und die Karte bleibt vollständig sichtbar
