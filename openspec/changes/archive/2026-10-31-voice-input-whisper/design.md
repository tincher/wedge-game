# Design

## Context

Builds on `app-core-game` (state machine, confirmation view, settings). Target device: Safari on iPhone. Core requirement: offline, private (no audio leaves the device), free. See proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Usable recognition of short German number utterances ("dreiundsiebzig") completely locally
- Clean integration into the existing confirmation flow (recognized number = suggestion, never auto-save)
- Download the model once, then permanently offline

**Non-Goals:**
- Free voice commands or dialog guidance (only distance numbers)
- Streaming recognition in real time
- Voice commands for navigation (e.g. "ja" as confirmation) – confirmation deliberately remains a button press

## Decisions

1. **`@huggingface/transformers.js` (v3) with multilingual Whisper tiny (quantized, q8) as default.** Small (~40 MB), proven in the browser, German number material is enough for the narrow use case. Alternative `base` (~75 MB, somewhat more accurate): evaluate as a configuration option, default remains tiny. Alternative Web Speech API: rejected (server-based, not offline, privacy).

2. **Backend selection at runtime: WebGPU if available, otherwise WASM.** Safari supports WebGPU on current iPhones; the fallback must work anyway, so both paths are included in the smoke test.

3. **Recording via `getUserMedia` + `AudioContext` resampling to 16 kHz mono**, fixed clip (max. 6 s, auto-stop), no voice-activity detection in v1. Short clips keep latency and memory demand small on the iPhone; VAD would be complexity without added value for push-to-talk.

4. **Number parsing as a deterministic post-processing step instead of model magic.** Normalization of the transcript (lowercase, remove fillers), parser for German number words 1–999 and digits, selection of the first plausible number; plausibility filter against the active range (generous: extended range ±20 % so that slight outliers are not blocked – the user confirms anyway). Alternative constrained decoding in the model: rejected (complexity, poor support in transformers.js).

5. **Caching of the model files via runtime caching in the service worker** (cache-first rule for the model host / transformers.js cache) plus an explicit "Sprachmodell laden" switch in the settings with progress. The `generateSW` service worker from `setup-project` is extended by a runtime route for this; if that hits limits, switch to `injectManifest` in the same change.

6. **UI integration:** microphone button next to the numeric keypad in the `awaiting-result` state; status display (loading model / listening / recognizing); the recognized number jumps into the `confirming` state of the existing state machine – this way confirmation, undo and saving apply unchanged.

## Risks / Trade-offs

- Recognition quality of tiny in wind/ambient noise on the course → mandatory confirmation + plausibility filter + immediate retry; base model as a documented alternative option.
- ~40–80 MB download and several hundred MB RAM during inference → download only explicitly, note about WLAN; the model is not aggressively unloaded after inference so that subsequent shots stay fast (observe memory pressure on iOS).
- First-start latency (compiling the model in WASM/WebGPU) can take several seconds → show status "Modell wird geladen"; prewarm the model when the result step opens.
- Safari caches can evict large files → after eviction the app downloads the model again (feature remains, only download needed); note in the settings.

## Open Questions

- Does tiny achieve a sufficient number hit rate on the course in practice, or does base have to become the default? (Evaluation in task 2.3 of the training-free implementation step or the task of the integration group; the decision changes only configuration, not architecture.)
