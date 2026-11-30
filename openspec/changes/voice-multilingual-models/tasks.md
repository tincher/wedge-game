# Tasks

## 1. Model registry and assets

- [x] 1.1 Create the registry `voiceModels` in `app/src/voice/voiceStates.js`: entries for `vosk-model-small-de-0.15` (de) and `vosk-model-small-en-us-0.15` (en) with `key`, `lang`, `url` (`/models/…zip`), `approxSize`. Verify: a unit test reads the registry and finds exactly the two entries with consistent URLs
- [x] 1.2 Provide `app/public/models/vosk-model-small-en-us-0.15.zip` (official Vosk small EN archive) and detach the DE zip constant from the hard-wiring (registry only). Verify: `npm run build` copies both zips to `dist/models/`; no path outside the registry names a model file name
- [x] 1.3 Change the precache glob in `app/vite.config.js`: remove `public/models/*.zip` from the precache, the runtime cache rule `/models/` (cache `vosk-models`) stays. Verify: the generated precache manifest (content of `dist/sw.js` or `generateSW` output) no longer lists model zips; `npm run build` green

## 2. Settings field and download mechanism

- [x] 2.1 `settingsRepo.js`: add `voiceModels: string[]` (loaded keys in download order); remove `ttsLang` from active control (tolerate the field in old data). Verify: a unit test persists the list; old settings without the field work unchanged
- [x] 2.2 Download/deletion logic in `voice/asr.js`/`voiceRuntime.js`: fetch from the app host with `Content-Length` progress into the cache `vosk-models`, deletion via the cache API, status query ("loaded?") without a network. Verify: unit tests (fetch mock) cover success, abort, error and deletion

## 3. Selection rule and error without a model

- [x] 3.1 Implement model selection: model matching the UI language, otherwise the most recently loaded one, parsing language = language of the chosen model. Verify: unit tests for the four combinations (de/de, en/en, en/only-de, none)
- [x] 3.2 Wire the case "no model loaded" into the voice states: the microphone stays active, the first recognition use shows an English error text (from `errors.json`) with a localized link/button into the settings (no auto-download). Verify: `voiceStates`/`app` tests check the message and link without network access

## 4. English in grammar and parsing

- [x] 4.1 Extend `numberWords.js` with the English number word table 1–250 (including the "two thirty" idiom for multiples of 100 plus 10–99). Verify: a unit test runs through 1–250 in both languages
- [x] 4.2 Make `numberParser.js` language-dependent (`parseTranscript(text, lang)`), grammar generation in `voiceRuntime` from the word list of the model language. Verify: `numberParser.test.js` green in de and en; values > 250/0 are rejected in both languages

## 5. TTS announcements

- [x] 5.1 `speak()` in `app/src/ui/app.js`: map the voice from the UI language (`de → de-DE`, `en → en-US`), announced number/unit via the i18n catalogs. Verify: tests mock `speechSynthesis` and assert `utterance.lang` and the text in both languages

## 6. Settings UI (model list)

- [x] 6.1 "Sprachmodelle" section in the settings: one row per registry entry with the native language name, status (not loaded / progress / loaded + size), primary action Download/Delete; status derived from `settings.voiceModels`. Verify: `configView`/settings tests cover status changes, download UI and deletion

## 7. Tests

- [x] 7.1 Extend `app/e2e/helpers/voiceMocks.js`: configurable list of loaded models + simulated download progress, without a real network. Verify: existing voice specs stay green (models are never really loaded)
- [x] 7.2 Write the spec `app/e2e/voice-models.spec.js`: EN UI with EN model ("seventy three" → 73), EN UI with only the DE model ("dreiundsiebzig" → 73), missing model → error with link → settings → simulated download. Verify: `cd app && npm run test:e2e` green (0 failures), including the new spec

## 8. Documentation

- [x] 8.1 Adapt `AGENTS.md` (PWA bullet) and README: model zips no longer precached; voice offline only after the user download; engine code stays precached. Verify: no document still claims the Vosk model is installed with the app

## 9. Acceptance

- [ ] 9.1 Manual walkthrough on the iPhone (HTTPS preview): fresh installation, UI English, open the model list, load the EN model, speak a session ("seventy three"), airplane-mode check afterwards, delete the model, check the error message with link. Verify: all points behave as specified; `npm run build` + both test suites green
