# Tasks

## 1. German Number Parsing

- [x] 1.1 Module `numberParser.js`: extract German number words 1–999 (incl. compound forms such as "dreiundsiebzig", "hundertfünf") and digits from an arbitrary transcript; normalization (lowercase, remove filler words). Verify: vitest tests with ≥ 30 sample transcripts (correct, nested, unusable) green
- [x] 1.2 Plausibility filter: value must lie in the extended range (±20 %), otherwise return `null`. Verify: vitest tests for boundary values and rejection green

## 2. ASR Pipeline

- [x] 2.1 Add `@huggingface/transformers` (v3) as a dependency; module `asr.js`: loading Whisper tiny (q8) with backend selection WebGPU→WASM, progress callback, one-time initialization with reuse of the pipeline. Verify: `npm run build` error-free; in the browser the module reports load progress
- [x] 2.2 Recording module `recorder.js`: `getUserMedia`, resampling to 16 kHz mono, push-to-talk start/stop, auto-stop after 6 s, error handling for denied permission. Verify: recording on the iPhone delivers a usable audio buffer (debug playback)
- [x] 2.3 Inference end-to-end: recording → transcript → `numberParser` → number or error message; compare tiny against base on the iPhone (5 spoken test distances) and document the default. Verify: a short log of the comparison is in the change folder (or a comment in the code), default model justified

## 3. UI Integration

- [x] 3.1 Microphone button in the `awaiting-result` state with status display (loading model / listening / recognizing); the recognized number is passed to the existing `confirming` state. Verify: manual test – the spoken number appears in the confirmation view and is stored only after "Bestätigen"
- [x] 3.2 TTS query in the `confirming` state for speech-recognized values ("73 – bestätigen?"). Verify: announcement audible on the iPhone
- [x] 3.3 Settings: switch "Sprachmodell laden/Status" with progress display and note about the download size; state (loaded/not loaded) visible. Verify: download starts only after activation, status survives reload

## 4. Offline Caching & Verification

- [x] 4.1 Configure service-worker runtime caching for the model files (cache-first); switch from `generateSW` to `injectManifest` if needed. Verify: after a single load the network tab shows no more model downloads; `npm run build` error-free
- [x] 4.2 End-to-end in airplane mode on the iPhone: model loaded in advance → start session → speak 3 distances → confirm → shots stored. Verify: complete flow without network, audio does not leave the device (network tab stays empty)
