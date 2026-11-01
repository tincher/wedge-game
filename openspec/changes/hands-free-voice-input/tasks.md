# Tasks

## 1. Voice Streaming Foundation

- [x] 1.1 Extend `app/src/voice/recorder.js` with `startStreamingRecording({ onChunk, onError })` that emits audio chunks while recording. Verify via unit tests that chunks arrive and the stream stops cleanly.
- [x] 1.2 Extend `app/src/voice/asr.js` with a streaming recognizer that accepts chunks and emits `partialresult`/`result` events. Verify with tests that partial and final results are produced.
- [x] 1.3 Add `startContinuousVoiceCapture`/`stopContinuousVoiceCapture` in `app/src/voice/voiceInput.js` that wires streaming recorder to streaming ASR and emits `onPartialResult`, `onResult`, `onError`. Verify with mocked recorder + ASR.

## 2. State Machine & App Logic

- [x] 2.1 Add `confirming-countdown` state to `app/src/state/sessionMachine.js` with transitions for voice input, manual input, timeout, correction, and end session. Verify with unit tests.
- [x] 2.2 Implement 3-second auto-confirm countdown in `app/src/ui/app.js`, including reset on new voice or manual input. Verify by observing state transitions in tests.
- [x] 2.3 Add TTS-speaking guard so ASR results during TTS are ignored. Verify with a unit test that simulates an utterance event and a voice result.
- [x] 2.4 Implement confirmation tone using Web Audio API in `app/src/ui/app.js`. Verify by checking oscillator playback in a unit test or manual browser check.

## 3. Session Flow UI

- [x] 3.1 Update `app/src/ui/sessionView.js` to auto-activate voice listening in `awaiting-result` and show countdown/recognized value. Verify by rendering the view with mocked props.
- [x] 3.2 Keep manual input (numpad, ±, "Eingeben" button) functional and ensure it overrides voice values. Verify with interaction tests.
- [x] 3.3 Add "Beenden" button to all session states and ensure it stops voice capture. Verify with session machine tests and UI tests.

## 4. Post-Session Editing

- [x] 4.1 Add `updateShot(id, updates)` to `app/src/repos/shotsRepo.js` and corresponding IndexedDB helper. Verify with repository tests.
- [x] 4.2 Update `app/src/ui/statsView.js` with edit/delete controls for each shot and live stat recalculation. Verify by rendering and interacting with the view in tests.
- [x] 4.3 Wire edit/delete handlers in `app/src/ui/app.js` and refresh stats after changes. Verify end-to-end via unit tests.

## 5. Integration & Verification

- [x] 5.1 Run `cd app && npm test` and ensure all unit tests pass.
- [ ] 5.2 Run `cd app && npm run build` and ensure the production build succeeds.
- [ ] 5.3 Run `cd app && npm run test:e2e` (or manual browser test) to verify the hands-free flow on a device/simulator.
- [x] 5.4 Run `openspec validate --change "hands-free-voice-input"` and ensure the change validates.

## Workflow follow-up

- Archive the change after implementation and review are complete.
