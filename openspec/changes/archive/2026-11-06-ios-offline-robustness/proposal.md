# Proposal

## Why

The PWA did not work reliably in airplane mode on the iPhone: after ending the home-screen PWA and opening it again in airplane mode, the Safari error message appeared instead of the app. Two causes were identified:

1. The generated service worker (`generateSW` without `inlineWorkboxRuntime`) loaded the Workbox runtime afterwards via `importScripts('workbox-<hash>.js')`. iOS Safari does not cache `importScripts` files reliably in home-screen PWAs – on cold start (app killed, airplane mode, restart) the worker could not load the runtime.
2. In addition, `/` (the `start_url`) was missing from the precache list because `globPatterns` does not match URLs without a file extension – the start navigation ran offline only via the NavigationRoute fallback.

Comparison reference: notfall.ms (hand-written, single SW without importScripts) worked in airplane mode.

## What Changes

- `app/vite.config.js`: `inlineWorkboxRuntime: true` (a single, self-contained `sw.js`), `additionalManifestEntries: [{ url: '/', revision: null }]` (precache `/` explicitly), `injectRegister: false` (own registration, see below), `BROWSERSLIST` env pin (see Impact).
- `app/package.json`: `build` script sets `BROWSERSLIST` explicitly.
- `app/src/main.js`: own SW registration `navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })` – this way iOS bypasses the HTTP cache for `sw.js` on every update check.
- `app/src/ui/app.js`: additional `controllerchange` listener that reloads the page once when a new SW takes control (iOS PWAs otherwise keep the old worker until reload).
- Build error fixed: workbox-build calls browserslist, which searches from the project root upwards for a config and in this environment dies on `$HOME/package.json` with `EPERM` → the build aborted with „Unable to write the service worker file" and emitted **no** `sw.js` (offline completely disabled, without an obvious error).

## Capabilities

### New Capabilities

No new capabilities – the change hardens existing offline behavior.

### Modified Capabilities

- `practice-session` (spec: „Playing in airplane mode“, „iOS requires HTTPS for service workers“): specifies that the app shell MUST be loaded from the precache after cold start of the home-screen PWA (app killed, device restarted, airplane mode).

## Impact

- `app/vite.config.js`, `app/package.json`, `app/src/main.js`, `app/src/ui/app.js`
- Build dependency: an explicit `BROWSERSLIST` prevents workbox-build/browserslist from dying on the parent-directory stat in sandboxed environments
- Known iOS residual risks remain (WebKit bug 225083: intermittent failed start after restart+offline; 7-day deletion rule for unused PWAs) – documented context, no code fix possible
