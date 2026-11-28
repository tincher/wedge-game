# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E-Suite deckt Live-Fortsetzen und KPI-Scope ab

Die Playwright-Spec `app/e2e/history-resume.spec.js` SHALL den P0-Vertrag am gebauten Bundle prüfen: Eine offene Session ist im Hub als `Läuft` markiert, ihr Klick und das Banner öffnen `#/session/<id>` statt der Statistik, und die Kennzahlen zählen weiterhin nur abgeschlossene Sessions, weisen die offene aber über `N abgeschlossen · M offen` aus. Die Spec setzt den Viewport auf 390×844, nutzt `installVoiceMocks` und `startSession` aus `app/e2e/helpers/voiceMocks.js`, `openSettings`, `addClub` und `readStore` aus `app/e2e/helpers/settings.js` sowie `readSession` aus `app/e2e/helpers/sessionData.js`. Die Live-Session wird über die echte UI gestartet und mit einem Schlag versehen; abgeschlossene Sessions werden über die UI beendet oder über den Fixture-Helfer in `sessionData.js` deterministisch angelegt. Die Assertions MUST beweisen, dass die Session in IndexedDB weiterhin `endedAt == null` hat und keine Statistik-Ansicht erscheint.

#### Scenario: Offene Zeile setzt die Session fort

- **WHEN** der Test eine Session startet, einen Schlag speichert, zur Übersicht zurückkehrt und auf die Live-Zeile tippt
- **THEN** lautet das Fragment `#/session/<id>`, das Numpad ist sichtbar, `.stats-view` hat den Zähler 0, und `readSession` liefert `endedAt: null`

#### Scenario: Banner setzt die neueste offene Session fort

- **WHEN** nur eine offene Session existiert und der Test die Übersicht öffnet
- **THEN** ist `#history-live-banner` sichtbar, sein Text passt auf `Session läuft seit \d{2}:\d{2} · Fortsetzen`, und ein Klick öffnet dieselbe `#/session/<id>`-URL wie die Live-Zeile

#### Scenario: KPI zählt abgeschlossene Sessions und weist die offene aus

- **WHEN** zwei Sessions beendet sind und eine dritte offen ist und der Test die Übersicht öffnet
- **THEN** zeigen die Karten `Abgeschlossen` 2, `Schläge` 2 und `Trefferquote` 100 %, über den Karten steht `2 abgeschlossen · 1 offen`, und die offene Zeile zeigt `Läuft · 1 Schlag`

#### Scenario: Abgeschlossene Zeile öffnet weiterhin die Zusammenfassung

- **WHEN** der Test auf eine Zeile mit `endedAt` tippt
- **THEN** ist `.stats-view` sichtbar und das Fragment lautet `#/statistik/<id>`

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `history-resume.spec.js`

### Requirement: E2E-Suite deckt KPI-Basis, Schwelle, Zeilenergebnis, Gruppierung und Leerzustand ab

Die Playwright-Spec `app/e2e/history-resume.spec.js` SHALL die P1-Informationsarchitektur prüfen: die Trefferquote nennt `X von Y Schlägen` und eine einheitliche Schwelle (`± <Wert> <Einheit>`) oder `Schwellen je Session`; jede abgeschlossene Zeile trägt `X von Y in Schwelle`; die Liste gruppiert standardmäßig nach Tag und lässt sich über `Neueste` / `Schläger` umgruppieren; der Leerzustand lehrt den nächsten Schritt und führt ohne Schläger zur Schläger-Seite. Für deterministische Schwellen und Schlagzahlen nutzt die Spec den Fixture-Helfer in `app/e2e/helpers/sessionData.js`; die Live-/UI-Helfer bleiben `installVoiceMocks`, `startSession`, `openSettings`, `addClub` und `readStore`.

#### Scenario: Trefferquote nennt Basis und einheitliche Schwelle

- **WHEN** eine abgeschlossene Session mit zwei bewertbaren Schlägen, einem Treffer und der Schwelle 5 yd im Hub angezeigt wird
- **THEN** zeigt die Karte `Trefferquote` `50 %`, die Basis `1 von 2 Schlägen` und die Schwelle `± 5 yd`

