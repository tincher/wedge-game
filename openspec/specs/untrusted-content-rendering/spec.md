# untrusted-content-rendering Specification

## Purpose
Sichert jede Stelle ab, an der Daten aus der lokalen Datenbank oder vom Sync-Server in die Oberfläche gelangen, damit gespeicherter Text niemals als Markup oder ausführbarer Code interpretiert wird.

## Requirements

### Requirement: Datenwerte werden als Text gerendert

Die App SHALL jeden Wert, der aus IndexedDB oder vom Sync-Server stammt, als Text rendern und MUST ihn nicht als Markup interpretieren. Das gilt für Schlägernamen, Session-`clubName`, Server-URLs, Fehlermeldungen und alle daraus abgeleiteten Attributwerte (`value`, `aria-label`, `data-id`, `title`). Beim Aufbau von Markup SHALL der Wert escaped werden; wo kein Markup nötig ist, SHALL das Element per DOM erzeugt oder `textContent` gesetzt werden. Ein Name MUST unverändert und vollständig sichtbar bleiben – Escaping darf den angezeigten Text nicht verändern.

#### Scenario: Schlägername mit Markup wird nicht ausgeführt

- **WHEN** ein Schläger den Namen `<img src=x onerror="window.__xss=1">` trägt und die App startet
- **THEN** bleibt `window.__xss` undefiniert, es entsteht kein `img`-Element aus dem Namen, und die Setup-Seite rendert normal

#### Scenario: Schlägername bleibt als Literal sichtbar

- **WHEN** ein Schläger den Namen `<b>Eisen</b>` trägt und Setup, Sessions-Liste, Session-Kopf oder Statistik gerendert werden
- **THEN** erscheint der Name als Text `<b>Eisen</b>`, nicht als fett formatiertes „Eisen“

#### Scenario: Attributwert kann das Attribut nicht verlassen

- **WHEN** ein Schlägername `" onfocus="window.__xss=2` enthält und er in `aria-label` oder `data-id` eingesetzt wird
- **THEN** bleibt `window.__xss` undefiniert und das Attribut enthält den vollständigen Namen als Wert

#### Scenario: Fehlermeldung beim Start ist Text

- **WHEN** `initApp` mit einer Fehlermeldung ablehnt, die `<img src=x onerror="window.__xss=3">` enthält
- **THEN** erscheint die Meldung als Text im Fehlerabsatz und es wird kein Markup daraus ausgeführt

### Requirement: Content-Security-Policy verbietet Inline-Code

Die App SHALL im Dokument eine Content-Security-Policy ausliefern, die Inline-Skripte und Inline-Event-Handler verbietet. Die Policy MUST `script-src 'self'` ohne `'unsafe-inline'` führen, `object-src 'none'` und `base-uri 'self'` setzen und die für die lokale Spracherkennung nötigen Ausnahmen (`'wasm-unsafe-eval'`, `worker-src` mit `blob:`) eng begrenzen. `connect-src` DARF die vom Nutzer konfigurierbare Server-URL abdecken, ohne die Skript-Ausführung zu öffnen. Die Policy MUST in Entwicklung, Preview und im gebauten Image wirksam sein und Spracheingabe, Sync und Offline-Betrieb unverändert zulassen.

#### Scenario: Inline-Handler wird blockiert

- **WHEN** ein Test einen `<img onerror>`-Payload in die Seite einschleust
- **THEN** meldet die Konsole eine CSP-Verletzung und der Handler läuft nicht

#### Scenario: Spracheingabe bleibt funktionsfähig

- **WHEN** die E2E-Suite mit aktivierten Voice-Mocks eine Session startet
- **THEN** laden Vosk/WASM und der Recorder ohne CSP-Fehler, und der Hands-Free-Flow läuft wie zuvor

#### Scenario: Sync bleibt funktionsfähig

- **WHEN** der Nutzer eine Sync-Server-URL konfiguriert und synchronisiert
- **THEN** blockiert die CSP die Verbindung nicht
