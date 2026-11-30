# Design

## Context

Target device iPhone (Safari, home-screen PWA). Core requirement: load the app shell after cold start in airplane mode – even after the app was swiped away from the task manager and the device was restarted. Comparison: notfall.ms (single hand-written SW) works, our Workbox-generated SW does not.

## Goals / Non-Goals

**Goals:**
- Single, importScripts-free `sw.js` (iOS caches importScripts unreliably in PWAs)
- `/` (start_url) explicitly in the precache
- SW registration with `updateViaCache: 'none'` so that iOS never takes `sw.js` from the HTTP cache
- Build reliably produces `sw.js` (fix the browserslist environment error)
- Device-test documentation for airplane mode + restart

**Non-Goals:**
- WebKit bug 225083 (intermittent failed start after restart+offline) is a system bug, not fixable on the code side
- 7-day deletion rule (iOS deletes unused PWA data) – mitigation comes with server-sync (regular sync = regular opening)

## Decisions

1. **`inlineWorkboxRuntime: true` instead of injectManifest.** A single `sw.js` without external imports eliminates the class "importScripts is not cached in iOS PWA" (known since iOS 11.4, Workbox issue #1494). injectManifest would be more flexible, but unnecessary – we need no own SW logic, only the runtime inline.

2. **`additionalManifestEntries: [{ url: '/', revision: null }]`** because `globPatterns: ['**/*.{js,...}']` does not match the root URL without a file extension. Without this entry the start navigation runs offline only via `NavigationRoute(createHandlerBoundToURL('index.html'))` – an additional handler hop that is an extra source of error on iOS cold starts.

3. **Own registration in `main.js` with `updateViaCache: 'none'`** instead of the generated `registerSW.js` (`injectRegister: false`). iOS should always fetch `sw.js` fresh from the server on update checks; an HTTP-cached `sw.js` can otherwise preserve an outdated worker across restarts.

4. **BROWSERSLIST env pin in `vite.config.js` + `package.json#build`.** workbox-build starts browserslist, which searches from the project root upwards for `package.json`/`browserslist`/`.browserslistrc`. In sandboxed environments (EPERM on `$HOME/package.json`) browserslist rethrows and the build aborts – with „Unable to write the service worker file", **after** JS/CSS have already been written. That looked like a successful build but delivered no `sw.js`. An explicit env prevents the directory walk.

5. **`controllerchange` → one-time reload** in `app.js`: iOS home-screen PWAs do not switch to a new worker automatically; without a reload the page keeps running with the old SW. The guard `window.__swReloaded` prevents reload loops.

6. **SW status via `serviceWorker.ready` / `getRegistration().active`** instead of only `navigator.serviceWorker.controller`: iOS often reports `controller` as `null` in home-screen PWAs after cold start, although the worker is active and serves requests. Without this correction the status display hangs on „Initialisieren …" although airplane mode has long been working.

## Risks / Trade-offs

- `revision: null` for `/` means: the precache URL `/` is cached without a revision; for `index.html` there is additionally a revisioned entry. Workbox resolves both correctly (NavigationRoute + direct precache hit).
- `updateViaCache: 'none'` increases update-check traffic minimally (only `sw.js`, a few KB) – negligible in the home network.
- Restart+offline remains theoretically susceptible to WebKit bug 225083; documented residual risk, no workaround at app level known.
