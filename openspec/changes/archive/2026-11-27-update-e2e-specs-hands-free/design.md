# Design

## Context

The archived change `hands-free-voice-input` fundamentally changed the session flow (see `proposal.md` – Why and `openspec/changes/archive/2026-11-06-hands-free-voice-input/design.md`):

- `handleStartSession` in `app/src/ui/app.js` goes **immediately** into `awaiting-result` via `beginInput` after session start and starts `startVoiceCaptureIfEnabled()` – there is no more "Eingeben" click in the voice flow (the `#begin-input` button still exists in the `announcing` state as a manual entry, but is no longer needed after session start).
- Every recognized or manual value lands in the state `confirming-countdown` (`app/src/state/sessionMachine.js`), rendered in `app/src/ui/sessionView.js` with `.confirm-label` "Erkannte Distanz", `.confirm-value`, `.countdown` ("Wird in N Sekunde(n) gespeichert …" or "Ansage läuft …"), buttons `#confirm-shot` ("Bestätigen") and `#correct-shot` ("Korrigieren").
- The countdown runs in `app.js` with `CONFIRM_DELAY_MS = 3000` (setTimeout) plus a 250-ms interval for rendering; it starts only **after** the TTS announcement of the value (`startCountdownAfterAnnouncement`) so that long numbers are not cut off.
- "Beenden" (`#end-session`) is rendered in **all** session states (announcing, awaiting-result, confirming-countdown, confirming, session-ended).
- The old push-to-talk button `#voice-input` no longer exists; `startVoiceCapture`/`stopVoiceCapture` (one-shot) still exist in `voiceInput.js`, but are no longer used by the UI.

ACTUAL state of the E2E suite (`app/e2e/`, Playwright against `vite preview` on port 4173, project `chromium`):

- `voice-input.spec.js` (4 tests) and `voice-session.spec.js` (2 tests) expect `#voice-input`, click "Eingeben" after session start and expect the `confirming` state (label "Eingegebene Distanz") after recording – all obsolete.
- `session-flow.spec.js` test 1 ("full session flow") clicks "Eingeben" → "Weiter" → "Bestätigen" per shot; according to the new flow "Weiter" lands directly in `confirming-countdown`, and "Bestätigen" still works there, but the "Eingeben" click is superfluous after session start (state is already `awaiting-result`).
- `session-input.spec.js` clicks "Eingeben" after session start – in the new flow the state is already `awaiting-result`, the click on `#begin-input` no longer exists there (the button exists only in `announcing`).
- `settings.spec.js`, `offline.spec.js`, `clubs.spec.js`, `voice-settings.spec.js` are not affected by the flow change (voice-settings only tests the toggle + persistence).

Existing mock hooks in production code (deliberately added for E2E, see `voiceInput.js`): `window.__E2E_VOICE_MOCK__ = true` skips model download and `prepareVoiceModel`; `window.__e2eTranscribe(audioData, sampleRate)` replaces the ASR. The **streaming path** (`startContinuousVoiceCapture` → `startStreamingRecording`) calls `__e2eTranscribe` **per audio chunk** in mock mode and evaluates each result individually – the existing mock strategy "one transcript for the whole test" is no longer sufficient for that.

## Goals / Non-Goals

**Goals:**
- All E2E tests green against the new hands-free flow, without changing production code.
- Deterministic, fast, offline-runnable voice tests (no model download, no real mic, no real TTS).
- Reusable mock/setup helpers so that future flow changes are maintained in only one place.

**Non-Goals:**
- No changes to `app/src/**` (production code), to the server or to `playwright.config.js` (except when strictly necessary, e.g. timeout).
- No test of the real Vosk model or real TTS output – unit tests and the device-test log exist for that.
- No new test framework; Playwright remains.

## Decisions

### 1. Shared helper file instead of copy-paste

`installVoiceMocks` from `voice-input.spec.js` is moved to `app/e2e/helpers/voiceMocks.js` and exports:

- `installVoiceMocks(page, transcripts)` – installs via `page.addInitScript` **before** every page load: `__E2E_VOICE_MOCK__`, `__e2eTranscribe` (from a queue: the next transcript per call, afterwards repeat the last one or empty), fake `getUserMedia` stream, `MediaRecorder` mock, `AudioContext`/`OfflineAudioContext` mock, **`speechSynthesis` mock**.
- `addClub(page, { name, min, max })`, `enableVoice(page)`, `startSession(page)` – reusable setup steps (create club, set voice toggle, back, "Session starten").

**Alternative:** duplicate mocks per spec. Rejected – the 4 affected specs need identical setup; drift would be pre-programmed.

