# Practice Session Specification

## Purpose

Führt den Nutzer durch eine Übungseinheit: Schläger, Range und Modus wählen, Ziel-Distanz per Sprachansage erhalten, das tatsächliche Ergebnis erfassen, bei Bedarf korrigieren und die Session beenden – vollständig offline.

## Requirements

### Requirement: Session-Setup

Beim Öffnen der App SHALL der Nutzer einen Schläger auswählen, die Distanz-Range bestätigen oder anpassen (vorbefüllt aus der Schläger-Konfiguration) und den Modus Carry oder Total wählen (Default: Carry). Danach beginnt die Session.

#### Scenario: Session mit Standardwerten starten

- **WHEN** der Nutzer einen Schläger auswählt und ohne Änderungen bestätigt
- **THEN** startet die Session mit der konfigurierten Range des Schlägers und dem Modus Carry

#### Scenario: Range nur für diese Session anpassen

- **WHEN** der Nutzer im Setup die Range-Werte ändert, bevor er die Session startet
- **THEN** verwendet die Session die angepasste Range, ohne die gespeicherte Schläger-Konfiguration zu verändern

### Requirement: Ziel-Auswahl und -Ansage

Die App SHALL die Ziel-Distanz gleichverteilt zufällig (uniform random) als ganze Zahl aus der aktiven Range ziehen, sofern kein adaptives Modell aktiv ist (vgl. Capability `model-guided-targets`). Die Ansage erfolgt per Sprachausgabe (TTS) auf Deutsch und zusätzlich visuell.

#### Scenario: Ziel-Distanz liegt in der Range

- **WHEN** die App eine Ziel-Distanz aus der Range 60–110 ansagt
- **THEN** liegt die angesagte Zahl zwischen 60 und 110 (einschließlich) und wird visuell angezeigt und per TTS angesagt

#### Scenario: TTS nicht verfügbar

- **WHEN** die Sprachausgabe auf dem Gerät fehlschlägt oder nicht verfügbar ist
- **THEN** zeigt die App die Ziel-Distanz weiterhin visuell an und der Spielflow bleibt vollständig nutzbar

### Requirement: Ergebniserfassung mit Bestätigung

Die App SHALL die Eingabe der tatsächlichen Distanz über eine numerische Eingabe ermöglichen und den eingegebenen Wert vor dem Speichern zur Bestätigung anzeigen. Erst nach expliziter Bestätigung wird der Schlag mit Ziel-Distanz, Ist-Distanz, Einheit, Modus und Zeitpunkt gespeichert.

#### Scenario: Eingabe bestätigen speichert den Schlag

- **WHEN** der Nutzer 73 eingibt und den Bestätigungsdialog bestätigt
- **THEN** ist der Schlag mit Ziel- und Ist-Distanz dauerhaft gespeichert

#### Scenario: Eingabe korrigieren verwirft den Entwurf

- **WHEN** der Nutzer im Bestätigungsdialog auf "Korrigieren" tippt
- **THEN** wird nichts gespeichert und die Eingabe kann erneut erfolgen

### Requirement: Fortlaufender Spielflow

Nach dem Speichern eines Schlags SHALL die App unmittelbar die nächste Ziel-Distanz ansagen, ohne dass Schläger, Range oder Modus erneut gewählt werden müssen.

#### Scenario: Nächster Schlag in derselben Session

- **WHEN** ein Schlag gespeichert wurde
- **THEN** sagt die App eine neue Ziel-Distanz aus derselben Range an und wartet auf das nächste Ergebnis

### Requirement: Letzten Schlag rückgängig machen

Die App SHALL das Löschen des zuletzt gespeicherten Schlags der laufenden Session ermöglichen (Undo).

#### Scenario: Undo entfernt den letzten Schlag

- **WHEN** der Nutzer direkt nach dem Speichern eines Schlags die Undo-Funktion auslöst
- **THEN** ist dieser Schlag nicht mehr gespeichert und taucht in keiner Auswertung auf

### Requirement: Session beenden

Die App SHALL das Beenden der laufenden Session ermöglichen und dabei den Endzeitpunkt speichern. Nach dem Beenden wird die Zusammenfassung gemäß Capability `session-stats` angezeigt.

#### Scenario: Session ordentlich beenden

- **WHEN** der Nutzer "Session beenden" wählt
- **THEN** wird die Session mit Endzeitpunkt abgeschlossen und die Session-Statistik angezeigt

### Requirement: Vollständiger Offline-Betrieb

Der gesamte Spielflow (Setup, Ansage, Erfassung, Undo, Beenden) MUST ohne Netzwerkverbindung funktionieren, sobald die App einmal geladen und vom Service-Worker gecacht wurde. Für iOS/Safari ist dafür ein sicherer Kontext (HTTPS) erforderlich, damit der Service-Worker überhaupt registriert wird. Der Service-Worker SHALL mit `updateViaCache: 'none'` registriert werden, damit iOS `sw.js` bei Update-Checks nicht aus dem HTTP-Cache bezieht.

#### Scenario: Spielen im Flugmodus

- **WHEN** das Gerät im Flugmodus ist und der Nutzer eine komplette Session durchspielt
- **THEN** werden alle Schläge lokal gespeichert und keine Funktion ist eingeschränkt

#### Scenario: iOS erfordert HTTPS für Service-Worker

- **WHEN** die App auf einem iPhone über HTTP (nicht localhost) geöffnet wird
- **THEN** registriert Safari keinen Service-Worker und der Offline-Betrieb steht nicht zur Verfügung

### Requirement: Kaltstart der Home-Screen-PWA im Flugmodus nach Neustart

Die App-Shell (HTML, JS-Bundle, CSS, Manifest, Icons) MUST beim Kaltstart der installierten iPhone-PWA vollständig aus dem Service-Worker-Precache geladen werden – auch wenn die App zuvor aus dem Task-Manager entfernt und das Gerät neu gestartet wurde und keine Netzwerkverbindung besteht. Der Service Worker SHALL dazu als einzelne, importScripts-freie Datei ausgeliefert werden (iOS cached importScripts in PWAs nicht zuverlässig), und die Start-URL (`/`) SHALL explizit in der Precache-Liste enthalten sein.

#### Scenario: Flugmodus nach App-Kill und Gerät-Neustart

- **WHEN** die PWA einmal geladen und vom Service-Worker gecacht wurde, die App danach komplett beendet und das iPhone neu gestartet wurde, und das Gerät anschließend im Flugmodus ist
- **THEN** lädt die App beim Öffnen über den Home-Bildschirm die App-Shell aus dem Precache und der Spielflow ist uneingeschränkt nutzbar

#### Scenario: Service-Worker-Datei ohne externe Importe

- **WHEN** `dist/sw.js` nach dem Build inspiziert wird
- **THEN** enthält die Datei kein `importScripts` und lädt die Workbox-Runtime inline (`inlineWorkboxRuntime: true`)

#### Scenario: Start-URL im Precache

- **WHEN** der generierte Service Worker die Precache-Liste enthält
- **THEN** ist sowohl `index.html` als auch `/` (die `start_url` aus dem Manifest) als Precache-Eintrag vorhanden
