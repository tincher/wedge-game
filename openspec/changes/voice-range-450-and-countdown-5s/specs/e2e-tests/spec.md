# Delta: e2e-tests

## MODIFIED Requirements

### Requirement: E2E suite fully covers the hands-free flow

The E2E suite SHALL cover the complete session flow according to the archived change `hands-free-voice-input`: session start automatically switches into input mode (`awaiting-result`) and starts continuous listening; a value recognized by voice appears in the `confirming-countdown` state and is stored automatically after the countdown expires; manual numpad entries overwrite recognized voice values; "Beenden" is available in every session state and ends the session. No E2E test may expect the old push-to-talk UI (`#voice-input` button, explicit "Eingeben" click after session start, `confirming` state without countdown).

#### Scenario: All E2E tests run green
- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including the voice specs

#### Scenario: Session start lands directly in input mode
- **WHEN** the E2E test starts a session (create club, click "Session starten")
- **THEN** the numpad (`.numpad`) is visible without a further click and, with voice enabled, the status "Hört zu …" (`.voice-status`) is shown

#### Scenario: Voice value recognized and auto-confirmed without button press
- **WHEN** the voice mock delivers a transcript such as "dreiundsiebzig" and the session runs
- **THEN** the value 73 appears in the `confirming-countdown` state (`.confirm-value`, label "Erkannte Distanz", `.countdown`) and after the countdown expires (5 s) the shot is stored (header counts "1 Schläge") and the next target shown

#### Scenario: Manual input overwrites the voice value
- **WHEN** a voice value is shown in the countdown and the test taps numpad keys and clicks "Weiter"
- **THEN** the manual value is shown in the `confirming-countdown` state and stored after countdown/"Bestätigen"

#### Scenario: "Beenden" in every session state
- **WHEN** the test clicks "Beenden" (`#end-session`) in `awaiting-result` or `confirming-countdown`
- **THEN** the app switches into the session summary (stats view)

### Requirement: Deterministic voice/TTS mocks without external resources

The E2E suite SHALL fully mock the microphone, the ASR pipeline and the speech output, so that tests run offline, fast and deterministically: `window.__E2E_VOICE_MOCK__` skips model loading, `window.__e2eTranscribe` delivers the transcript (as a single value or a queue for several recognitions per session), `navigator.mediaDevices.getUserMedia` delivers a fake stream, `MediaRecorder` is mocked as a class with `start(timeslice)`/`requestData()`/`stop()` that periodically delivers growing audio chunks to `ondataavailable`, and `speechSynthesis`/`SpeechSynthesisUtterance` are mocked so that `speak()` fires `onend` immediately (so that TTS announcements do not delay the countdown beyond the watchdog). The `MediaRecorder` mock and the other mocks SHALL lie in a shared helper file (e.g. `app/e2e/helpers/voiceMocks.js`) and be imported by all voice specs.

#### Scenario: No network access in the voice test
- **WHEN** a voice E2E test runs
- **THEN** no ASR model is downloaded and no real microphone/TTS API is used (all accesses go through the installed mocks)

#### Scenario: Several speech recognitions per session
- **WHEN** the mock receives a transcript queue (e.g. ["dreiundsiebzig", "fünfundachtzig"])
- **THEN** every received audio chunk sequence delivers the next transcript of the queue, so that correction by voice during the countdown is testable

#### Scenario: TTS announcement does not block the countdown
- **WHEN** the app outputs a target announcement or value announcement via `speechSynthesis.speak()` in the test
- **THEN** the mock fires `onend` immediately, so that `isSpeaking` is reset and the countdown expires deterministically after 5 s (or per test configuration)

### Requirement: E2E suite stays maintainable and fast

The voice specs SHALL use shared setup helpers (create club, enable voice, start session), so that changes to the setup are maintained in only one place. The countdown duration (`CONFIRM_DELAY_MS`, 5000 ms) SHALL not be strained by long real waiting times in the tests – either the countdown is skipped via "Bestätigen" click or the waiting time is explicitly and generously timed out (Playwright default timeouts raised where necessary).

#### Scenario: Setup helpers maintained centrally
- **WHEN** the setup UI changes (e.g. new button text)
- **THEN** only the shared helper file has to be adjusted, not every spec individually

#### Scenario: Countdown tests are not flaky
- **WHEN** a test waits for the auto-confirmation after the countdown
- **THEN** it uses `expect(...).toHaveCount(..., { timeout: ... })` with sufficient buffer (countdown 5 s + TTS mock + rendering) and is stable in repeated runs

## ADDED Requirements

### Requirement: E2E suite covers the 450 voice range and 5-second countdown

The Playwright specs `app/e2e/setup-card.spec.js` and `app/e2e/voice-input.spec.js` SHALL prove voice input accepts a range up to 450 and rejects values above 450, and that the correction countdown lasts 5 seconds. They use `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `enableVoice`, `startSession`) and `app/e2e/helpers/settings.js` without real microphone, TTS or ASR model.

#### Scenario: All E2E tests run green via `npm run test:e2e`

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/setup-card.spec.js` and `app/e2e/voice-input.spec.js`

#### Scenario: Setup accepts a range of 450 with voice input

- **WHEN** `app/e2e/setup-card.spec.js` enables voice input, opens „Range anpassen“ and enters max 450
- **THEN** the hint reads values from 1 to 450, the session starts, and the stored session carries rangeMax 450

#### Scenario: Setup rejects a range above 450 with voice input

- **WHEN** the spec enters max 500 with voice input enabled and taps „Session starten“
- **THEN** `#range-error` names the limit 450, no numpad appears, the URL stays `/`, and no session is stored

#### Scenario: Recognized value waits out the 5-second countdown

- **WHEN** `app/e2e/voice-input.spec.js` voices "dreiundsiebzig" and the confirming countdown appears
- **THEN** `#confirm-countdown` reads „Wird in 5 Sekunden gespeichert …“, the shot count stays at 0 after 3.5 seconds, and after the countdown expires the header shows "1 Schläge" and the numpad is visible again