### 2. MediaRecorder mock for the streaming path

In streaming mode `recorder.js` calls `recorder.start(intervalMs)` (500 ms) and in the `setInterval` `recorder.requestData()`; `processStreaming()` decodes the accumulated blobs and emits growing chunks. The mock must therefore:

- accept `start(timeslice)` and set `state = 'recording'`,
- trigger an `ondataavailable` event with a blob on `requestData()`,
- fire `stop()` → `onstop` (with `streamingStopRequested` semantics: the mock fires `ondataavailable` + `onstop`, the app treats this as an intentional stop),
- deliver a growing buffer to `AudioContext.decodeAudioData` (e.g. length = number of previous requestData calls × 8000 samples) so that `processStreaming` actually emits chunks.

Each emitted chunk calls `__e2eTranscribe`; for a plausible value (via `extractDistance` with the session range) `onResult` fires → `confirming-countdown`. So that a single "speech act" is simulated, the transcript queue delivers e.g. `['', '', 'dreiundsiebzig', '']` – empty transcripts are discarded, the third chunk delivers the value. Simpler: `__e2eTranscribe` returns the next **non-empty** transcript only after N empty chunks (configurable), or the queue is consumed per chunk and tests set it accordingly. Design decision for the implementation: queue per chunk, tests create sequences.

**Alternative:** simulate a single long chunk. Rejected – `processStreaming` only emits *growing* deltas, a one-off blob would deliver nothing after the first chunk.

### 3. speechSynthesis mock: immediate `onend`

Without a mock, `speak()` in `app.js` never triggers `onend` (Chromium without voices sometimes never fires events) and the watchdog (`SPEAK_WATCHDOG_MS = 3500`, re-armed while `speaking`) as well as the hard cap (15 s) delay every test massively. The mock:

```js
window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text } }
window.speechSynthesis = {
  speaking: false, pending: false,
  getVoices: () => [],
  cancel: () => {},
  speak: (u) => { queueMicrotask(() => u.onend?.()) },
}
```

With that every announcement ends immediately, `isSpeaking` becomes false, `announceWhileMuted` restarts the mic and `startCountdownAfterAnnouncement` starts the 5-s countdown deterministically.

**Alternative:** shorten the countdown duration via test hook (e.g. `window.__E2E_CONFIRM_DELAY_MS__`). Rejected – that would change production code only for tests (violates "no production code changes"); instead tests wait with Playwright timeouts (see Decision 5).

### 4. TTS feedback tone (`playConfirmationTone`) in the mock

`AudioContext` is already mocked; the mock additionally needs `createOscillator`/`createGain` with `connect`, `start`, `stop`, `gain.setValueAtTime`/`exponentialRampToValueAtTime`, `currentTime` and `resume` so that `playConfirmationTone()` does not crash. (They are missing in the current mock from `voice-input.spec.js` – after auto-confirm the tone code would run against the incomplete mock.)

### 5. Handling the 3-second countdown in tests

`CONFIRM_DELAY_MS = 3000` in `app.js`. Three strategies, depending on the scenario:

- **Testing auto-confirmation:** wait explicitly – `await expect(...).toContainText('1 Schläge', { timeout: 15000 })`. Enough buffer for 3 s countdown + TTS mock + render interval (250 ms).
- **Testing manual confirmation:** click `#confirm-shot` ("Bestätigen") – `handleConfirmShot` clears the countdown and confirms immediately. Fast and deterministic.
- **Testing correction:** click `#correct-shot` ("Korrigieren") → back to `awaiting-result`, or new voice input/new numpad value → countdown restarts.

Playwright default expect timeout (5 s) is too tight for auto-confirm → increase `timeout` explicitly in the affected assertions (e.g. 15000 ms).

### 6. Mapping old → new per spec

- `voice-input.spec.js`:
  - "recognizes spoken distance and saves shot only after confirm" → start session (voice on) lands directly in `awaiting-result` with `.voice-status` "Hört zu …"; mock delivers "dreiundsiebzig"; after chunk processing `.confirm-value` 73 appears with label "Erkannte Distanz" and `.countdown`; before countdown end "0 Schläge"; click "Bestätigen" (or wait 15 s for auto-confirm) → "1 Schläge".
  - "unrecognized speech shows error" → mock delivers nonsense; in the streaming path (`onResult` only on a plausible value) there is **no** error banner for implausible transcripts any more – instead the app stays in `awaiting-result` with "Hört zu …". Test is adjusted: numpad remains visible, manual entry works. (In streaming mode `onError` is only intended for real recording/ASR errors.)
  - "mic button hidden when voice disabled" → without voice toggle: after session start `awaiting-result`, `.numpad` visible, **no** `.voice-status` with "Hört zu". (There is no mic button any more – the assertion is changed to "no voice status / no listening".)
  - "voice toggle persists after reload" → unchanged (only settings persistence), use the helper if applicable.
