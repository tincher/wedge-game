# Design

## Context

Builds on `setup-project` (Vite + vanilla JS, vite-plugin-pwa). The target device is Safari on the iPhone; the app must run completely offline. See proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- A simple, robust state-machine-based game flow, operable with one hand on the course
- Lossless local persistence as the sole truth until sync (change `server-sync`)
- Testable logic modules (random draw, statistics, conversion) separated from the UI

**Non-Goals:**
- Voice input (comes in `voice-input-whisper`, but uses the confirmation flow built here)
- Sync/upload (comes in `server-sync`); the sync status is only kept here as a data field
- Multi-user, history beyond session boundaries, trend evaluation

## Decisions

1. **State machine for the game flow.** States: `setup` (club/range/mode) → `announcing` (announce target) → `awaiting-result` (entry) → `confirming` (confirmation) → back to `announcing`; plus `session-ended` (statistics) and undo from `confirming`/`announcing`. Explicit states instead of scattered event handlers so that the confirmation flow can be reused cleanly in `voice-input-whisper`. Alternative: component-free event tangle – rejected.

2. **IndexedDB via the mini library `idb`.** Native IndexedDB is the goal, but its callback/API boilerplate is error-prone; `idb` (~1 kB) is a thin promise wrapper and changes nothing about the storage model. Alternative Dexie: rejected (more magic than needed).
   Schema (object stores):
   - `clubs`: `{ id, name, minDistance, maxDistance, unit }`
   - `settings`: `{ id: "global", unit: "yd"|"m", threshold: 5, thresholdUnit, ttsLang: "de-DE", serverUrl }`
   - `sessions`: `{ id, clubId, clubName, mode, rangeMin, rangeMax, unit, startedAt, endedAt, syncStatus }`
   - `shots`: `{ id, sessionId, clubId, targetDistance, actualDistance, unit, mode, createdAt, syncStatus: "pending" }` (indices: `bySession`, `bySyncStatus`)
   `clubName` is stored denormalized as well so that deleted clubs remain readable in stats/upload.

3. **Unit fidelity toward the outside, conversion only in the view layer.** Factor 0,9144 m/yd; display rounded to whole numbers. Statistics converts threshold and deviations into the active unit; within a session the unit is constant anyway.

4. **Random draw with `crypto.getRandomValues`** (uniform integer in [min, max] via rejection sampling against modulo bias). `Math.random` would suffice, but crypto is just as simple and cleaner.

5. **TTS via `speechSynthesis`, prefer German voice, visual announcement is the primary source.** iOS requires a user gesture before the first audio/TTS output → the "Session starten" button initializes the TTS context (empty/silent announcement). Before each new announcement, cancel running announcements (`cancel()`) so that no queue builds up.

6. **Entry UI:** large on-screen numeric keypad (touch-friendly), quick buttons ±1/±5 on the last entered value, confirmation view with large number + "Bestätigen"/"Korrigieren". This view is the later entry point for speech-recognized values.

## Risks / Trade-offs

- iOS can evict IndexedDB after long non-use of the PWA → show a note in the settings ("regelmäßig synchronisieren"); real mitigation comes with `server-sync`.
- TTS voices and availability vary on iOS → speech output is best effort, visual display leads; no hard dependency failure.
- `clubName` denormalization can diverge when a club is renamed → accepted (history should show the then-current name); renaming optionally does not update open, not yet ended sessions.
- Undo is limited to the last shot of the running session → deliberately simple; deeper edit history deliberately not planned.
