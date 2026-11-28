# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E-Suite deckt Wahrheit und sichere Prüfung der Zusammenfassung ab

Die Playwright-Spec `app/e2e/summary-payoff.spec.js` SHALL am gebauten Bundle prüfen, dass die Session-Zusammenfassung in jeder Anzeige-Einheit die richtigen Zahlen zeigt, jedem Schlag ein Urteil gibt, Löschen nur über den Bearbeitungszustand mit Rückgängig erlaubt, den Editor im Design-System hält und bei 320 px sowie 200 % Text ohne horizontalen Überlauf lesbar bleibt. Die Spec nutzt `installVoiceMocks`, `startSession` aus `app/e2e/helpers/voiceMocks.js`; `openSettings`, `addClub`, `readStore` aus `app/e2e/helpers/settings.js`; `seedSecurityData` aus `app/e2e/helpers/securityData.js` für in Metern gespeicherte Sessions und Schläge (App einmal laden, dann seeden, dann `#/statistik/<id>` öffnen). Sie setzt den Viewport pro Test auf 390 × 844 und misst per `boundingBox()`/`getComputedStyle()`; die Schriftgrößen-Szenarien setzen `document.documentElement.style.fontSize` wie `app/e2e/setup-card.spec.js`.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `summary-payoff.spec.js`

#### Scenario: Metern-Session in Yards und zurück

- **WHEN** eine Session mit `unit: 'm'`, Ziel 60 m, Ist 70 m und absoluter Schwelle 5 m geseedet und bei Anzeige-Einheit Yards geöffnet wird
- **THEN** zeigen die Zeilen „66 yd“ und „77 yd“ (nicht „60 yd“/„70 yd“), die Toleranzzeile „Toleranz: ±5 m · 5,5 yd“ und die Meta-Zeile „Entfernungen in Yards“; nach Umschalten auf Meter zeigen dieselben Zeilen „60 m“/„70 m“, die Toleranzzeile „Toleranz: ±5 m“ und die Meta-Zeile „Entfernungen in Metern“

#### Scenario: Urteil entscheidet exakt an der gerundeten Schwelle

- **WHEN** eine Session mit absoluter Schwelle 5 m und zwei in Yards gespeicherten Schlägen mit Ziel 59,7 yd sowie exakten Abweichungen von 5,4 yd und 5,6 yd bei Anzeige-Einheit Yards geöffnet wird
- **THEN** trägt die erste Ergebnis-Zelle die Treffer-Marke `✓` und die zweite die Fehl-Marke `×`, obwohl beide Ist-Werte als „65 yd“ erscheinen

#### Scenario: Ruhezeile ohne Löschen, Undo stellt wieder her

- **WHEN** eine Session mit 12 Schlägen geöffnet wird, der Test die Ruhezeilen auf Aktionen prüft, dann „Bearbeiten“ von Schlag 4 öffnet, „Löschen“ antippt und anschließend „Rückgängig“ tippt
- **THEN** hat jede Ruhezeile genau eine sichtbare Aktion („Bearbeiten“, ≥44 × 44 px) und keine Löschaktion, erscheint nach dem Löschen die Snackbar „„Schlag 4“ gelöscht.“ mit „Rückgängig“ und 11 Zeilen, und sind nach „Rückgängig“ wieder 12 Zeilen mit derselben Schlag-ID und denselben Kennzahlen vorhanden

#### Scenario: Editor hält Metrik, Einheit und Validierung

- **WHEN** der Test „Bearbeiten“ antippt, die Feldmetriken misst, das Feld leert und „Speichern“ tippt
- **THEN** ist das Feld mindestens 44 px hoch, hat eine nicht-weiße Fläche und mindestens 1 rem Schrift, zeigt das Suffix „yd“, die Datenzeile behält ihre Höhe, und der leere Speicherversuch zeigt „Bitte eine Distanz größer als 0 eingeben.“ mit `aria-invalid="true"` ohne Schreibvorgang in IndexedDB

#### Scenario: Gültiger Editor-Wert wird in die gespeicherte Einheit gerechnet

- **WHEN** eine in Metern gespeicherte Session in Yards angezeigt wird und der Test im Editor 77 eingibt und speichert
- **THEN** enthält der Schlag in IndexedDB `actualDistance` ≈ 70,41 m (Toleranz ±0,05) und die Kennzahlen sind aktualisiert

#### Scenario: Kein Überlauf und keine Schrumpfung bei 320 px und 200 % Text

- **WHEN** der Test die Zusammenfassung bei 320 × 568 mit 16 px Wurzel-Schrift sowie bei 390 × 844 mit 32 px Wurzel-Schrift misst
- **THEN** ist jeweils `document.documentElement.scrollWidth === clientWidth`, steht jede Zahl mit ihrer Einheit in einer Zeile, und die berechnete Schriftgröße der Tabellenzellen beträgt bei 32 px Wurzel mindestens 24 px
