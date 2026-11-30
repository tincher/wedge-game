# Delta Specification: practice-session

## ADDED Requirements

### Requirement: Cold start of the home-screen PWA in airplane mode after restart

The app shell (HTML, JS bundle, CSS, manifest, icons) MUST be loaded completely from the service-worker precache on cold start of the installed iPhone PWA – even if the app was previously removed from the task manager and the device was restarted and no network connection exists. For this, the service worker SHALL be delivered as a single, importScripts-free file (iOS does not cache importScripts reliably in PWAs), and the start URL (`/`) SHALL be contained explicitly in the precache list.

#### Scenario: Airplane mode after app kill and device restart

- **WHEN** the PWA has been loaded once and cached by the service worker, the app was afterwards ended completely and the iPhone restarted, and the device is subsequently in airplane mode
- **THEN** on opening via the home screen the app loads the app shell from the precache and the game flow is usable without restriction

#### Scenario: Service-worker file without external imports

- **WHEN** `dist/sw.js` is inspected after the build
- **THEN** the file contains no `importScripts` and loads the Workbox runtime inline (`inlineWorkboxRuntime: true`)

#### Scenario: Start URL in the precache

- **WHEN** the generated service worker contains the precache list
- **THEN** both `index.html` and `/` (the `start_url` from the manifest) are present as precache entries

## MODIFIED Requirements

### Requirement: Full offline operation

The entire game flow (setup, announcement, entry, undo, end) MUST work without a network connection once the app has been loaded once and cached by the service worker. For iOS/Safari a secure context (HTTPS) is required for this so that the service worker is registered at all. The service worker SHALL be registered with `updateViaCache: 'none'` so that iOS does not take `sw.js` from the HTTP cache on update checks.

#### Scenario: Playing in airplane mode

- **WHEN** the device is in airplane mode and the user plays through a complete session
- **THEN** all shots are stored locally and no function is restricted

#### Scenario: iOS requires HTTPS for service workers

- **WHEN** the app is opened on an iPhone via HTTP (not localhost)
- **THEN** Safari registers no service worker and offline operation is not available
