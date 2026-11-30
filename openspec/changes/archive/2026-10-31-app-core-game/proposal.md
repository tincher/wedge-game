# Proposal

## Why

The core of the product: on the golf course, shots are to be recorded fully offline – choose club and distance range, receive the target distance as a voice announcement, enter the actual result, save, next announcement. Without this core there is nothing to synchronize (server-sync) and no data for training (training-pipeline).

## What Changes

- **Club management**: create, edit, delete clubs with name and distance range (min/max); persisted locally
- **Settings**: display unit switchable yards/meters (default yards), miss threshold configurable (fixed, default 5 m), language of announcements German
- **Game flow**: choose club → confirm range and mode (Carry/Total, default Carry) → app announces the target distance (uniform random in range, TTS + visual) → enter actual distance manually → confirmation step → saving → next target announcement; undo of the last shot; end session
- **Offline storage**: all sessions and shots in IndexedDB with a stable client ID and sync status `pending` (source for the later upload)
- **Session summary**: after session end show hit quality – share within the miss threshold and average absolute deviation, each overall and per club

## Capabilities

### New Capabilities

- `club-configuration`: management of clubs including distance ranges as well as the central game settings (unit, miss threshold), persisted locally
- `practice-session`: progression of a practice session – setup, target announcement via TTS, result entry with confirmation and undo, end session
- `local-shot-log`: offline-first, lossless local storage of sessions and shots including sync status as a reliable source for the later upload
- `session-stats`: hit-quality evaluation of an ended session (share within threshold, average deviation), overall and per club

### Modified Capabilities

None (greenfield).

## Impact

- `app/`: complete UI and state logic, IndexedDB access layer, TTS integration; vitest for logic modules
- No server changes
- Builds on `setup-project`; voice input (Whisper) comes on top in `voice-input-whisper` and uses the confirmation flow defined here
