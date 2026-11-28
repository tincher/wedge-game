## ADDED Requirements

### Requirement: E2E-Suite beweist, dass gespeicherter Markup-Payload nicht ausgeführt wird

Die Playwright-Suite SHALL eine eigene Sicherheits-Regression in `app/e2e/security.spec.js` führen. Sie SHALL einen Schläger mit Markup-Payload direkt in IndexedDB anlegen (über die vorhandenen Helfer in `app/e2e/helpers/`), die App neu laden und alle Ansichten öffnen, die den Schlägernamen rendern: Setup (`/`), laufende Session (`#/session/<id>`), Sessions-Liste (`#/sessions`) und Session-Statistik (`#/statistik/<id>`). Der Spec MUST ohne echtes Mikrofon und ohne TTS laufen und `app/e2e/helpers/voiceMocks.js` verwenden, wenn eine Session mit Spracheingabe nötig ist. Er SHALL auf `window.__xss`-Marker prüfen, die ein injizierter `onerror`- oder `onfocus`-Handler setzen würde.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `app/e2e/security.spec.js`

#### Scenario: Payload-Schläger wird auf keiner Ansicht ausgeführt

- **WHEN** `app/e2e/security.spec.js` einen Schläger mit `<img src=x onerror="window.__xss=1">` anlegt und Setup, Session, Sessions-Liste und Statistik öffnet
- **THEN** bleibt `window.__xss` auf jeder Ansicht undefiniert, und keine Ansicht meldet einen Seitenfehler

#### Scenario: Literal bleibt sichtbar

- **WHEN** die Sessions-Liste den Payload-Schläger rendert
- **THEN** enthält die Zeile den vollständigen Namen als Text und kein zusätzliches `img`- oder `svg`-Element

#### Scenario: Attribute halten den Namen

- **WHEN** ein Schlägername Anführungszeichen und `onfocus=` enthält
- **THEN** bleibt `window.__xss` undefiniert und der zugängliche Name des Zeilen-Buttons enthält den vollständigen Namen

#### Scenario: CSP blockiert Inline-Handler

- **WHEN** der Test ein `<img onerror>`-Element in die Seite einschleust
- **THEN** erscheint eine CSP-Verletzung in der Konsole und kein Handler läuft
