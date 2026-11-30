## 1. Bounded model init and visible failure

- [x] 1.1 `app/src/voice/asr.js`: bound `vosk.createModel()` with a 20 s wait
      (`MODEL_INIT_TIMEOUT_MS`) and map a rejection without a reason to the
      actionable `MODEL_LOAD_FAILED_MESSAGE`. Verify: unit test with a
      `createModel` promise that never settles returns `success: false` instead
      of hanging.
- [x] 1.2 Word the failure so a user can act: it names the reload/update step
      and that the numpad keeps working, and contains no stack-trace or CSP
      internals. Verify: unit test asserts the text and forbids
      `EvalError`/`unsafe-eval`/`at …` fragments; settings renders it as
      `Fehler: …`.
- [x] 1.3 Surface the failure in the session: the capture error path already
      reaches `setError` and the error banner; with the bounded wait it now
      fires instead of staying pending. Verify: real-model spec on the current
      CSP shows the banner text in the console and the settings status.

## 2. Truthful voice state

- [x] 2.1 `app/src/voice/recorder.js`: `startStreamingRecording()` returns
      whether the recorder is actually recording (false on busy, denied mic,
      missing audio context or recorder).
- [x] 2.2 `app/src/voice/continuousCapture.js`: carry `onListening` and call it
      only after a successful recorder start (also after an interruption
      restart). Verify: unit tests show no `onListening` before the start
      promise resolves and none when it resolves `false`.
- [x] 2.3 `app/src/ui/appVoice.js` + `voiceStates.js`: set the new `STARTING`
      state while the runtime/model/microphone are prepared; switch to
      `LISTENING` from `onListening` only. Patch only the session voice line, so
      the countdown keeps its own text. Verify: session view test shows
      „Sprache wird gestartet …“ without `is-listening`; the deterministic E2E
      suite still sees „Hört zu …“ after the mocked recorder starts.

## 3. Partial transcript event shape

- [x] 3.1 `app/src/voice/streamingRecognizer.js`: forward the worker's real
      `detail.event === 'partialresult'` instead of `'partial'`.
- [x] 3.2 `app/src/voice/asr.test.js`: emit the real wire shape in the fake
      recognizer and assert it; add a test that the legacy `'partial'` shape is
      not forwarded. Verify: the updated test fails against the old filter.

## 4. Real-model E2E proof

- [x] 4.1 Add `app/e2e/fixtures/generate-dreiundsiebzig.sh` (espeak-ng +
      stdlib resampling) and the committed 16 kHz mono WAV with ~3 s of
      trailing silence.
- [x] 4.2 Add `app/e2e/voice-model.spec.js` and
      `app/playwright.voice-model.config.js`: production build via
      `vite preview`, mock only `getUserMedia`, `MediaRecorder`,
      `AudioContext.decodeAudioData` and `speechSynthesis`, no
      `__E2E_VOICE_MOCK__`. Verify: settings status „Bereit“, starting state
      observable while the mic is pending, `getUserMedia ≥ 1`, confirm value
      `73`.
- [x] 4.3 Exclude the spec from the default suite (`testIgnore`) and add
      `npm run test:e2e:voice-model` (builds first). Verify:
      `cd app && npm run test:e2e` green (193 passed, 7 skipped) and the
      opt-in run green against a policy that permits the worker (7.5 s).
- [x] 4.4 Demonstrate the failure on the current CSP: `EvalError … 'unsafe-eval'
      is not an allowed source of script`, then the app's actionable error,
      `0` `getUserMedia` calls. Capture the run in the change/report.
- [x] 4.5 The opt-in spec proves the root cause: with only the built
      `dist/index.html` adding `'unsafe-eval'` (source CSP untouched), the same
      spec passes and recognises „dreiundsiebzig“ as 73.

## 5. Specs

- [x] 5.1 Add the `e2e-tests` delta spec naming `app/e2e/voice-model.spec.js`,
      `app/e2e/helpers/voiceMocks.js` and the WHEN/THEN scenarios.
- [x] 5.2 Add the `voice-shot-entry` delta: bounded/visible failure, truthful
      state, `partialresult` wire shape.
- [x] 5.3 Add the `untrusted-content-rendering` delta that replaces the false
      „voice input is unaffected“ statement with the constraint the recognizer
      actually needs, worded for both CSP options.

## 6. Open: CSP decision

- [ ] 6.1 Finalise `app/index.html` according to the user's decision (loosen
      `script-src` with `'unsafe-eval'`, or host the worker same-origin with its
      own policy) and rerun `cd app && npm run test:e2e:voice-model` against the
      unpatched production build. Blocked on the decision; the source CSP line
      is intentionally untouched by this change.
- [ ] 6.2 Remove the temporary `'unsafe-eval'` build patch from any local
      verification run (never committed; `dist/` is gitignored) and confirm the
      committed source still reproduces the visible error until 6.1 lands.

## 7. Acceptance

- [x] 7.1 `cd app && npm test` green (553 tests).
- [x] 7.2 `cd app && npm run test:e2e` green (193 passed, 7 skipped, 0
      failures) and the real-model spec excluded.
- [ ] 7.3 On the iPhone with the decided CSP: the permission prompt appears,
      „Hört zu …“ is only shown once recording, and a spoken „dreiundsiebzig“
      becomes 73. Needs the user's device.
