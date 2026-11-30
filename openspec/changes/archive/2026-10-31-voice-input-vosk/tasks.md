# Tasks

## 1. Setup & Dependencies

- [x] 1.1 Install `vosk-browser` in `app/package.json` and remove `@huggingface/transformers`; verification: `npm install` runs without errors and `npm ls vosk-browser` shows the package
- [x] 1.2 Download the Vosk model `vosk-model-small-de-0.15` (~45 MB), verify the license (Apache 2.0 preferred, document CC-BY-NC-SA) and unpack it into `app/public/models/vosk-model-small-de-0.15/`; verification: the model directory is in the build (`npm run build` lists the files in the dist output)

## 2. Grammar Generator (number words 1–250)

- [x] 2.1 Create `app/src/voice/numberWords.js`: generates the phrase list of all German number words 1–250 + `[unk]` (same words as `numberParser.js`); verification: `numberWords.test.js` (vitest) checks length = 251, inclusion of edge cases (eins, neun, zehn, elf, zwölf, zwanzig, einundzwanzig, hundert, hundertfünf, zweihundertfünfzig) and JSON serializability
- [x] 2.2 Limit `numberParser.js` from 1–999 to 1–250 (parser + FILLERS/plausibility); verification: `numberParser.test.js` adjusted and green – values > 250 and 0 return `null`

## 3. Rebuild the ASR Module on Vosk

- [x] 3.1 Rebuild `app/src/voice/asr.js` on `vosk-browser`: same exports `loadAsrModel(modelKey, onProgress)`, `transcribe(audioData, sampleRate)`, `getAsrStatus()`, `resetAsrForTests()`; internally Web Worker + `setGrammar(numberWords)`; Float32→Int16 PCM conversion; verification: `asr.test.js` with mocked Vosk green (load, transcribe, status, error path)
- [x] 3.2 Model loading from `public/models/` with progress callback (progress via fetch stream); verification: unit test with mocked fetch reports progress 0→1 and state `ready`
- [x] 3.3 Do not change `voiceInput.js` and `recorder.js` (interface compatible); verification: the existing vitest suite for `voiceInput`/`recorder` stays green without changes

## 4. Service Worker Cache

- [x] 4.1 `app/vite.config.js`: remove the runtime cache rule for `huggingface.co`, add a CacheFirst rule for `/models/*` (1 year, ~10 entries); the `*.wasm` rule stays; verification: `npm run build` produces a SW with the new rule (check dist/sw.js)

## 5. UI & Settings

- [x] 5.1 Settings view: change the model label from „Whisper tiny/base" to „Vosk de (1–250)“, remove the model selection dropdown if there is only one model; verification: `npm run build` error-free, settings render
- [x] 5.2 Status texts in `voiceInput.js` (`getVoiceStateLabel`) stay; keep „Modell wird geladen …“ if applicable; verification: Playwright E2E `e2e/voice-input.spec.js` with `__E2E_VOICE_MOCK__` green (14/14)

## 6. Tests & Verification

- [x] 6.1 All unit tests green: `cd app && npm test`; verification: 0 failed tests (incl. new numberWords/asr tests)
- [x] 6.2 `npm run build` error-free; verification: dist build without errors, model files in the dist directory
- [x] 6.3 E2E: `cd app && npm run test:e2e`; verification: all Playwright tests green
- [x] 6.4 Device test on the iPhone (HTTPS preview `npm run preview:https`): speak 20 random numbers 1–250, measure hit rate ≥ 95 % and latency < 2 s per clip, perform airplane-mode test (model cached → recognition without network); verification: record in `openspec/changes/voice-input-vosk/device-test.md` with a table of the 20 numbers

## Workflow follow-up

- Archive the change after a successful device test (`/opsx-archive`).
- `SPRACHERKENNUNG-RECHERCHE-ERGEBNISSE.md` remains in the repo as a decision document.
