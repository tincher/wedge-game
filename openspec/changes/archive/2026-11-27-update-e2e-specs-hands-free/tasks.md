# Tasks

## 1. Shared E2E Helper with Voice/TTS Mocks

- [x] 1.1 Create file `app/e2e/helpers/voiceMocks.js` with exports `installVoiceMocks(page, transcripts)`, `addClub(page, { name, min, max })`, `enableVoice(page)` and `startSession(page)`. Mock content: `window.__E2E_VOICE_MOCK__ = true`, `window.__e2eTranscribe` as a transcript queue (next entry per call, afterwards `''`), fake `getUserMedia` stream, `MediaRecorder` mock with `start(timeslice)`/`requestData()`/`stop()` and `state`, `AudioContext` mock incl. `createOscillator`/`createGain`/`currentTime`/`resume` (for `playConfirmationTone`) and `decodeAudioData` with growing buffer, `OfflineAudioContext` mock, `speechSynthesis`/`SpeechSynthesisUtterance` mock that fires `onend` immediately on `speak()`. Verify: `node --check` or import loadable in vitest; the first importing spec runs.
- [x] 1.2 Build in the `speechSynthesis` mock so that **every** spec that starts a session installs it (session start calls `announceTarget` – without the mock the start hangs on the 3.5-s watchdog/15-s hard cap). Verify: session start in a test without voice toggle takes < 2 s until `awaiting-result` is visible.

## 2. Switch voice-session.spec.js

- [x] 2.1 Rewrite test "voice input button appears when voice is enabled": create club, enable voice, start session → without a further click `.voice-status` with "Hört zu …" visible (auto-listen). Verify: `npx playwright test e2e/voice-session.spec.js` green.
- [x] 2.2 Adapt test "hidden when voice is disabled": after session start `.numpad` is visible and `.voice-status` shows no "Hört zu". Verify: same run green.

## 3. Switch voice-input.spec.js

- [x] 3.1 Test "recognizes spoken distance …" to the new flow: session start with voice mock (queue with "dreiundsiebzig") lands directly in `awaiting-result` ("Hört zu …"); after chunk processing `.confirm-value` = 73, `.confirm-label` = "Erkannte Distanz", `.countdown` visible; before countdown end header "0 Schläge"; then click "Bestätigen" (`#confirm-shot`) → "1 Schläge" and `.target-display`/new target or `awaiting-result`. Verify: spec green.
- [x] 3.2 Wait out the auto-confirmation by countdown in one test: after recognition 73 with `await expect(header).toContainText('1 Schläge', { timeout: 15000 })` wait for the automatic storage after 3 s. Verify: spec green and stable over 3 consecutive runs (`npx playwright test e2e/voice-input.spec.js --repeat-each=3`).
- [x] 3.3 Test "unrecognized speech": mock delivers nonsense → app stays in `awaiting-result` ("Hört zu …"), `.numpad` visible; manual entry 80 + "Weiter" → `confirming-countdown` with `.confirm-value` 80. Verify: spec green.
- [x] 3.4 Test "voice disabled": after session start without voice toggle `.numpad` visible, no "Hört zu" status. Implement test "voice toggle persists after reload" with the helper, behavior unchanged. Verify: spec green.

## 4. Switch session-flow.spec.js and session-input.spec.js

- [x] 4.1 `session-flow.spec.js` test 1: remove "Eingeben" clicks after session start; per shot numpad → "Weiter" (lands in `confirming-countdown`) → "Bestätigen"; "Beenden" remains; stats shows 2 shots. (Undo step removed: `#undo-shot` is not reachable in the hands-free flow, rendered only in the transient `announcing` state – see design.md §6.) Test 2 ("empty session") if applicable click "Beenden" directly after start (state is already `awaiting-result`, the button exists there). Verify: `npx playwright test e2e/session-flow.spec.js` green.
- [x] 4.2 `session-input.spec.js`: remove the "Eingeben" click; directly after session start `.input-display` pre-filled with the target distance, numpad replaces it, ± works. Verify: spec green.

## 5. Check Remaining Specs and Full Run

- [x] 5.1 Read `settings.spec.js`, `offline.spec.js`, `clubs.spec.js`, `voice-settings.spec.js` and confirm that they do not access the old voice UI (no `#voice-input`, no "Eingeben" after session start); add the speechSynthesis mock via helper if applicable, in case a session start occurs. Verify: these 4 specs green individually. **Deviation when applying:** `settings/clubs/voice-settings` unchanged green. `offline.spec.js` was broken independently of the voice flow (not a planning issue, but a blocker for 5.2): the generated SW has no `clients.claim()`, so the first page is never controlled, and a reload of an uncontrolled page bypasses the SW (Chromium) – waiting for `controller.state === 'activated'` and the offline reload on the same page could never succeed. Test rebuilt: waits for active registration → new top-level navigation (`/?relaunch=1`, like home-screen relaunch) → then reload offline. Stable green 3×.
- [x] 5.2 Full run `cd app && npm run test:e2e` – all tests green (0 failures), including all voice and session specs. Verify: exit code 0, reporter list shows no failed tests. (15/15 green)
- [x] 5.3 Smoke check unit tests `cd app && npm test` (must not be broken by pure test changes). Verify: vitest exit 0. (121/121 green)
- [x] 5.4 Run `openspec validate --change "update-e2e-specs-hands-free"` and ensure that the change is valid. Verify: validate exit 0, no errors. (CLI syntax: `openspec validate "update-e2e-specs-hands-free"`)