#### Scenario: Gemischte Schwellen werden als solche benannt

- **WHEN** zwei abgeschlossene Sessions mit unterschiedlichen Schwellen im Hub angezeigt werden
- **THEN** zeigt die Karte `Trefferquote` `Schwellen je Session` statt eines einzelnen Schwellenwerts

#### Scenario: Jede abgeschlossene Zeile trägt ihr Ergebnis

- **WHEN** eine abgeschlossene Session mit zwei bewertbaren Schlägen und einem Treffer in der Liste steht
- **THEN** enthält ihre Zeile `1 von 2 in Schwelle`

#### Scenario: Neueste gruppiert nach Tag, Schläger gruppiert nach Schläger

- **WHEN** Sessions aus heute, gestern, dieser Woche und älter mit den Schlägern `9i` und `PW` existieren und der Test die Übersicht öffnet
- **THEN** ist `Neueste` aktiv und die Gruppen `Heute`, `Gestern`, `Diese Woche`, `Älter` erscheinen in dieser Reihenfolge; nach einem Klick auf `Schläger` erscheinen Gruppenüberschriften mit `9i` und `PW`, und die Gruppe mit der neuesten Session steht oben

#### Scenario: Leerzustand mit Schlägern erklärt den ersten Start

- **WHEN** keine Session, aber ein Schläger existiert und der Test die Übersicht öffnet
- **THEN** stehen `Noch keine Sessions`, der Satz `Eine Session trainiert die Ziel-Distanzen eines Schlägers. Danach siehst du hier Trefferquote und Verlauf.`, der Satz `Starte deine erste Session – die App sagt die Distanz an.` und die primäre Aktion `Neue Session` auf dem Screen

#### Scenario: Leerzustand ohne Schläger führt zur Schläger-Seite

- **WHEN** weder Session noch Schläger existieren und der Test die Übersicht öffnet
- **THEN** steht `Lege zuerst einen Schläger an. Ohne Schläger kann keine Session starten.`, `Neue Session` fehlt, und ein Klick auf `Ersten Schläger anlegen` öffnet `#/einstellungen/schlaeger`

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `history-resume.spec.js` und der aktualisierten `navigation-hub.spec.js`

### Requirement: E2E-Suite deckt 200 % Textgröße im Hub ab

Die Playwright-Spec `app/e2e/history-resume.spec.js` SHALL den Hub bei 390×844 und Wurzel-Schriftgröße 32 px prüfen. Sie misst den Kopf mit `boundingBox()`/`getBoundingClientRect()` (Titeltext und Chevron dürfen sich nicht überlappen, der Titel bleibt vollständig sichtbar), prüft die einspaltig gestapelten Kennzahlen und rendert mindestens neun Sessions, um `document.scrollWidth === document.clientWidth` zu belegen. Die neun Sessions werden über den Fixture-Helfer in `app/e2e/helpers/sessionData.js` angelegt; die UI-Helfer aus `voiceMocks.js` und `settings.js` bleiben unverändert.

#### Scenario: Titel überlappt den Chevron bei 200 % nicht

- **WHEN** der Test die Sessions-Übersicht bei 390 px und Wurzel 32 px öffnet
- **THEN** endet der Zurück-Chevron vor dem sichtbaren Titeltext, der Titel ist vollständig sichtbar und einzeilig, und die Seite hat keinen horizontalen Überlauf

#### Scenario: Kennzahlen stapeln bei 200 %

- **WHEN** der Test die Kennzahlenzeile bei 390 px und Wurzel 32 px rendert
- **THEN** stehen die drei Karten untereinander, jede Karte liegt innerhalb des 16-px-Rinnenabstands, und keine Beschriftung ist abgeschnitten

#### Scenario: Neun Zeilen bleiben ohne horizontalen Überlauf

- **WHEN** der Test neun Sessions bei 390 px und Wurzel 32 px rendert
- **THEN** ist `document.scrollWidth` gleich `document.clientWidth`, und die Zeilen überlappen weder Titel noch Kennzahlen

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `history-resume.spec.js`
