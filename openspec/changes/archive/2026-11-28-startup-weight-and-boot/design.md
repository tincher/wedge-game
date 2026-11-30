## Context

`app/index.html` delivers only `<main id="app">` plus `<noscript>`; something becomes visible only when `initApp` renders after `loadData()`, `closeStaleSessionsSafely()`, `countPendingRecords()` and `router.start()`. `main.js` registers the service worker and catches only rejected `initApp` promises, not a failed module load. `app/src/ui/app.js` imports `voiceInput.js` statically, which pulls in `vosk-browser` statically via `asr.js` (dev: 13,2 MB). The build precaches `**/*.js` with `maximumFileSizeToCacheInBytes: 48 MiB` and `inlineWorkboxRuntime` – separate chunks are therefore precache-capable.

`app/index.html` is the only file delivered identically in dev, preview and image; `public/` is copied unchanged to `dist/`.

## Goals / Non-Goals

**Goals:**
- An honest statement on the screen from the first byte; no empty dark screen.
- A start that does not lie "loading" after 10 s but offers a retry action.
- The setup route does not load the voice stack; voice input stays offline and gesture-safe.

**Non-Goals:**
- No code splitting of the remaining views, no router rebuild, no SSR.
- No intervention in model download, sync, statistics or the session view.
- No change to the Workbox strategy or precache scope (only verification that dynamic chunks are included).

## Decisions

### 1. Static boot shell + separate watchdog script

`index.html` contains in `#app`:

```html
<div id="boot" role="status" aria-live="polite">
  <p id="boot-text">Wird geladen …</p>
  <button id="boot-retry" type="button" hidden>Erneut laden</button>
</div>
```

`app/public/boot.js` (classic, `defer`, no imports) starts a 10-s timer and checks `window.__wedgeBooted`. If the flag is not set, it sets `#boot-text` to „Die App konnte nicht geladen werden.“, reveals `#boot-retry` and calls `location.reload()` on click. `main.js` sets `window.__wedgeBooted = true` and dispatches `wedge:booted` after the first successful render; `boot.js` then clears the timer.

- **Why not inline:** The CSP forbids inline scripts; a separate `public/` script bypasses that and survives without bundling.
- **Why not only `main.js`:** Precisely the case "module does not load" is the one `main.js` cannot handle.
- **Alternative rejected:** endless spinner – lies on a broken deploy and leaves the user without an action.

### 2. Error surface instead of raw error text

In the catch, `main.js` renders a `<section class="boot-error">` with a heading, `err.message` as a text node and a „Erneut laden“ button. (The text node is at the same time the requirement from `untrusted-content-rendering`; this change builds on the `textContent` path introduced there and may only be implemented after or together with it.)

- **Why:** A bare `<p class="error">` without an action is a dead end; the surface uses the existing error color and the watchdog's retry.

### 3. Voice stack: two cuts instead of one

1. `app/src/voice/asr.js`: `import { createModel } from 'vosk-browser'` becomes a memoized `const voskPromise = import('vosk-browser')`, awaited in `loadAsrModel()`. This means the import of `voiceInput.js` no longer pulls the 13-MB bundle either.
2. `app/src/ui/app.js` loads `voiceInput.js` only dynamically via a small facade `app/src/voice/voiceRuntime.js` (`loadVoiceRuntime()`, memoized). The tiny constants used everywhere (`VOICE_STATES`, `getVoiceStateLabel`) move to `app/src/voice/voiceStates.js` and stay statically imported, as do `DEFAULT_MODEL`/`ASR_MODELS` (to `asrModels.js` or into `voiceStates.js`).

Pre-warming: if `settings.voiceEnabled` is true at app start, `initApp` calls `loadVoiceRuntime()` without await. `startVoiceCaptureIfEnabled` becomes internally async (fire-and-forget with a `state.voiceStarting` guard): the announcement runs first, then the module is awaited and the recording started. `stopContinuousVoiceCapture` becomes a no-op if the module was never loaded; `isContinuousVoiceCaptureActive` then returns false.

- **Why two cuts:** Cut 1 alone already removes the weight in the default state (voice off), cut 2 additionally avoids loading `voiceInput.js` when voice is never used. Cut 1 is the mandatory part, cut 2 the optional extra with a clear boundary.
- **Alternative rejected:** only delay the model download (already the case) – does not solve the 13-MB problem.

### 4. Gesture order stays unchanged

`handleStartSession` speaks first (`announceTarget`) and does not wait for an import. Only after the announcement and after creating the session does the recording start; there an `await loadVoiceRuntime()` is allowed because the gesture has already been consumed and the recording begins after TTS anyway (iOS audio conflict, see `announceWhileMuted`).

- **Why:** An `await import()` before `speechSynthesis.speak()` can lose the iOS gesture and mute the announcement.

### 5. Precache unchanged, but checked

The existing `globPatterns` (`**/*.{js,…}`) and the 48-MiB limit cover the dynamic chunk. The change adds no Workbox rule but verifies in the build that `dist/sw.js` lists the `vosk-browser-*.js` chunk, and runs `offline.spec.js` as a gate.

## Risks / Trade-offs

- **Dynamic import loses the iOS gesture** → the announcement stays before every `await`; the test `voice-session.spec.js` and a manual iPhone run check the order.
- **The Vosk chunk does not land in the precache** → the build task checks `dist/sw.js` for the chunk name; `offline.spec.js` (airplane mode) remains the gate.
- **Chunk name/hash changes per build** → the check searches for the prefix `vosk-browser-` and a `.js` ending, not for a fixed hash.
- **`boot.js` is blocked by the CSP** → it lives under `self` and is a classic script without inline code; the startup spec checks that it executes (retry visible).
- **Two changes touch `main.js`** (`escape-untrusted-strings` and this one)** → the escaping change is implemented first; this one builds on `textContent`. If the order is reversed, the text node is still correct, only the shared helper is missing.
- **Vitest mocks for `vosk-browser`** → `vi.mock('vosk-browser')` also applies to dynamic import; the existing `asr.test.js` cases stay green unchanged.

## Migration Plan

No data migration. Roll out with the next build; rollback is a revert of `index.html`, `boot.js` and the import changeover. Offline behavior does not change as long as the precache check is green.

## Open Questions

None. The 10-s wait is a design value and is recorded in the spec as „etwa 10 s“; it may be fine-tuned without a spec change.
