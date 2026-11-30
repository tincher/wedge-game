# Tasks

## 1. Boot shell and watchdog

- [x] 1.1 `app/index.html`: add the static boot shell (`#boot`, `#boot-text`, `#boot-retry` with `hidden`) and `<script src="/boot.js" defer>`; do not duplicate the status line statically but leave the loading line in the app container; verification: `npm run dev` shows „Wird geladen …“ before the first render, without a layout jump afterwards.
- [x] 1.2 Create `app/public/boot.js`: 10-s timer, `window.__wedgeBooted` check, error text + retry, cleanup on `wedge:booted`; verification: Vitest (jsdom, timer mock) for cancellation when the flag is set and replacement text on expiry.
- [x] 1.3 `app/src/main.js`: `__wedgeBooted = true` + `wedge:booted` after a successful `initApp`, error surface with heading, error text (text node) and „Erneut laden“ in the catch; verification: Vitest with a rejected `initApp` finds the error surface and retry, no raw markup.
- [x] 1.4 `app/src/style.css`: boot line and error surface in the existing system (no new color, 12 px radius, 44-px retry); verification: screenshot at 390×844, contrast ≥4.5:1.

## 2. Status line

- [x] 2.1 `app.js`: `pending` text „Wird vorbereitet …“ instead of „Initialisieren …“; `ready`/`offline` unchanged, in-place update remains; verification: Vitest checks the three texts, `offline.spec.js` stays green.

## 3. Decouple the voice stack

- [x] 3.1 `app/src/voice/asr.js`: replace the static `vosk-browser` import with a memoized dynamic import in `loadAsrModel()`; verification: `app/src/voice/asr.test.js` green, and a dev request log on `/` contains no `vosk-browser` entry.
- [x] 3.2 Extract `app/src/voice/voiceStates.js` with `VOICE_STATES`, `getVoiceStateLabel`, `DEFAULT_MODEL`, `ASR_MODELS` and re-export from `voiceInput.js`/`asr.js`; verification: existing imports in `app.js`/`configView.js` work, Vitest green.
- [x] 3.3 Create `app/src/voice/voiceRuntime.js` as a memoized facade (`loadVoiceRuntime()`, `startCapture`, `stopCapture`, `isCaptureActive`) and switch `app.js` to dynamic loading (pre-warming at start when `voiceEnabled`, start of the recording after the announcement, no-op when the module is not loaded); verification: Vitest for "voice off → no import", "voice on → import once", "stop without import is a no-op".
- [x] 3.4 Check the announcement order: `handleStartSession` speaks before every `await` on the stack; verification: `voice-session.spec.js` green and a manual iPhone test (announcement audible, recording starts afterwards) noted in the change.
  - **Evidence (3.4):** E2E `e2e/voice-session.spec.js` 2/2 green. Manual iPhone test on 2026-11-28 confirmed by the user: announcement audible, recording starts afterwards, airplane mode passed.

## 4. Precache and offline

- [x] 4.1 `cd app && npm run build` and check in `dist/sw.js` that a precache entry with `vosk-browser-` and `.js` exists and the model zip remains included; verification: `grep -o 'vosk-browser-[^"]*\.js' dist/sw.js` returns at least one match.
- [x] 4.2 `cd app && E2E_BASE_URL=http://localhost:<port> npx playwright test e2e/offline.spec.js` against the preview build; verification: airplane-mode scenarios green, voice input starts in the offline case.

## 5. E2E regression start

- [x] 5.1 Write `app/e2e/startup.spec.js`: boot line before/after the first render, watchdog after a blocked module, error surface on a rejected `initApp`, status „Wird vorbereitet …“, no `vosk-browser`/model request on `/` with voice disabled; verification: `npx playwright test e2e/startup.spec.js` green.
- [x] 5.2 Check existing specs that wait for the first screen (`navigation.spec.js`, `offline.spec.js`, `deployment.spec.js`): the boot shell must not disturb any assertion; verification: the three specs green individually.

## 6. Gate

- [x] 6.1 `cd app && npm run build && npm run test:e2e && npm test` — build exit 0, E2E 0 failures (including `startup.spec.js`), Vitest green.
- [x] 6.2 `openspec validate startup-weight-and-boot --strict` successful; verification: exit 0.
