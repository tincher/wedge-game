# Device test: ios-offline-robustness

Date: 2026-11-06
Device: iPhone (home-screen PWA)
Connection: local WLAN → Mac HTTPS preview (`npm run preview:https -- --host 0.0.0.0 --port 4173`, `https://192.168.178.116:4173`)

## Setup

- Deleted the old PWA from the home screen, cleared Safari website data for the address (removed the old, broken worker)
- Reinstalled via „Zum Home-Bildschirm", accepted the certificate warning
- Waited until the status bar shows „Offline-fähig" (SW active, 13 precache entries)

## Test steps

1. **Airplane mode after app kill:** swiped the app away from the task manager → airplane mode on → opened the PWA via the home screen → app shell loads from the precache, game flow usable. ✅
2. **Airplane mode after iPhone restart:** restarted the iPhone completely → airplane mode on → opened the PWA → app shell loads, everything works. ✅
3. **Status display:** shows „Offline-fähig" after the cold start (no longer „Initialisieren …“), since the SW status is now detected via `serviceWorker.ready` / `getRegistration().active` instead of only via `navigator.serviceWorker.controller` (often `null` in iOS PWAs). ✅

## Result

All scenarios passed. Known residual risks remain documented (WebKit bug 225083: theoretical intermittent failed start after restart+offline; 7-day deletion rule when unused).
