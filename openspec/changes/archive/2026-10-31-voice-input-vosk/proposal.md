# Proposal

## Why

The implemented speech recognition with Whisper (transformers.js) directly in the browser was tested on a real iPhone and delivered **unreliable results and unacceptable latency** (inference ran in WASM instead of WebGPU). The Web Speech API is not available in the installed home-screen PWA (WebKit bug 225298), and a native app/Capacitor shell is unwanted (Apple Developer account, 7-day signature). What is needed is a solution that **stays within the existing PWA, works fully offline/on-device and is reliable for the narrow use case (German numbers 1–250)**.

## What Changes

- **ASR backend switch:** From Whisper (transformers.js) to **Vosk** (`vosk-browser`, WebAssembly in a Web Worker) in `app/src/voice/` – same module interface (`loadAsrModel` / `transcribe` / `getAsrStatus`), `voiceInput.js`, `recorder.js` and UI stay unchanged.
- **Grammar-restricted recognition:** `Recognizer.setGrammar()` with the phrase list of all German number words **1–250** plus `[unk]` – thereby practically error-free recognition within the narrow vocabulary instead of free (error-prone) transcription.
- **Number range 1–250:** `numberParser.js` is consistently restricted from 1–999 to 1–250 (parser + tests), matching the golf distances.
- **Model hosting:** German Vosk model (`vosk-model-small-de-0.15`, ~45 MB) is served from `app/public/models/` by the own app host and made available offline via service-worker cache (instead of downloading from huggingface.co).
- **Removed Whisper download:** The runtime cache rule for `huggingface.co` and the transformers.js dependency are removed; `@huggingface/transformers` is dropped from `package.json`, `vosk-browser` is added.
- **Fallback chain:** Vosk+grammar as default; manual entry remains equivalent. Whisper is no longer kept as a second ASR backend.

## Capabilities

### New Capabilities

None – the existing capability is modified.

### Modified Capabilities

- `voice-shot-entry`: Recognition switches the backend (Whisper → Vosk WASM) and uses a grammar-restricted phrase list (number words 1–250); the parser's number range changes from 1–999 to 1–250; the model is cached from the own app host instead of huggingface.co. Recording, the offline/privacy requirement, the confirmation flow and the manual fallback remain unchanged.

## Impact

- `app/package.json`: `- @huggingface/transformers`, `+ vosk-browser`
- `app/src/voice/asr.js` → rebuild on Vosk (or new `voskAsr.js` with the same interface); `recorder.js`, `voiceInput.js`, `numberParser.js` (range 1–250), UI unchanged or minimally adjusted
- `app/vite.config.js`: runtime cache rule for `/models/*` instead of `huggingface.co`
- `app/public/models/`: Vosk model (~45 MB) – clarify the license of the small-de model before commit (Apache 2.0 preferred)
- Tests: adapt `asr.test.js` to Vosk mocks, `numberParser.test.js` to 1–250, Playwright E2E with existing `__E2E_VOICE_MOCK__`
- `openspec/changes/voice-input-whisper/` remains as archived history; `SPRACHERKENNUNG-RECHERCHE-ERGEBNISSE.md` documents the decision
- No server changes
