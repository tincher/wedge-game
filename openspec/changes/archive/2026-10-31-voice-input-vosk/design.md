# Design

## Context

Current state: `voice-input-whisper` (archived) implemented ASR via transformers.js/Whisper in the browser. On a real iPhone the quality was unreliable and inference slow (WASM instead of WebGPU). The Web Speech API is not available in the home-screen PWA (WebKit bug 225298). A native app/Capacitor is excluded (no Apple Developer account wanted). Constraints: offline-first PWA, audio never leaves the device, vanilla JS + Vite, sync against `wedge.internal` unchanged. Research results see `SPRACHERKENNUNG-RECHERCHE-ERGEBNISSE.md`.

## Goals / Non-Goals

**Goals:**
- Reliable recognition of short German number utterances (1–250) in the existing PWA, also in the installed home-screen app
- Fully on-device and offline after a one-time model download, no external accounts/keys
- Minimal change to the existing architecture: `voiceInput.js`, `recorder.js`, UI and confirmation flow stay unchanged
- Model small enough for the SW cache (~45 MB instead of 74 MB Whisper base)

**Non-Goals:**
- Free transcription of arbitrary speech (only numbers 1–250)
- Streaming/partial results in real time (push-to-talk with final result is enough, as before)
- Native app or Capacitor shell
- Server-side ASR (violates privacy/offline)
- Keeping Whisper as a second backend

## Decisions

1. **Vosk (`vosk-browser`, WASM) instead of Whisper.** Kaldi-based, Apache-2.0, runs as WebAssembly in a Web Worker – no `SpeechRecognition` API needed, therefore no WebKit bug 225298, works in the home-screen PWA. No account, no online key validation (Picovoice is therefore out in 2026: B2B-only + AccessKey needs internet). Alternative considered: Whisper+WebGPU (failed on device), Web Speech API (not in PWA), Picovoice Leopard (license/key), Moonshine/Parakeet (English-only), Capacitor (native shell unwanted).
2. **Grammar restriction via `setGrammar`.** Phrase list = German number words 1–250 + `[unk]` (JSON array, e.g. `["eins",…,"zweihundertfünfzig","[unk]"]`). With such a small vocabulary recognition is practically error-free – this solves the Whisper quality problem architecturally instead of through model size. `numberParser.js` remains as a deterministic post-process and is limited to 1–250.
3. **Model from the own host, not from alphacephei.com/huggingface.co.** `vosk-model-small-de-0.15` (~45 MB) lives in `app/public/models/` and is shipped with the build; the SW precaches it. This guarantees offline after the first load and makes the app independent of external model hosts. Clarify the license before commit (Apache 2.0 preferred; CC-BY-NC-SA acceptable for private training, but document it).
4. **Same module interface.** `asr.js` keeps `loadAsrModel(modelKey, onProgress)`, `transcribe(audioData, sampleRate)`, `getAsrStatus()` – internally Vosk instead of transformers.js. `recorder.js` already delivers Float32Array 16 kHz mono; conversion to Int16 PCM (~5 lines). `voiceInput.js` incl. `__E2E_VOICE_MOCK__` remains untouched.
5. **WASM cache rule stays, HF rule is dropped.** `vite.config.js`: runtime cache for `*.wasm` stays (Vosk WASM), new CacheFirst rule for `/models/*`; the `huggingface.co` rule and `@huggingface/transformers` are removed.

## Risks / Trade-offs

- [Vosk small-de WER (~13–14 % on test sets) is worse than large models] → Mitigation: grammar on 251 phrases massively reduces the search space; device test with 20 random numbers 1–250 must deliver ≥ 95 % hit rate, otherwise check license/model alternative (`uhh-lt/vosk-model-tuda-de`).
- [small-de model license could be CC-BY-NC-SA instead of Apache 2.0] → Mitigation: verify before commit; ok for private training, document in the design; fall back to an Apache-licensed model.
- [`setGrammar` expects words in the model vocabulary] → Mitigation: number words 1–250 are contained in the German model; `[unk]` as catch-all; the test covers edge cases (e.g. „hundertfünfzig“).
- [WASM memory on iOS (~300 MB RAM expected)] → Mitigation: do not unload the model aggressively after recognition (subsequent shots stay fast), observe RAM in the device test.
- [iOS evicts large caches] → Mitigation: model lives in the SW precache (more robust than runtime cache); on eviction a new download with progress display.
- [Homophones/ unclear pronunciation in wind] → Mitigation: mandatory confirmation + plausibility filter (±20 %) + immediate retry remain in place.

## Migration Plan

1. `npm i vosk-browser`, remove `@huggingface/transformers`
2. Unpack model into `app/public/models/vosk-model-small-de-0.15/`, document license
3. Rebuild `asr.js` on Vosk, grammar generator (1–250) as `numberWords.js`
4. Limit `numberParser.js` to 1–250 + tests
5. `vite.config.js`: adjust cache rules
6. Tests (vitest + Playwright) green, then device test on the iPhone (HTTPS preview) with 20 random numbers 1–250

Rollback: revert the branch of the change – the UI/state-machine integration is unchanged, Whisper code remains in the Git history.

## Open Questions

- Exact license of `vosk-model-small-de-0.15` (Apache 2.0 vs. CC-BY-NC-SA) – clarify before commit; affects only documentation, not architecture.
- Is `vosk-model-small-de-0.15` sufficient on the course (wind) with grammar, or is `uhh-lt/vosk-model-tuda-de` needed? – decided by the device test; architecture stays the same.