- `voice-session.spec.js`:
  - "voice input button appears when voice is enabled" → rename/rewrite: after session start (voice on) `.voice-status` with "Hört zu …" is visible (auto-listen without a click).
  - "hidden when disabled" → `.voice-status` "Hört zu" not visible; numpad there.
- `session-flow.spec.js` test 1: remove "Eingeben" clicks after session start (state is already `awaiting-result`); per shot: numpad → "Weiter" → now `confirming-countdown` (label "Erkannte Distanz") → "Bestätigen" (faster than waiting 3 s). **Note when applying:** The undo button (`#undo-shot`) is rendered only in the transient `announcing` state, which never becomes visible in the hands-free flow (start and confirm transition directly to `awaiting-result`) – thus "Rückgängig" is not reachable in the UI. The test therefore ends with 2 shots in the stats view; shot correction/deletion is unit-tested in the stats view. (By user decision; product gap deliberately not fixed with product code.)
- `session-input.spec.js`: remove the "Eingeben" click; directly after session start `.input-display` is pre-filled with the target distance, numpad replaces it, ± works.
- `settings.spec.js`, `offline.spec.js`, `clubs.spec.js`, `voice-settings.spec.js`: check whether they click "Eingeben" after session start (offline.spec.js not, settings/clubs not) – probably unchanged.

### 7. Test hooks: none new needed in production code

All necessary hooks already exist (`__E2E_VOICE_MOCK__`, `__e2eTranscribe`, `__lastRecognition`, `__lastPartialTranscript`). The extension is limited to the **mock side** (queue, MediaRecorder streaming behavior, speechSynthesis). If it turns out during implementation that e.g. the chunk rate is hardcoded and makes tests flaky, an optional `window.__E2E_CHUNK_MS__` hook is conceivable – **but** that would be production code; only with explicit approval, otherwise prefer Playwright-side control (wait longer, wait through several requestData cycles).

## Risks / Trade-offs

- **[Flakiness through timing]** Countdown (3 s) + 250-ms render interval + chunk intervals (500 ms) add up → Mitigation: generous Playwright timeouts (15 s) on auto-confirm assertions; manual "Bestätigen" clicks where the countdown is not to be tested itself.
- **[Mock drift from the real recorder]** The MediaRecorder mock can deviate from real behavior (e.g. `requestData` without data). → Mitigation: the mock mirrors the calls actually used in `recorder.js` (`start(timeslice)`, `requestData()`, `stop()`, `ondataavailable`, `onstop`, `onerror`, `state`).
- **[Chromium speechSynthesis real vs. mock]** Without a mock Chromium sometimes never fires `onend` → Mitigation: always install the mock in voice specs (also for non-voice flows that trigger TTS – session start does announce the target! **Important:** `handleStartSession` calls `announceTarget` – without a speechSynthesis mock every session start hangs on the watchdog (3.5 s) or hard cap (15 s). Therefore install the mock in **all** specs that start a session, or globally via `test.beforeEach`/`use` in a shared setup file.)
- **[Empty transcripts in the streaming mock]** `__e2eTranscribe` is called per chunk; a test with a fixed single transcript would deliver the same value for every chunk → the value is "recognized" multiple times (countdown reset). → Mitigation: queue that delivers empty strings after the last entry.
- **[`fullyParallel: true` + shared IndexedDB]** Every test gets its own browser context (Playwright isolation) – no shared-state problem.

## Migration Plan

- Pure test change; no rollout needed. Order: helper file → `voice-session.spec.js` → `voice-input.spec.js` → `session-flow.spec.js` → `session-input.spec.js` → full run `npm run test:e2e` green → `npm test` (unit tests) as smoke check → `openspec validate`.
- Rollback: tests are versioned; on regression of individual specs these can temporarily be marked with `test.skip` without blocking the rest of the suite (only as an emergency solution, not as the final state).

## Open Questions

- Should auto-confirmation after 3 s really be waited through in at least one E2E test (slower, but real regression protection for `confirming-countdown` → auto-save), or is a "Bestätigen" click + unit test sufficient? **Recommendation:** at least one test waits out the countdown (with a 15-s timeout) – decided: yes, in `voice-input.spec.js`.
- Empty-transcript behavior of the queue after consumption: empty strings (value is not triggered again) – confirmed, matches `extractDistance('') === null`.
