# Proposal

## Why

Die PWA funktionierte im Flugmodus nicht zuverlässig auf dem iPhone: Nach dem Beenden der Home-Screen-PWA und erneutem Öffnen im Flugmodus erschien die Safari-Fehlermeldung statt der App. Zwei Ursachen wurden identifiziert:

1. Der generierte Service Worker (`generateSW` ohne `inlineWorkboxRuntime`) lud die Workbox-Runtime per `importScripts('workbox-<hash>.js')` nach. iOS Safari cached `importScripts`-Dateien in Home-Screen-PWAs nicht zuverlässig – beim Kaltstart (App gekillt, Flugmodus, Neustart) konnte der Worker die Runtime nicht laden.
2. Zusätzlich fehlte `/` (die `start_url`) in der Precache-Liste, weil `globPatterns` URLs ohne Dateiendung nicht matcht – die Start-Navigation lief offline nur über den NavigationRoute-Fallback.

Vergleichsreferenz: notfall.ms (handgeschriebener, einzelner SW ohne importScripts) funktionierte im Flugmodus.

## What Changes

- `app/vite.config.js`: `inlineWorkboxRuntime: true` (ein einzelnes, in sich geschlossenes `sw.js`), `additionalManifestEntries: [{ url: '/', revision: null }]` (`/` explizit precachen), `injectRegister: false` (eigene Registrierung, siehe unten), `BROWSERSLIST`-Env-Pin (siehe Impact).
- `app/package.json`: `build`-Script setzt `BROWSERSLIST` explizit.
- `app/src/main.js`: eigene SW-Registrierung `navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })` – iOS holt `sw.js` damit bei jedem Update-Check am HTTP-Cache vorbei.
- `app/src/ui/app.js`: zusätzlicher `controllerchange`-Listener, der die Seite einmalig neu lädt, wenn ein neuer SW die Kontrolle übernimmt (iOS-PWAs behalten sonst den alten Worker bis zum Reload).
- Build-Fehler behoben: workbox-build ruft browserslist auf, das vom Projektroot aufwärts nach einer Config sucht und in dieser Umgebung auf `$HOME/package.json` mit `EPERM` stirbt → Build brach mit „Unable to write the service worker file" ab und emitierte **kein** `sw.js` (Offline komplett deaktiviert, ohne offensichtlichen Fehler).

## Capabilities

### New Capabilities

Keine neuen Capabilities – der Change härtet bestehende Offline-Verhalten.

### Modified Capabilities

- `practice-session` (Spec: „Spielen im Flugmodus", „iOS erfordert HTTPS für Service-Worker"): konkretisiert, dass die App-Shell nach Kaltstart der Home-Screen-PWA (App gekillt, Gerät neu gestartet, Flugmodus) aus dem Precache geladen werden MUSS.

## Impact

- `app/vite.config.js`, `app/package.json`, `app/src/main.js`, `app/src/ui/app.js`
- Build-Abhängigkeit: explizites `BROWSERSLIST` verhindert, dass workbox-build/browserslist in sandboxed Umgebungen am Parent-directory-stat stirbt
- Bekannte iOS-Restrisiken bleiben (WebKit-Bug 225083: intermittierender Fehlstart nach Neustart+Offline; 7-Tage-Löschregel für ungenutzte PWAs) – dokumentierter Kontext, kein Code-Fix möglich
