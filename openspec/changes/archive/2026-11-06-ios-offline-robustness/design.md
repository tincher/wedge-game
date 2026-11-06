# Design

## Context

Zielgerät iPhone (Safari, Home-Screen-PWA). Kernanforderung: App-Shell nach Kaltstart im Flugmodus laden – auch nachdem die App aus dem Task-Manager gewischt und das Gerät neu gestartet wurde. Vergleich: notfall.ms (einzelner handgeschriebener SW) funktioniert, unsere Workbox-generierter SW nicht.

## Goals / Non-Goals

**Goals:**
- Einzelner, importScripts-freier `sw.js` (iOS cached importScripts in PWAs unzuverlässig)
- `/` (start_url) explizit im Precache
- SW-Registrierung mit `updateViaCache: 'none'`, damit iOS `sw.js` nie aus dem HTTP-Cache nimmt
- Build produziert zuverlässig `sw.js` (browserslist-Umgebungsfehler fixen)
- Gerätetest-Dokumentation für Flugmodus + Neustart

**Non-Goals:**
- WebKit-Bug 225083 (intermittierender Fehlstart nach Neustart+Offline) ist ein Systembug, code-seitig nicht behebbar
- 7-Tage-Löschregel (iOS löscht ungenutzte PWA-Daten) – Mitigation kommt mit server-sync (regelmäßiger Sync = regelmäßiges Öffnen)

## Decisions

1. **`inlineWorkboxRuntime: true` statt injectManifest.** Ein einzelnes `sw.js` ohne externe Importe eliminiert die Klasse „importScripts wird in iOS-PWA nicht gecacht" (bekannt seit iOS 11.4, Workbox issue #1494). injectManifest wäre flexibler, aber unnötig – wir brauchen keine eigene SW-Logik, nur die Runtime inline.

2. **`additionalManifestEntries: [{ url: '/', revision: null }]`** weil `globPatterns: ['**/*.{js,...}']` die root URL ohne Dateiendung nicht matcht. Ohne diesen Eintrag läuft die Start-Navigation offline nur über `NavigationRoute(createHandlerBoundToURL('index.html'))` – ein zusätzlicher Handler-Hop, der auf iOS-Kaltstarts zusätzliche Fehlerquelle ist.

3. **Eigene Registrierung in `main.js` mit `updateViaCache: 'none'`** statt generiertem `registerSW.js` (`injectRegister: false`). iOS soll `sw.js` bei Update-Checks immer frisch vom Server holen; ein HTTP-gecachter `sw.js` kann sonst einen veralteten Worker über Neustarts hinweg konservieren.

4. **BROWSERSLIST-Env-Pin in `vite.config.js` + `package.json#build`.** workbox-build startet browserslist, das vom Projektroot aufwärts nach `package.json`/`browserslist`/`.browserslistrc` sucht. In sandboxed Umgebungen (EPERM auf `$HOME/package.json`) rethrowt browserslist und der Build abbricht – mit „Unable to write the service worker file", **nachdem** JS/CSS schon geschrieben sind. Das sah nach erfolgreichem Build aus, lieferte aber kein `sw.js`. Explizite Env verhindert den Verzeichnis-Walk.

5. **`controllerchange` → einmaliger Reload** in `app.js`: iOS-Home-Screen-PWAs wechseln nicht automatisch auf einen neuen Worker; ohne Reload läuft die Seite mit dem alten SW weiter. Guard `window.__swReloaded` verhindert Reload-Schleifen.

6. **SW-Status über `serviceWorker.ready` / `getRegistration().active`** statt nur `navigator.serviceWorker.controller`: iOS meldet `controller` in Home-Screen-PWAs nach dem Kaltstart oft als `null`, obwohl der Worker aktiv ist und Requests bedient. Ohne diese Korrektur hängt die Statusanzeige auf „Initialisieren …“, obwohl der Flugmodus längst funktioniert.

## Risks / Trade-offs

- `revision: null` für `/` bedeutet: die Precache-URL `/` wird ohne Revision gecacht; bei `index.html` liegt zusätzlich ein revisionierter Eintrag vor. Workbox löst beides korrekt auf (NavigationRoute + direkter Precache-Hit).
- `updateViaCache: 'none'` erhöht Update-Check-Traffic minimal (nur `sw.js`, wenige KB) – vernachlässigbar im Heimnetz.
- Neustart+Offline bleibt theoretisch anfällig für WebKit-Bug 225083; dokumentiertes Restrisiko, kein Workaround auf App-Ebene bekannt.
