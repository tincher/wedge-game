# Tasks

## 1. Service Worker single-file (iOS importScripts-Problem)

- [x] 1.1 `inlineWorkboxRuntime: true` in `app/vite.config.js` (workbox-Config). Verify: `npm run build` erzeugt `dist/sw.js` ohne `importScripts` und ohne separates `workbox-*.js`
- [x] 1.2 `additionalManifestEntries: [{ url: '/', revision: null }]` setzen, damit `/` explizit precached wird. Verify: `dist/sw.js` enthält `{url:"/",revision:null}`

## 2. Registrierung & Update-Verhalten

- [x] 2.1 `injectRegister: false` in der VitePWA-Config; eigene Registrierung in `app/src/main.js`: `navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })`. Verify: `dist/index.html` enthält kein `registerSW.js` mehr; `dist/sw.js` existiert trotzdem
- [x] 2.2 `controllerchange`-Listener in `app/src/ui/app.js`: einmaliger `location.reload()` bei neuem Controller (Guard gegen Schleife). Verify: Unit-Tests grün
- [x] 2.3 Statusanzeige „Offline-fähig" über `serviceWorker.ready` / `getRegistration().active` statt nur `navigator.serviceWorker.controller` – iOS-Home-Screen-PWAs melden `controller` oft als `null`, obwohl der Worker aktiv ist (Status hing auf „Initialisieren …“, obwohl Flugmodus funktionierte). Verify: Unit-Tests grün, Gerätetest

## 3. Build-Robustheit (browserslist EPERM)

- [x] 3.1 `process.env.BROWSERSLIST` in `app/vite.config.js` pinnen (`'>= 0.5%, last 2 versions, not dead'`) und zusätzlich im `build`-Script in `app/package.json`. Verify: `npm run build` auch ohne gesetztes Env fehlerfrei, `dist/sw.js` wird geschrieben

## 4. Tests & Doku

- [x] 4.1 `npm test` (vitest) grün. Verify: 121 Tests passed
- [x] 4.2 Manueller Verify: HTTPS-Preview (`npm run preview:https -- --host 0.0.0.0 --port 4173`) liefert `sw.js` mit 200, 0 importScripts, Precache enthält `/`
- [x] 4.3 Gerätetest iPhone: PWA löschen + Safari-Daten leeren → neu installieren → „Offline-fähig" abwarten → App killen → Flugmodus → öffnen (muss laden) → **iPhone neu starten** → Flugmodus → öffnen (muss laden). Protokoll in `device-test.md` – bestanden am 2026-11-06

## Workflow follow-up

- Nach Gerätetest (4.3): Change archivieren (`/opsx-archive`)
