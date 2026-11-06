# Delta Specification: practice-session

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Vollständiger Offline-Betrieb

Der gesamte Spielflow (Setup, Ansage, Erfassung, Undo, Beenden) MUST ohne Netzwerkverbindung funktionieren, sobald die App einmal geladen und vom Service-Worker gecacht wurde. Für iOS/Safari ist dafür ein sicherer Kontext (HTTPS) erforderlich, damit der Service-Worker überhaupt registriert wird. Der Service-Worker SHALL mit `updateViaCache: 'none'` registriert werden, damit iOS `sw.js` bei Update-Checks nicht aus dem HTTP-Cache bezieht.

#### Scenario: Spielen im Flugmodus

- **WHEN** das Gerät im Flugmodus ist und der Nutzer eine komplette Session durchspielt
- **THEN** werden alle Schläge lokal gespeichert und keine Funktion ist eingeschränkt

#### Scenario: iOS erfordert HTTPS für Service-Worker

- **WHEN** die App auf einem iPhone über HTTP (nicht localhost) geöffnet wird
- **THEN** registriert Safari keinen Service-Worker und der Offline-Betrieb steht nicht zur Verfügung
