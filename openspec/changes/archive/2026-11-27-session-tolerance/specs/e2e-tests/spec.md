# Spec Delta

## ADDED Requirements

### Requirement: E2E-Suite deckt die session-eigene Fehlschlag-Schwelle ab

Die Playwright-E2E-Suite (`app/e2e/session-tolerance.spec.js`) SHALL sicherstellen, dass der Modus/die Schwelle aus den Einstellungen korrekt in das Session-Setup vorbefüllt werden, dort pro Session überschrieben werden können (ohne die Einstellungen zu ändern) und dass die Session-Zusammenfassung die Treffergüte nach der session-eigenen, exakten Schwelle berechnet. Alle Tests laufen gegen das gebaute Bundle mit den Voice-Mocks aus `app/e2e/helpers/voiceMocks.js`.

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `session-tolerance.spec.js`

#### Scenario: Einstellungen-Modus wird ins Setup vorbefüllt
- **WHEN** in den Einstellungen der Schwellen-Modus auf "prozentual" mit Wert 10 gesetzt und gespeichert wird und danach eine Session gestartet wird
- **THEN** zeigt das Session-Setup (`.setup-view`) den Modus "prozentual" und den Wert 10 vorbefüllt

#### Scenario: Setup-Override ändert nur die Session, nicht die Einstellungen
- **WHEN** im Session-Setup der Schwellenwert auf 5 geändert und die Session gestartet wird
- **THEN** verwendet die Session die Schwelle 5; nach dem Session-Ende zeigen die Einstellungen weiterhin den Wert 10

#### Scenario: Prozentuale Schwelle entscheidet die Treffergüte exakt
- **WHEN** ein Schläger mit Range 70–90 konfiguriert ist, die Session mit prozentualer Schwelle 10 % läuft, Schläge per Numpad eingegeben werden (z. B. Ziel 80, Ist 74 → innerhalb bei 10 %, Ist 70 → außerhalb) und die Session beendet wird
- **THEN** zeigt die Session-Zusammenfassung die Trefferquote exakt nach der prozentualen Regel (74 bei Ziel 80 zählt als Treffer, 70 nicht), ohne Rundung

#### Scenario: Absolute Schwelle folgt der Session-Einheit
- **WHEN** die Anzeige-Einheit Yards ist, die absolute Schwelle 5 m beträgt und eine Session gestartet wird
- **THEN** speichert die Session die Schwelle exakt umgerechnet in Yards (5 m = 5/0,9144 yd, gerundet erst bei der Anzeige); die Zusammenfassung wertet mit diesem Wert aus

#### Scenario: Session-Schwelle überlebt Reload
- **WHEN** eine Session mit überschriebener Schwelle beendet und die App neu geladen wird
- **THEN** zeigt die erneut geöffnete Session-Zusammenfassung dieselbe Schwelle und dieselbe Trefferquote wie vor dem Reload
