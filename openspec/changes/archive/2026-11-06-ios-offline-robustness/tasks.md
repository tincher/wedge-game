# Tasks

## 1. Service Worker Single-File (iOS importScripts Problem)

- [x] 1.1 `inlineWorkboxRuntime: true` in `app/vite.config.js` (workbox config). Verify: `npm run build` produces `dist/sw.js` without `importScripts` and without a separate `workbox-*.js`
- [x] 1.2 Set `additionalManifestEntries: [{ url: '/', revision: null }]` so that `/` is precached explicitly. Verify: `dist/sw.js` contains `{url:"/",revision:null}`

## 2. Registration & Update Behavior

- [x] 2.1 `injectRegister: false` in the VitePWA config; own registration in `app/src/main.js`: `navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })`. Verify: `dist/index.html` no longer contains `registerSW.js`; `dist/sw.js` still exists
- [x] 2.2 `controllerchange` listener in `app/src/ui/app.js`: one-time `location.reload()` on a new controller (guard against a loop). Verify: unit tests green
- [x] 2.3 Status display „Offline-fähig" via `serviceWorker.ready` / `getRegistration().active` instead of only `navigator.serviceWorker.controller` – iOS home-screen PWAs often report `controller` as `null` although the worker is active (status hung on „Initialisieren …", although airplane mode worked). Verify: unit tests green, device test

## 3. Build Robustness (browserslist EPERM)

- [x] 3.1 Pin `process.env.BROWSERSLIST` in `app/vite.config.js` (`'>= 0.5%, last 2 versions, not dead'`) and additionally in the `build` script in `app/package.json`. Verify: `npm run build` error-free even without a set env, `dist/sw.js` is written

## 4. Tests & Docs

- [x] 4.1 `npm test` (vitest) green. Verify: 121 tests passed
- [x] 4.2 Manual verify: HTTPS preview (`npm run preview:https -- --host 0.0.0.0 --port 4173`) serves `sw.js` with 200, 0 importScripts, precache contains `/`
- [x] 4.3 Device test iPhone: delete PWA + clear Safari data → reinstall → wait for „Offline-fähig" → kill app → airplane mode → open (must load) → **restart iPhone** → airplane mode → open (must load). Log in `device-test.md` – passed on 2026-11-06

## Workflow follow-up

- After the device test (4.3): archive the change (`/opsx-archive`)
