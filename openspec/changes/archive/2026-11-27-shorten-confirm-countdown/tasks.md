# Tasks: shorten-confirm-countdown

## 1. Implementation

- [x] 1.1 Change `CONFIRM_DELAY_MS` in `app/src/ui/app.js` from `5000` to `3000` and check the `5000` constant in the file-header context (no further countdown-related 5-s hardcodes in `app.js`). Verify: `grep -n "CONFIRM_DELAY_MS" app/src/ui/app.js` shows `= 3000`; comment spots that mention „5 Sekunden" updated to „3 Sekunden".

## 2. Adapt Unit Tests

- [x] 2.1 Switch `app/src/ui/app.test.js` to the 3-second countdown: forward runs for full countdowns (`advanceTimersByTimeAsync(5100)` → `3100`, `8600` → `6600`), "not yet saved" assertions (e.g. line ~281 and the 1500+1500 edge case in "manual input überschreibt Sprache") recalculated to 3 s, test descriptions and comments ("after 5 seconds" etc.) adjusted. Verify: `cd app && npm test` green; no test hangs on or expects a 5000-ms confirm delay any more.
- [x] 2.2 Check that `app/src/ui/sessionView.test.js` and `app/src/state/sessionMachine.test.js` remain unchanged (the view test only renders a passed `countdownRemaining: 4500`, the machine test handles the timeout event abstractly). Verify: `cd app && npm test` green without changes to these files.

## 3. Alignment with E2E Planning

- [x] 3.1 In the change `update-e2e-specs-hands-free`, update the text references to `CONFIRM_DELAY_MS = 5000` or „5 s Countdown" in `design.md`, `proposal.md` and `tasks.md` to 3000 ms / 3 s; the generous Playwright wait timeouts planned there (15 000 ms) remain as a buffer. Verify: `grep -rn "5000\|5 s" openspec/changes/update-e2e-specs-hands-free` returns no countdown-related old values any more.

## 4. Verification

- [x] 4.1 `openspec validate --change "shorten-confirm-countdown"` (or `openspec validate "shorten-confirm-countdown"`) runs without errors.
- [x] 4.2 Manual smoke test of the app (`cd app && npm run dev`): start session, speak a number or enter it on the numpad – auto-confirmation happens after 3 seconds of silence (countdown text counts 3 → 1), announcement and TTS section are still awaited correctly.
