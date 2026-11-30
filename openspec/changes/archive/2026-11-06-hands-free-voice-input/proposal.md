# Proposal

## Why

Today, in the game flow the user must first press the "Eingeben" button for every entry and, for voice, hold the microphone button down (push-to-talk). On the iPhone during golf training this is impractical: hands are full of club, grass, glove. The flow should be fully hands-free as soon as the session is running.

## What Changes

- **Voice input becomes continuous**: Instead of push-to-talk, the app listens permanently during the session and recognizes distances from the running audio stream.
- **Automatic confirmation**: After the app has understood a value, it waits 3 seconds for a correction. If it stays silent, it confirms the shot with a short low tone and announces the next target.
- **Manual input remains the fallback**: numpad, ± buttons and the "Eingeben" button are kept. Manual entries override a recognized voice value at any time.
- **Audio feedback**: Understood values are read out; auto-confirmation happens via a short low tone instead of speech output.
- **Session overview for post-editing**: After session end the user can correct or delete individual shots in the overview.
- **BREAKING**: `voice-shot-entry` changes from push-to-talk to continuous listening; the previous mandatory confirmation per button press is dropped for voice input.

## Capabilities

### New Capabilities

- (no new capabilities)

### Modified Capabilities

- `voice-shot-entry`: input mode changes from push-to-talk to continuous, hands-free listening incl. automatic confirmation by confirmation tone.
- `practice-session`: flow switches to input mode automatically after the target announcement; voice input runs in the background during the entire session.
- `session-stats`: overview after session end enables subsequent editing and deleting of individual shots.

## Impact

- `app/src/voice/*`: recorder must be able to stream/chunk; ASR must deliver partial and final results.
- `app/src/state/sessionMachine.js`: new state/countdown for "value heard, waiting for correction or silence".
- `app/src/ui/app.js` and `app/src/ui/sessionView.js`: control of the continuous microphone, audio feedback, countdown display.
- `app/src/ui/statsView.js`: editing UI for shots in the session overview.
- `app/src/repos/shotsRepo.js`: update/delete operations for individual shots.
