# Proposal

## Why

The change `hands-free-voice-input` (archived under `openspec/changes/archive/2026-11-06-hands-free-voice-input/`) switched voice input from push-to-talk to continuous, hands-free listening: auto-listen after the target announcement, `confirming-countdown` state with 3-second auto-confirmation, manual entry overrides speech, "Beenden" in all states. The Playwright E2E suite in `app/e2e/` was not adapted: 8 of 14 tests fail because they still expect the old UI (`#voice-input` button, click on "Eingeben" after session start, `confirming` instead of `confirming-countdown` state). The new flow is currently covered only by unit tests – the E2E suite as regression protection for the hands-free flow on the iPhone is missing.

## What Changes

- **Only test code is changed** – no production code (`app/src/`) is touched.
- The affected specs (`voice-input.spec.js`, `voice-session.spec.js`, `session-flow.spec.js`, `session-input.spec.js`) are switched to the new hands-free flow: session start lands directly in input mode (`awaiting-result`, numpad visible, listening active), a recognized voice value appears in the `confirming-countdown` state (`.confirm-value`, label "Erkannte Distanz", `.countdown`), auto-confirmation after 3 s or manual "Bestätigen", "Beenden" in every state.
- The voice mock helper function (`installVoiceMocks`) is moved into a shared file (e.g. `app/e2e/helpers/voiceMocks.js`) and extended for streaming operation: `MediaRecorder` mock with `start(timeslice)`/`requestData()`, growing audio chunks, `speechSynthesis`/`SpeechSynthesisUtterance` mock so that TTS announcements end immediately in the test and the countdown runs deterministically. `window.__e2eTranscribe` should support a transcript queue so that several speech recognitions per session can be simulated.
- New/updated E2E scenarios: auto-listen after session start, speech recognized without button press and auto-confirmed after countdown, correction by voice during the countdown, manual entry overrides voice value, "Beenden" during the countdown, voice disabled (no listening, numpad works).
- Acceptance: `cd app && npm run test:e2e` runs fully green (14/14 or correspondingly more tests).

## Capabilities

### New Capabilities

- `e2e-tests`: The Playwright E2E suite as its own test artifact: it SHALL test the hands-free session flow (auto-listen, `confirming-countdown`, auto-confirmation, manual override, ending in all states) reproducibly and without a real microphone/TTS model, with a defined mocking strategy for MediaRecorder/ASR/speechSynthesis.

### Modified Capabilities

- (none – the product behavior does not change; `voice-shot-entry` and `practice-session` remain as archived)

## Impact

- `app/e2e/voice-input.spec.js`, `app/e2e/voice-session.spec.js`, `app/e2e/session-flow.spec.js`, `app/e2e/session-input.spec.js`: switch to the new flow.
- New: `app/e2e/helpers/` (or similar) with the shared voice mock helper, imported by all voice specs.
- `app/playwright.config.js`: possibly only small adjustments (e.g. timeout for countdown tests); `webServer` on `vite preview` remains.
- No production code, no server change, no new dependencies.
