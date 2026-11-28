# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E-Suite deckt Browser-Verlauf, Deep-Links und In-App-Zurück ab

Die Playwright-Spec `app/e2e/navigation.spec.js` SHALL das Routing am gebauten Bundle prüfen: URL je Screen, Browser Back/Forward, Einstellungs-Unterseiten im Verlauf, Deep-Link-Reload (auch offline nach aktivem Service Worker), In-App-Zurück ohne Doppeleinträge, Entwurfssicherheit sowie die Wiederherstellung von Session und Statistik aus der URL. Die Spec nutzt die Helfer aus `app/e2e/helpers/settings.js` (`openSettings`, `openUnit`, `openSync`, `addClub`, `readSettings`) und für Session-Tests `installVoiceMocks`/`startSession` aus `app/e2e/helpers/voiceMocks.js`; sie setzt den Viewport auf 390×844 wie die übrigen Settings-Specs.

#### Scenario: Einstellungen öffnen, URL ändern, Back

- **WHEN** der Test vom Setup die Einstellungen öffnet und `page.goBack()` ausführt
- **THEN** lautet das Fragment vor dem Back `#/einstellungen`, danach ist das Setup sichtbar und das Fragment leer

#### Scenario: Sessions öffnen, URL ändern, Back

- **WHEN** der Test vom Setup die Sessions-Liste öffnet und `page.goBack()` ausführt
- **THEN** lautet das Fragment vor dem Back `#/sessions`, danach ist wieder das Setup sichtbar

#### Scenario: Forward stellt den Screen wieder her

- **WHEN** der Test nach dem Back `page.goForward()` ausführt
- **THEN** ist wieder der zuvor verlassene Screen samt Fragment sichtbar

#### Scenario: Browser Back während einer Session

- **WHEN** der Test eine Session startet, `page.goBack()` und danach `page.goForward()` ausführt
- **THEN** ist nach dem Back das Setup sichtbar, nach dem Forward wieder die Session mit Numpad unter derselben `#/session/<id>`-URL

#### Scenario: Einstellungs-Unterseite liegt im Verlauf

- **WHEN** der Test vom Index „Einheit und Schwelle“ öffnet und zweimal `page.goBack()` ausführt
- **THEN** ist nach dem ersten Back der Index (`#/einstellungen`) und nach dem zweiten das Setup (`/`) sichtbar

#### Scenario: Deep-Link-Reload stellt die Unterseite wieder her

- **WHEN** der Test `/#/einstellungen/sync` öffnet und die Seite neu lädt
- **THEN** ist die Sync-Unterseite sichtbar und das Fragment unverändert

#### Scenario: Deep-Link funktioniert offline

- **WHEN** der Service Worker aktiv ist, der Test offline geht und `/#/sessions` lädt bzw. neu lädt
- **THEN** ist die Sessions-Liste sichtbar (App-Shell aus dem Precache)

#### Scenario: In-App-Zurück arbeitet mit dem Verlauf

- **WHEN** der Test eine Unterseite öffnet und `#config-back` tippt
- **THEN** ist der Index sichtbar, das Fragment ist `#/einstellungen`, und ein anschließendes Browser-Back führt zum Setup (kein doppelter Eintrag)

#### Scenario: Entwurf überlebt Index und Unterseite

- **WHEN** der Test auf „Einheit und Schwelle“ eine Schwelle tippt, zum Index und wieder zurück navigiert
- **THEN** steht der getippte Wert weiterhin im Feld

#### Scenario: Browser Back aus den Einstellungen verwirft den Entwurf

- **WHEN** der Test auf der Sync-Unterseite eine URL tippt und dann zweimal `page.goBack()` ausführt
- **THEN** bleibt der Entwurf beim ersten Back (Index) erhalten und ist nach dem zweiten Back (Setup) aus dem sessionStorage-Spiegel entfernt

#### Scenario: Kein History-Eintrag aus In-Place-Renders

- **WHEN** der Test auf der Sync-Unterseite speichert und die History-Länge vorher/nachher vergleicht
- **THEN** ist sie unverändert und das Fragment gleich

#### Scenario: Session-Reload setzt die Session fort

- **WHEN** der Test eine Session startet, die Session-URL neu lädt
- **THEN** ist das Numpad sichtbar, die URL zeigt weiterhin `#/session/<id>` und die Session ist offen

#### Scenario: Statistik-Reload lädt aus IndexedDB

- **WHEN** der Test eine Session beendet und die Statistik-URL neu lädt
- **THEN** zeigt die Statistik dieselbe Session und dieselben Schläge

#### Scenario: Bestandsfluss ohne Regression

- **WHEN** der Test über die Einstellungen einen Schläger anlegt und die Seite verlässt
- **THEN** funktioniert der Flow wie zuvor und die URL folgt den Screens

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `navigation.spec.js` und der bestehenden Specs, ohne dass eine bestehende Spec abgeschwächt wurde
