# Proposal

## Why

The Impeccable critique of the app shell start (`docs/critiques/2026-11-28-app-shell-startup.md`, 20/40) confirms the calm normal case – offline is framed as normal, the boot line does not jump, all actions are at least 44 px – and names three P1 trust defects exactly where the offline promise is decided:

- **P1:** The start error shows `Cannot read properties of undefined (reading 'open')` in a German interface (`main.js:46`, `error.message`). That is the surface for "IndexedDB not available" (private mode, storage pressure) – the moment in which a cause and a next step are needed, not an engine line.
- **P1:** The boot watchdog is a 12-px status line with „Erneut laden“ at y=28,8 on 568 px (top 13 %), 495 px empty below. Without a cause, without an alternative, and a second attempt repeats the same 10 s and the same message unchanged (`boot.js:17`).
- **P1:** „Wird vorbereitet …“ can never fail. `getStatusInfo()` (`app.js:554-563`) only knows `pending`; if service worker registration fails, the line stays for the lifetime of the page and claims an offline capability that does not exist.

On top of that come two P2s concerning the same theme: the global error banner is edge-to-edge, red and not dismissible for a sync error that explicitly protects the data; and the start error retry lies in the 34-px home indicator area. The change turns three independent reflexes into an honest, German, actionable error and recovery grammar – without redesigning the normal state.

## What Changes

- **Start error speaks German and names the next step.** `renderStartError` classifies the error into three cases: storage not available, device storage full, unexpected error. Every case has a German cause line, a concrete next step and the same action „Erneut laden“. The raw `error.message` moves behind „Technische Details“ and is never primary text.
- **The boot watchdog becomes a real error surface.** Instead of a status line: heading, one cause line plus next step, details and the action at the bottom of the surface (at least 16 px above the home indicator). After a failed reload the explanation escalates (counter in `sessionStorage`, cleared on a successful start), instead of offering the same reload unchanged.
- **„Wird vorbereitet …“ gets an end.** A rejected registration or 15 s without an active/installing registration switch to „Offline-Modus konnte nicht eingerichtet werden.“ with the honest notice that the app keeps working but is not available offline, and „Erneut versuchen“. A running installation stays „Wird vorbereitet …“.
- **Retry stays reachable.** The primary action of both start error surfaces lies in the lower third and respects `env(safe-area-inset-bottom)` via the token `--safe-bottom`; at 320×568 and 390×844 it is reachable without regripping.
- **The sync error becomes a quiet notice.** The banner sits in the 16-px grid instead of edge-to-edge, uses the neutral surface with an amber accent for pure sync errors (danger red stays reserved for data risks), is `role="alert"`, has „Erneut synchronisieren“ and „Schließen“, and the message leads with the action instead of `(401)`.
- **Live regions report only real changes.** Status line and error banner are created once and patched in place; a screen change without a state change does not rebuild the status line and triggers no new announcement. A new error is announced, the same error not again on an unrelated render.

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `app-startup`: classified German start errors with details, actionable boot error surface with escalation and safe-area action, time-limited preparation status with retry, stably persisting live regions.
- `e2e-tests`: browser regression for start error classes, watchdog escalation at 320 px, status timeout/retry, sync banner (grid, role, dismiss, resync) and the stable status line; adaptation of the existing watchdog, status and sync copy assertions without weakening.

`shot-sync`, `session-export`, `server-export` and `session-tolerance` remain semantically untouched (only the visible 401 copy of the sync error becomes German).

## Impact

- **App:** `app/public/boot.js` (error surface, escalation counter, details), `app/index.html` (static boot markup for the error case), `app/src/main.js` (error classification, German copy, details), `app/src/ui/app.js` (status timeout/retry, stable live regions, banner state/dismiss), `app/src/sync/syncService.js` (sync copy without code in the lead), `app/src/style.css` (`--safe-bottom`, error surface layout, banner grid/tonality, status error state).
- **Tests:** `app/src/boot.test.js`, `app/src/main.test.js`, `app/src/ui/app.test.js`; new `app/e2e/startup-recovery.spec.js`; adapted `app/e2e/startup.spec.js` and the 401 copy assertion in `app/e2e/sync.spec.js`.
- **Out of scope:** no redesign of the setup screen or the status line typography (12 px stays), no help/diagnostics screen, no in-app instructions for service worker registration, no classification of the remaining `state.error` banner texts (data/load errors keep their raw message), no change to sync/export/deletion semantics, no progress indicator in the boot line, no wordmark/icon rebuild of the boot shell, no 480-px column change.
