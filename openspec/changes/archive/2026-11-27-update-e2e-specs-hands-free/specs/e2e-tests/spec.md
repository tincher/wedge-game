## Purpose

The Playwright E2E suite (`app/e2e/`) is the executable regression net for the PWA's offline-first hands-free session flow: it ensures that the flow specified in `voice-shot-entry` and `practice-session` (auto-listen after the target announcement, `confirming-countdown` with auto-confirmation, manual override, "Beenden" in all states) works in a real browser against the built bundle – without a real microphone, without TTS and without a downloaded ASR model.

## ADDED Requirements

### Requirement: E2E suite fully covers the hands-free flow

The E2E suite SHALL cover the complete session flow according to the archived change `hands-free-voice-input`: session start automatically switches to input mode (`awaiting-result`) and starts continuous listening; a value recognized by voice appears in the `confirming-countdown` state and is stored automatically when the countdown expires; manual numpad entries override recognized voice values; "Beenden" is available in every session state and ends the session. No E2E test may expect the old push-to-talk UI (`#voice-input` button, explicit "Eingeben" click after session start, `confirming` state without countdown).

#### Scenario: All E2E tests run green
- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including the voice specs

#### Scenario: Session start lands directly in input mode
- **WHEN** the E2E test starts a session (create club, click "Session starten")
- **THEN** without a further click the numpad (`.numpad`) is visible and, with voice enabled, the status "Hört zu …" (`.voice-status`) is shown

#### Scenario: Voice value recognized without button press and auto-confirmed
- **WHEN** the voice mock delivers a transcript such as "dreiundsiebzig" and the session is running
- **THEN** the value 73 appears in the `confirming-countdown` state (`.confirm-value`, label "Erkannte Distanz", `.countdown`) and after the countdown expires (3 s) the shot is stored (header counts "1 Schläge") and the next target is shown

#### Scenario: Manual entry overrides voice value
- **WHEN** a voice value is shown in the countdown and the test types numpad keys and clicks "Weiter"
- **THEN** the manual value is shown in the `confirming-countdown` state and stored after countdown/"Bestätigen"

#### Scenario: "Beenden" in every session state
- **WHEN** the test clicks "Beenden" (`#end-session`) in `awaiting-result` or `confirming-countdown`
- **THEN** the app switches to the session summary (stats view)

### Requirement: Deterministic voice/TTS mocks without external resources

The E2E suite SHALL fully mock the microphone, the ASR pipeline and the speech output so that tests run offline, fast and deterministically: `window.__E2E_VOICE_MOCK__` skips model loading, `window.__e2eTranscribe` delivers the transcript (as a single value or a queue for several recognitions per session), `navigator.mediaDevices.getUserMedia` delivers a fake stream, `MediaRecorder` is mocked as a class with `start(timeslice)`/`requestData()`/`stop()` that periodically delivers growing audio chunks to `ondataavailable`, and `speechSynthesis`/`SpeechSynthesisUtterance` are mocked so that `speak()` fires `onend` immediately (so that TTS announcements do not delay the countdown via the watchdog). The `MediaRecorder` mock and the other mocks SHALL live in a shared helper file (e.g. `app/e2e/helpers/voiceMocks.js`) and be imported by all voice specs.

#### Scenario: No network access in the voice test
- **WHEN** a voice E2E test runs
- **THEN** no ASR model is downloaded and no real microphone/TTS API is used (all access goes through the installed mocks)

#### Scenario: Several speech recognitions per session
- **WHEN** the mock receives a transcript queue (e.g. ["dreiundsiebzig", "fünfundachtzig"])
- **THEN** every received audio chunk sequence delivers the next transcript of the queue, so that correction by voice during the countdown is testable

#### Scenario: TTS announcement does not block the countdown
- **WHEN** the app outputs a target announcement or value announcement via `speechSynthesis.speak()` in the test
- **THEN** the mock fires `onend` immediately, so that `isSpeaking` is reset and the countdown expires deterministically after 3 s (or according to test configuration)

### Requirement: Voice-disabled fallback is E2E-tested

The E2E suite SHALL cover that with voice input disabled no listening starts, no voice status is shown and manual entry (numpad, ±, "Weiter", "Bestätigen"/countdown, "Beenden") works completely.

#### Scenario: Numpad flow without enabled voice
- **WHEN** voice input is disabled in the settings and the test starts a session
- **THEN** the numpad is visible, no `.voice-status` with "Hört zu" appears, and a numpad entry with "Weiter" lands in the `confirming-countdown` state and is stored

### Requirement: E2E suite remains maintainable and fast

The voice specs SHALL use shared setup helpers (create club, enable voice, start session) so that changes to the setup are maintained in only one place. The countdown duration (`CONFIRM_DELAY_MS`, 3000 ms) SHALL not be strained in the tests by long real wait times – either the countdown is skipped via the "Bestätigen" click or the wait time is explicitly and generously timed out (Playwright default timeouts raised where necessary).

#### Scenario: Setup helper maintained centrally
- **WHEN** the setup UI changes (e.g. a new button text)
- **THEN** only the shared helper file has to be adjusted, not every spec individually

#### Scenario: Countdown tests are not flaky
- **WHEN** a test waits for auto-confirmation after the countdown
- **THEN** it uses `expect(...).toHaveCount(..., { timeout: ... })` with sufficient buffer (countdown 3 s + TTS mock + rendering) and is stable over repeated runs
