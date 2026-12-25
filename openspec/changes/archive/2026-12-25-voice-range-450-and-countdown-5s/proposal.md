# Proposal

## Why

The voice grammar, number parser and setup validation are hard-capped at 250, although longer-hitting clubs and the numpad range (up to 999 offline) need distances up to 450. In the other direction, the 3-second correction phase after a recognized or entered value is easy to miss when the user listens to the announcement and hears wind or range noise; a 5-second phase gives enough time to hear, compare and correct the value before it is stored automatically. The separate undo window after storing a shot already lasts 5 seconds and stays unchanged.

## What Changes

- Raise the voice range limit from 250 to **450**, independently of the unit (yd/m), in all places:
  - number word generator (`MAX_NUMBER_WORD`, `numberWords.js`) and German/English grammar (1–450 including round forms such as 300, 350, 400, 450 and the English short hundred form "four fifty"), plus the `[unk]` token;
  - number lexicon/parser (`MAX_VALUE`, `numberLexicon.js`, `numberParser.js`), including English short forms and boundary rejection above 450;
  - setup validation with voice input enabled (`VOICE_RANGE_MAX`, `setupModel.js`) while the manual range stays 1–999; the localized hint and error messages in `de.json`/`en.json`/`errors.json` already interpolate `{{max}}` and therefore render 450 in both languages;
  - comments, README wording and all unit/E2E tests that hard-coded 250 or 1–250.
- Raise the auto-confirm/correction countdown (`CONFIRM_DELAY_MS` in `app/src/ui/appCountdown.js`) from 3000 ms to **5000 ms** (3 s → 5 s). The countdown still starts only after the TTS announcement finished, cancels/restarts on new input, and keeps the 250 ms render tick. The undo window stays 5 s.
- Adapt unit tests (fake timers and countdown display texts) and Playwright specs to 5 s so they neither hang nor become flaky; add explicit regression coverage for the 450 boundary (setup accepts 450, rejects >450) and the 5 s countdown (shows 5 s, still unsaved after 3.5 s, saved after 5 s).
- Stabilize `app/e2e/security.spec.js` against the boot-time `GET /api/legal-config` request by answering it deterministically in the test (the console-error assertion stays strict) so the escaping regression specs stay green on `vite preview`.

No changes to storage format, sync payloads, session semantics, API endpoints or the undo window.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `voice-shot-entry`: grammar-restricted recognition and language-dependent number parsing cover number words 1–450 instead of 1–250 (German and English, including round forms and English short hundred forms); the correction/confirmation phase lasts 5 seconds instead of 3 seconds in the recording, confirmation, recognized-value announcement and auto-confirmation scenarios.
- `practice-session`: result capture waits 5 seconds for a correction before auto-storing a shot; setup validation with active voice input accepts ranges up to 450 and rejects values above 450 (the hint and error name 450).
- `e2e-tests`: `app/e2e/setup-card.spec.js` proves voice input accepts 450 and rejects 500; `app/e2e/voice-input.spec.js` proves the 5-second countdown; the existing E2E requirements mentioning the 3 s countdown / 3000 ms constant are updated to 5 s / 5000 ms; all E2E tests run green via `npm run test:e2e`.

## Impact

- **App code:** `app/src/voice/numberLexicon.js`, `app/src/voice/numberWords.js`, `app/src/voice/numberParser.js`, `app/src/voice/asr.js`, `app/src/ui/setupModel.js`, `app/src/ui/appCountdown.js`.
- **i18n:** no new or renamed keys; the existing `setup.rangeHint`/`setup.rangeHintVoice` and `errors.form.maxAboveRange`/`errors.form.maxAboveRangeVoice` templates receive `{{max}} = 450` in both `de` and `en` (verified by unit and E2E assertions on 450).
- **Tests:** `app/src/voice/{numberWords,numberParser,asr,voiceInput,voiceRuntime}.test.js`, `app/src/ui/{setupView,sessionView,app}.test.js`, `app/e2e/{setup-card,voice-input,security}.spec.js`.
- **Docs:** `README.md` (5-second correction window).
- **OpenSpec:** delta specs for `voice-shot-entry`, `practice-session` and `e2e-tests`; main specs are not edited directly and are synchronized on archive.
- **No breaking changes** for persisted data or deployment.
