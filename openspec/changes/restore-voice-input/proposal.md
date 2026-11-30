## Why

Voice input is silent on the user's iPhone: the target announcement still plays,
the microphone permission prompt never appears, no error is shown, and the
session line claims „Hört zu …“. On a production build the recognizer worker
dies during init because the document CSP (`script-src 'self'
'wasm-unsafe-eval'`) does not allow the `new Function` that vosk-browser's
`blob:` worker needs. vosk-browser only waits for that worker's `load` message
and ignores `error`, so `createModel()` never settles; `ensureModelLoaded()` is
awaited before `getUserMedia`, so the microphone is never opened.

Two defects made this invisible, and one made the suite unable to catch it:

- the model load had no bound, so a dead worker looked like loading forever;
- the session claimed `LISTENING` before anything was listening;
- partial transcripts never arrived because the bridge filtered
  `detail.event === 'partial'` while the worker emits `partialresult`; the unit
  test encoded the same wrong shape;
- the E2E suite mocks the whole voice stack (including model loading), so the
  real recognizer was never exercised.

The CSP was deliberately left open while the user decided between loosening the
document policy and hosting the worker same-origin with its own policy. The
decision is document-level `'unsafe-eval'`: it is one reversible directive in
the policy that is already shipped in the built image, it needs no change to the
vendored `vosk-browser` bundle (the blob worker is built inside it), and it is
what the opt-in real-model spec proved green. `'unsafe-inline'` stays forbidden
and `object-src` stays `'none'`, so stored or synced text still cannot inject
script; the render-boundary escaping remains the primary defence, and the
widened directive only changes what already-injected code could do.

## What Changes

- **Document policy permits the recognizer worker**: `app/index.html` adds
  `'unsafe-eval'` to `script-src` next to `'wasm-unsafe-eval'`. Every other
  directive stays as it was (`'unsafe-inline'` absent, `object-src 'none'`,
  `base-uri 'self'`, `worker-src 'self' blob:`). This is a deliberate,
  reversible trade-off, documented in the comment next to the meta tag and in
  the `untrusted-content-rendering` delta, so it is not "tightened" back into
  silent deafness.
- **Policy guard test**: `app/src/csp.test.js` reads `app/index.html` and fails
  when `script-src` loses either eval source or gains `'unsafe-inline'` or a
  remote/wildcard source. It runs with `npm test`, unlike the slow real-model
  proof.
- **Bounded model initialisation**: the wait for the Vosk worker is limited
  (20 s). A worker that never answers becomes an error instead of a pending
  promise.
- **Actionable failure instead of deafness**: the error names what the user can
  do (reload/update) and that the numpad still works; it reaches the settings
  voice status and the session error banner, never a stack trace.
- **Truthful voice state**: the session shows a starting state while runtime,
  model and microphone are prepared and only claims „Hört zu …“ after the
  recorder actually runs. A denied microphone or a failed start never claims to
  listen.
- **Partial transcripts**: the streaming bridge forwards the worker's real
  `partialresult` event; the unit test asserts the real wire shape and rejects
  the wrong one that shipped.
- **Real-model E2E proof**: an opt-in Playwright spec builds and serves the
  production bundle, mocks only the device side (`getUserMedia`,
  `MediaRecorder`, `AudioContext.decodeAudioData`, `speechSynthesis`), replays
  a committed espeak-ng recording of „dreiundsiebzig“ and asserts the real Vosk
  worker turns it into the confirm value 73. It is excluded from
  `npm run test:e2e` and reachable via `npm run test:e2e:voice-model`; it now
  passes against the committed `index.html` with no `dist/` patch.

## Capabilities

### New Capabilities

- `e2e-tests`: Opt-in coverage that proves the real recognizer pipeline end to
  end, complementing the deterministic mocks of the fast suite (see
  `specs/e2e-tests/spec.md`).

### Modified Capabilities

- `voice-shot-entry`: Bounded model load with a visible, actionable error;
  voice state that only claims to listen when the recorder runs; partial
  transcripts consumed from the worker's `partialresult` event.
- `untrusted-content-rendering`: the CSP requirement records the chosen option
  – `script-src` carries both `'wasm-unsafe-eval'` and `'unsafe-eval'` so the
  blob-hosted recognizer worker can run – with the reason, the residual risk
  and a unit test that fails if the pair is removed.

## Impact

- **`app/index.html`**: `script-src` gains `'unsafe-eval'`; the comment next to
  the meta tag states why. Reversible: reverting the directive is one line and
  restores the previous (voice-broken) policy.
- **`app/src/csp.test.js`**: new guard test for the `script-src` directive.
- **`app/src/voice/asr.js`**: bounded worker wait, user-facing message,
  rejection without a reason mapped to that message.
- **`app/src/voice/continuousCapture.js`, `recorder.js`, `voiceRuntime.js`
  (pass-through), `voiceInput.js`, `voiceStates.js`**: `startStreamingRecording`
  reports whether the recorder runs; the capture reports `onListening`; new
  `STARTING` state.
- **`app/src/ui/appVoice.js`, `appInPlaceUpdates.js`, `app.js`**: starting state,
  listening only after the recorder, voice-line-only in-place patch.
- **`app/src/voice/streamingRecognizer.js`**: `partialresult` wire shape.
- **`app/e2e/voice-model.spec.js`, `app/playwright.voice-model.config.js`,
  `app/e2e/helpers/voiceFixture.js`, `app/e2e/fixtures/*`,
  `app/playwright.config.js`, `app/package.json`**: opt-in real-model suite,
  fixture and scripts.
- **Residual risk**: `'unsafe-eval'` allows runtime evaluation of strings, so an
  XSS that already got script into the page could evaluate generated code.
  Nothing in the policy is relaxed beyond that, and synced or stored text still
  cannot become script.
- **Abandoned alternative**: hosting the recognizer worker same-origin with a
  policy of its own would keep `'unsafe-eval'` off the document. It is recorded
  as a possible future tightening, not as a task of this change: it requires
  replacing or patching the vendored `vosk-browser` blob worker, and it must
  keep `app/e2e/voice-model.spec.js` green before the directive is removed.
- **Not affected**: server, sync, storage, manual entry, the deterministic E2E
  mocks.
