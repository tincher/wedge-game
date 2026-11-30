# Proposal: shorten-confirm-countdown

## Why

The correction phase after a recognized or manually entered distance currently lasts 5 seconds. This slows down the fluid, hands-free game flow: after every shot the user waits unnecessarily long for the auto-confirmation and the announcement of the next target. Originally (change `hands-free-voice-input`) 3 seconds were planned; this value should now become binding.

## What Changes

- The correction/confirmation phase after value recognition or manual entry is shortened from **5 seconds to 3 seconds**.
- `CONFIRM_DELAY_MS` in `app/src/ui/app.js` is set from `5000` to `3000`.
- Unit tests that hard-code the 5-second duration (`app/src/ui/app.test.js`) are adapted to 3 seconds.
- The affected requirements/scenarios in the specs `voice-shot-entry` and `practice-session` are changed from „5 seconds“ to „3 seconds“.

No change to the countdown mechanism itself (start only after the TTS announcement, reset on new input, 250-ms render interval, manual confirm/correct button remain as before).

## Capabilities

### New Capabilities

_(none)_

### Modified Capabilities

- `voice-shot-entry`: requirement „Mandatory confirmation“ as well as the scenarios in „Voice recording via push-to-talk“, „Audio feedback for recognized values“ and „Audio feedback for auto-confirmation“ change the correction phase from 5 to 3 seconds.
- `practice-session`: requirement „Result entry with confirmation“ (text and scenarios) changes the correction wait time from 5 to 3 seconds.

## Impact

- **Code:** `app/src/ui/app.js` (`CONFIRM_DELAY_MS`), `app/src/ui/app.test.js` (timer assertions, test descriptions). `sessionView.test.js` and `sessionMachine` are not affected (the 4500-ms assumption in the view test is independent of the constant value, the timeout lives in `app.js`).
- **Specs:** `openspec/specs/voice-shot-entry/spec.md`, `openspec/specs/practice-session/spec.md` (via sync when archiving this change).
- **Other changes:** The running change `update-e2e-specs-hands-free` references `CONFIRM_DELAY_MS = 5000` and Playwright timeouts coordinated with it (15 000 ms) in its planning artifacts. The wait timeouts planned there keep working with a 3 s countdown (the buffer only grows); the text references to 5 s/5000 are caught up there when applying or in a small artifact update.
- **No breaking changes** for data format, API or persistence – a pure behavior/UX adjustment.
