# Practice Session Specification

## ADDED Requirements

### Requirement: Verwaiste Sessions werden nach 24 Stunden geschlossen

Die App SHALL beim Start und vor jedem Laden der Sessions-Übersicht jede Session ohne `endedAt` schließen, deren letzte Aktivität mehr als 24 Stunden zurückliegt. Letzte Aktivität ist der späteste `createdAt` ihrer Schläge, ersatzweise `startedAt`. `endedAt` SHALL genau dieser Zeitpunkt sein, nicht der Zeitpunkt des App-Starts, damit die Historie den tatsächlichen Zeitraum zeigt. Jüngere offene Sessions SHALL unverändert bleiben und per Reload oder Deep-Link fortsetzbar sein. Das Schließen MUST lokal ohne Netzwerk erfolgen und die Session wie eine regulär beendete behandeln: `syncStatus` wird `pending`, Statistik, Export und Kennzahlen verhalten sich unverändert. Sessions ohne verwertbaren Zeitstempel SHALL unangetastet bleiben; Schläge ohne gültiges `createdAt` werden ignoriert. Ein Deep-Link auf `#/session/<id>` einer so geschlossenen Session SHALL auf ihre Zusammenfassung umleiten.

#### Scenario: Alte Session wird zum Zeitpunkt der letzten Aktivität geschlossen

- **WHEN** eine offene Session seit 25 Stunden keinen Schlag mehr hat und die App startet
- **THEN** wird `endedAt` auf den Zeitpunkt des letzten Schlags gesetzt, die Session zählt als abgeschlossen und erscheint in der Sessions-Liste wie eine regulär beendete Session

#### Scenario: Alte Session ohne Schläge nutzt den Startzeitpunkt

- **WHEN** eine offene Session ohne Schläge vor 25 Stunden gestartet wurde
- **THEN** wird `endedAt` auf `startedAt` gesetzt und die Session als leere abgeschlossene Session geführt

#### Scenario: Junge offene Session bleibt offen

- **WHEN** eine offene Session ihre letzte Aktivität vor 23 Stunden hatte
- **THEN** bleibt `endedAt` leer, die Session zählt nicht in den Verlaufs-Kennzahlen und ein Reload oder Deep-Link setzt sie fort

#### Scenario: Ungültige Zeitstempel bleiben unangetastet

- **WHEN** eine offene Session weder ein gültiges `startedAt` noch einen Schlag mit gültigem `createdAt` besitzt
- **THEN** bleibt sie offen und wird nicht automatisch geschlossen

#### Scenario: Schließen funktioniert offline

- **WHEN** die App im Flugmodus startet und eine verwaiste Session existiert
- **THEN** wird sie lokal geschlossen, und der nächste Sync überträgt sie mit gesetztem `endedAt`

#### Scenario: Geschlossene Session ist nicht mehr fortsetzbar

- **WHEN** der Test `#/session/<id>` einer automatisch geschlossenen Session öffnet
- **THEN** zeigt die App `#/statistik/<id>` statt einer laufenden Session

## MODIFIED Requirements

### Requirement: Session jederzeit über Button beenden

Die App SHALL in jedem Zustand der laufenden Session einen „Beenden“-Button anbieten, über den der Nutzer die Session abschließen kann. Der Button SHALL im Kopf der Session rechts als sekundäre Aktion mit mindestens 44 px Trefferfläche stehen und MUST NOT im unteren Aktionsblock der Schlag-Schleife liegen, damit ein Tipp auf die primäre Aktion („Weiter“, „Bestätigen“) die Session nicht beenden kann. Die Trefferzahl SHALL im Kopf sichtbar bleiben. Beim Beenden wird die laufende Aufnahme gestoppt.

#### Scenario: Beenden während Spracherkennung

- **WHEN** der Nutzer während der Korrektur-Phase „Beenden“ tippt
- **THEN** wird der aktuelle Entwurf verworfen, die Aufnahme gestoppt und die Session beendet

#### Scenario: Beenden im Eingabemodus

- **WHEN** die Session im Eingabemodus (`awaiting-result`) ist
- **THEN** steht `#end-session` im Kopf oben rechts, „Weiter“ ist die primäre Aktion am unteren Ende, und „Beenden“ ist nicht Teil des unteren Aktionsblocks

#### Scenario: Fehlgriff auf der primären Aktion beendet nichts

- **WHEN** der Nutzer im Eingabemodus die primäre Aktion „Weiter“ tippt
- **THEN** wechselt die Session in den Bestätigungs-Countdown und bleibt geöffnet

#### Scenario: Beenden im Countdown

- **WHEN** der Nutzer während des Bestätigungs-Countdowns „Beenden“ im Kopf tippt
- **THEN** wird die Session beendet und die Zusammenfassung angezeigt

#### Scenario: Kopf-Aktion ist ausreichend groß

- **WHEN** der Test die laufende Session bei 390×844 öffnet
- **THEN** ist `#end-session` mindestens 44 px hoch, liegt vollständig im Kopf und ist vom unteren Aktionsblock getrennt

### Requirement: Vollständiger Offline-Betrieb

Der gesamte Spielflow (Setup, Ansage, Erfassung, Beenden) MUST ohne Netzwerkverbindung funktionieren, sobald die App einmal geladen und vom Service-Worker gecacht wurde. Für iOS/Safari ist dafür ein sicherer Kontext (HTTPS) erforderlich, damit der Service-Worker überhaupt registriert wird. Der Service-Worker SHALL mit `updateViaCache: 'none'` registriert werden, damit iOS `sw.js` bei Update-Checks nicht aus dem HTTP-Cache bezieht.

#### Scenario: Spielen im Flugmodus

- **WHEN** das Gerät im Flugmodus ist und der Nutzer eine komplette Session durchspielt
- **THEN** werden alle Schläge lokal gespeichert und keine Funktion ist eingeschränkt

#### Scenario: iOS erfordert HTTPS für Service-Worker

- **WHEN** die App auf einem iPhone über HTTP (nicht localhost) geöffnet wird
- **THEN** registriert Safari keinen Service-Worker und der Offline-Betrieb steht nicht zur Verfügung

## REMOVED Requirements

### Requirement: Letzten Schlag rückgängig machen

**Reason**: Die Aktion wurde nur im transienten `announcing`-Zustand gerendert, den kein Flow erreicht (Session-Start und jeder bestätigte Schlag wechseln vor dem Rendern nach `awaiting-result`). Sie war damit toter Code, keine nutzbare Funktion.

**Migration**: Falsch erfasste Schläge werden in der Session-Zusammenfassung bearbeitet oder gelöscht (Capability `session-stats`). Eine Undo-Aktion im laufenden Flow gibt es nicht mehr.
