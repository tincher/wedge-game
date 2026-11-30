# Design

## Context

See `proposal.md` for the motivation. Today voice input is push-to-talk: `recorder.js` records up to 6 seconds, `voiceInput.js` calls the ASR once and delivers one result. The state machine knows only the states `announcing`, `awaiting-result`, `confirming` and `session-ended`. The user must actively drive every step by tapping.

## Goals / Non-Goals

**Goals:**
- Full hands-free input after session start: announce target → listen → understand value → wait 3 seconds → confirm → next target.
- Manual input is preserved and always takes precedence.
- TTS outputs of the app are not recognized as user input.
- After session end shots can be corrected/deleted in the overview.

**Non-Goals:**
- Wake word or voice commands such as "korrigieren" / "beenden".
- Background recognition with the app closed.
- Adaptive target suggestions through ML (there are other changes for that).

## Decisions

### 1. Streaming recorder with short chunks

Instead of a single 6-second recording, the recorder delivers a continuous stream of audio chunks (e.g. 500 ms). Every chunk is passed to the ASR. This enables:
- Recognition while speaking (partial results for live feedback).
- Detection of phrase ends (final results) for starting the 3-second phase.

**Alternative:** Web Speech API (`SpeechRecognition` with `continuous: true`). Rejected because we want to stay offline-first and Vosk already runs locally.

**Structure:**
- `recorder.js` gets `startStreamingRecording({ onChunk, onError })`.
- `MediaRecorder` keeps collecting blobs, but calls `onChunk` as soon as a chunk is available (e.g. `requestData()` in the interval or `ondataavailable` with `timeslice`).
- The stream object and the recorder stay active until the session is ended or an error occurs.

### 2. Vosk ASR in streaming mode

Vosk's `KaldiRecognizer` supports streaming via `acceptWaveformFloat` plus the events `partialresult` and `result`. We use:
- `partialresult`: display "Hört zu …" and optionally a live transcript in the debug area.
- `result`: finalized phrase. A value is extracted from it and the 3-second phase is started.

**Important:** The Vosk recognizer stays active during the entire session. After a `result` no new recognizer is created – Vosk automatically begins recognizing the next phrase.

### 3. State machine extension

The new state `confirming-countdown` is introduced:

```
announcing ──startSession/auto──> awaiting-result
awaiting-result ──voice/manual input──> confirming-countdown
confirming-countdown ──new voice value──> confirming-countdown (reset timer)
confirming-countdown ──manual input──> confirming-countdown (reset timer)
confirming-countdown ──3s timeout──> announcing (next target)
confirming-countdown ──correctShot──> awaiting-result
confirming-countdown ──endSession──> session-ended
```

`confirming` optionally remains as a pure confirmation state in case a manual confirmation is wanted again later. For this change, however, it is replaced by `confirming-countdown`.

### 4. Countdown control

The 3-second phase is implemented in `app.js` via a `setTimeout`. On every new input (voice or manual) the timer is reset. The timer is also reset when the user's input occurred during the TTS announcement (see Decision 5).

### 5. TTS muting

While the app is speaking, recognized values must not be processed. We set an `isSpeaking` flag:
- Before `speechSynthesis.speak()` → `isSpeaking = true`.
- In the `onend` event of the utterance → `isSpeaking = false`.
- While `isSpeaking === true`, ASR `result` events are ignored (not stored, no timer start).
- Optional: mute the microphone during TTS (gain to 0) to avoid feedback. This is preferred as long as it does not lead to audibility gaps.

### 6. Manual input wins

When the user types on the numpad, `inputValue` is set immediately and the countdown timer restarted. Every following voice `result` only overrides `inputValue` if at least a short period has passed since the last manual tap (e.g. 500 ms) or if the manual value was not actively changed. Simpler: every manual action sets a flag `manualOverride = true`; the next voice `result` is ignored while the flag is set and only cleared after the countdown expires.

Actually simpler and more robust: the value set last wins, regardless of voice or manual. The countdown restarts on every value change. That way the app behaves consistently.

### 7. Audio feedback

- Recognized value: TTS announcement of the value (e.g. "73 Yards").
- Auto-confirmation: short low tone via Web Audio API (`OscillatorNode` with low frequency, short duration).
- Next target: TTS announcement of the new target distance.

### 8. Post-session editing

- `shotsRepo.js` gets `updateShot(id, updates)` and `deleteShot(id)` (the latter already exists).
- `statsView.js` shows an edit/delete option per shot.
- After editing/deleting the metrics are recalculated and the view updated.

## Risks / Trade-offs

- **[Performance]** Permanent recording and streaming strains battery and CPU on the iPhone. → Mitigation: recorder runs only within the session; iOS does not shut down the processor while `MediaRecorder` is active.
- **[Misrecognition]** Background noise, wind or conversations can be recognized as a number. → Mitigation: grammar remains restricted to 1–250; plausible range filter remains; manual input can correct; after the session the user can edit/delete shots.
- **[TTS feedback]** The app could recognize its own announcement as input. → Mitigation: `isSpeaking` flag ignores results during TTS; optional microphone muting.
- **[iOS permission]** Audio recording still requires a user gesture to start. → Mitigation: the session start button serves as the user gesture; the microphone is initialized directly afterwards.
- **[ASR streaming with Vosk]** Vosk in the browser is new to streaming operation for the project; there could be latency or memory problems. → Mitigation: adjust chunk size iteratively; a fallback to push-to-talk could be re-enabled later.

## Migration Plan

- This is a pure app change; no server migration or database schema change needed.
- `deleteShot` already exists; `updateShot` must be added.
- For existing users the behavior of voice input changes; this is intended (see proposal).

## Open Questions

- Should the app show a visual countdown during the correction phase (e.g. "Speichere in 3…2…1") or is the confirmation tone enough?
- Should there be a setting to change the auto-confirmation time (e.g. 2 s, 5 s)?
