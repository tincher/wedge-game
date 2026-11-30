# Proposal

## Why

The main interaction with the app is meant to be speech: the user announces the distance played instead of typing it. On the iPhone only on-device recognition fulfills the requirements: usable completely offline, audio never leaves the device, no costs, no dependency on Apple/Google servers.

## What Changes

- **On-device ASR** in the browser based on Whisper (multilingual, tiny as default) via transformers.js; inference local (WebGPU if available, otherwise WASM)
- **Push-to-talk recording** in the result step of the game flow (microphone button, maximum recording duration with auto-stop)
- **German number parsing**: extraction of the spoken distance from the transcript (number words and digits), plausibility check against the active range
- **Mandatory confirmation**: the recognized value flows into the existing confirmation flow from `practice-session` (display + TTS query, saving only after confirmation); correction via renewed voice input or manual input
- **Model management**: one-time download of the model files (~40–80 MB) with progress display, afterwards cached and available offline
- **Fallback**: manual entry remains reachable and equivalent at all times

## Capabilities

### New Capabilities

- `voice-shot-entry`: voice-based recording of the actual distance – offline, private, with mandatory confirmation and manual fallback

### Modified Capabilities

None – voice input uses the confirmation flow defined in `practice-session` but does not change it.

## Impact

- `app/`: new dependency `@huggingface/transformers`, ASR/recording/parsing modules, UI extension in the result step, service-worker runtime caching for model files
- No server changes
- Builds on `app-core-game` (confirmation flow, state machine, settings)
