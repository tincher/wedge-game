## ADDED Requirements

### Requirement: E2E-Suite deckt die Pre-Shot-Karte ab

Die Playwright-Suite SHALL die Setup-Pre-Shot-Karte als eigene Browser-Regression in `app/e2e/setup-card.spec.js` prüfen. Sie SHALL die gemeinsamen Helfer `app/e2e/helpers/settings.js` (Schläger anlegen, Einstellungen) und – für den Start mit Spracheingabe – `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `enableVoice`, `startSession`) verwenden, damit kein echtes Mikrofon, keine TTS und kein ASR-Modell nötig sind. Die Spec SHALL nachweisen: Ein-Tipp-Start mit den Werten der letzten Session, Vorbelegung ohne Historie, Range-Disclosure mit „angepasst · zurücksetzen“, Toleranz-Disclosure mit exaktem Anzeigewert, Inline-Validierung ohne `window.alert`, Erster-Start-Pfad ohne Schläger, Trefferflächen ≥44 px, daumen-verankerte Start-Aktion sowie Reflow bei 320 px und 200 % Textgröße. Bestehende Specs, die Setup-Selektoren oder Kopfaktionen verwenden, SHALL auf die neuen Fußaktionen und Disclosure-Selektoren angepasst werden, ohne ihre bisherigen Zusicherungen zu verlieren.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `app/e2e/setup-card.spec.js`

#### Scenario: Ein-Tipp-Start wiederholt die letzte Session

- **WHEN** `app/e2e/setup-card.spec.js` eine Session über die Karte beendet und das Setup erneut öffnet
- **THEN** zeigt die Karte Schläger, Range, Modus und Toleranz der letzten Session und „Wie letzte Session“, und ein Tipp auf die primäre Aktion startet die Session mit genau diesen Werten

#### Scenario: Validierungsfehler erscheint inline und blockiert den Start

- **WHEN** der Test Min 200 und Max 150 eingibt und die primäre Aktion tippt
- **THEN** erscheint ein Fehlertext in der Karte, es öffnet sich kein nativer Dialog, und die URL bleibt `/`

#### Scenario: Erster Start führt zum Schläger-Screen

- **WHEN** der Test das Setup ohne konfigurierten Schläger öffnet und die primäre Aktion tippt
- **THEN** öffnet sich `#/einstellungen/schlaeger`

#### Scenario: Trefferflächen und Fuß-Verankerung

- **WHEN** der Test das Setup bei 390×844 und 320×700 öffnet
- **THEN** sind `#open-sessions`, `#open-config`, die Segmentoptionen und „Toleranz ändern“ mindestens 44 px hoch, und die primäre Aktion liegt am unteren Ende der Spalte

#### Scenario: Kein Überlauf bei 320 px und 200 % Text

- **WHEN** der Test das Setup bei 320 px Breite mit 32 px Wurzel-Schriftgröße öffnet
- **THEN** ist `document.documentElement.scrollWidth` nicht größer als `clientWidth`, und der Titel „Neue Session“ ist vollständig sichtbar
