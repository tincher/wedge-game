# Proposal

## Why

The first page today loads the complete voice stack with it: `app.js` imports `voiceInput.js` statically, which pulls in the `vosk-browser` bundle via `asr.js` – **13,2 MB** (dev, unminified) for a screen on which voice is off by default and no model is loaded. At the same time the start is invisible: `#app` stays empty until `loadData → closeStaleSessions → countPendingRecords → router.start` have run; with slow or failed module loading the user sees an empty dark surface without an explanation, and the status line reports „Initialisieren …“ in the meantime – a technical state instead of information.

## What Changes

- **Start visible immediately.** `app/index.html` contains a static boot shell in `#app` (status line, „Wird geladen …“, `<noscript>`) that appears before any JavaScript and is replaced by `initApp`. A small, dependency-free `app/src/boot.js` (classic script, `defer`) sets up a watchdog: if `window.__wedgeBooted` is still missing after 10 s, it replaces the loading line with „Die App konnte nicht geladen werden.“ and „Erneut laden“ – instead of an eternal loading indicator.
- **Start failures are explained.** The `initApp` catch no longer puts raw text into `innerHTML` but renders a styled error surface with cause and a retry action; `__wedgeBooted` is set only after a successful first render.
- **Status line speaks German, not technology.** The `pending` state reads „Wird vorbereitet …“ instead of „Initialisieren …“; `ready`/`offline` stay unchanged in content.
- **Voice stack only on demand.** `vosk-browser` is loaded dynamically in `asr.js` (no longer imported statically), and `voiceInput.js` is only loaded dynamically by `app.js` when voice input is enabled or a session starts with voice enabled. On the setup route this produces **no** `vosk-browser` requests; the 46,5-MB model remains, as before, tied exclusively to explicit activation.
- **Gestures stay intact.** Reloading the voice module must not put the TTS announcement at session start behind an `await` (otherwise iOS loses the user gesture for `speechSynthesis`): the announcement runs first, the module is pre-warmed in parallel and only awaited for the recording. With voice enabled, pre-warming already begins at app start.
- **Offline stays complete.** All built JS chunks of the voice stack remain in the service worker precache; the existing suite's airplane-mode test remains the gate.

## Capabilities

### New Capabilities

- `app-startup`: what the user sees before the first rendered screen, how a failed start is explained and which states the status line names.

### Modified Capabilities

- `voice-shot-entry`: model management separates code loading from model download – the ASR code is loaded only with voice enabled, the model download continues only on explicit request.
- `e2e-tests`: new browser regression `app/e2e/startup.spec.js` for the boot shell, watchdog, error surface and the proof that the setup without voice activation triggers no `vosk-browser` request.

## Impact

- **App:** `app/index.html` (boot shell, status line), new `app/src/boot.js`, `app/src/main.js` (booted flag, error surface), `app/src/ui/app.js` (status copy, dynamic voice import, pre-warming), `app/src/voice/asr.js` (dynamic `vosk-browser` import), possibly `app/vite.config.js` (check precache pattern for all JS chunks), `app/src/style.css` (boot/error surface).
- **Tests:** new `app/e2e/startup.spec.js`; adjustments in `app/e2e/offline.spec.js` (boot shell must not disturb the existing flow); Vitest for the `boot.js`/`main.js` error path and the voice loader.
- **Operations:** No server, sync or data model involvement. The build must continue to precache all chunks; the deployment gate (`scripts/docker-build.sh` + `deployment.spec.js`) remains.
- **Out of scope:** further code-splitting candidates (settings/stats views), HTTP caching headers, ML pipeline, model compression.
