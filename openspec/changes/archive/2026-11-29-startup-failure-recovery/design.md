# Design

## Context

The boot shell (`app/index.html` with `#boot`, `app/public/boot.js`) is deliberately a classic, import-free script that reacts even when the app module never loads. The start error (`app/src/main.js`) and the status line (`app/src/ui/app.js`, `getStatusInfo`/`renderStatus`), by contrast, lie in the module. All three surfaces today describe the same state of affairs – "something went wrong during startup" – with three independent means: a 12-px line, an English engine string and a saturated red band. The critique of 2026-11-28 (20/40) additionally names the home indicator collision of the start error action and the re-announcement of the status line on every render.

## Goals / Non-Goals

**Goals:**
- Every error surface names in one German line what happened and in a second what the user can do.
- The technical error text stays available (details) but is never the primary information.
- Every error surface has exactly one primary action that lies in the lower third at 320×568 and 390×844 and outside the home indicator area.
- A second watchdog failure does not offer the same reload unchanged.
- The status line cannot claim „Wird vorbereitet …“ forever.
- Sync errors do not look like data loss and can be dismissed or repeated.
- Live regions announce state changes, not render cycles.

**Non-Goals:**
- No shared UI framework or a new error component across the module boundary (the boot script stays classic and import-free).
- No diagnostics screen, no support link, no automatic error reporting.
- No change to the semantics of sync, export, deletion or threshold.
- No new typography for the status line (12 px stays) and no rebuild of the normal state.

## Decisions

1. **Three start error classes, not one generic text.** Classification in `main.js`: (a) `indexedDB` missing or the error carries `InvalidStateError`/`UnknownError`/`NotAllowedError` or names `indexedDB`/`IDB` → „Der Speicher der App ist nicht verfügbar.“; (b) `QuotaExceededError` → „Der Gerätespeicher ist voll.“; (c) everything else → „Ein unerwarteter Fehler ist aufgetreten.“. Reason: these are the three cases that actually occur on the iPhone (private mode, full storage, broken precache/module) and each has a different next step. *Alternative:* one line "start failed" plus raw text – rejected, because exactly that triggers the P1. The detection is a pure function and unit-testable; it does not promise a perfect diagnosis but the best available classification.

2. **One pattern, three surfaces – shared anatomy instead of a shared component.** Every surface has: heading (what), a cause line (why), an action line (what now), exactly one primary action and optionally „Technische Details“ as `<details>`. The implementation stays separate (`boot.js`, `main.js`, `app.js`) because the watchdog script cannot import, and a shared renderer would bind the boot capability to the module. *Alternative:* a web component for all three – rejected (module dependency in the watchdog, more code than benefit).

3. **The watchdog escalates via an attempt counter in `sessionStorage`.** `boot.js` reads `wedge.bootReloads`, increments it on a click on „Erneut laden“ and clears it on `wedge:booted`. From the second failure on, the cause line changes to „Auch nach dem Neuladen wurde die App nicht geladen. Öffne sie mit Internetverbindung, damit sie sich speichern kann, und lade danach neu.“ Reason: the counter must survive a reload but must not apply longer than the session; `sessionStorage` is per tab, without cleanup logic. *Alternative:* URL parameter – rejected (changes the address the user can share/save); `localStorage` – rejected (would escalate wrongly after weeks). If `sessionStorage` is locked (private mode), the first text remains – no error, only no escalation.

4. **One CSS token `--safe-bottom` makes the safe area testable.** `:root { --safe-bottom: env(safe-area-inset-bottom, 0px); }`; the error surfaces use `padding-bottom: calc(16px + var(--safe-bottom))`. Playwright can set `--safe-bottom: 34px` and measure the action without emulating an iOS device. *Alternative:* `env()` directly in the rule – rejected because it is always 0 px in desktop Chromium and the assurance would therefore not be checkable.

5. **Time limit 15 s for „Wird vorbereitet …“, but only without a running installation.** A rejected `register()` promise or `ready` rejection leads immediately to the error state. Likewise after 15 s without an `active`/`installing`/`waiting` worker. If an installing or waiting registration exists, „Wird vorbereitet …“ stays and the check is scheduled again. Reason: the first install precaches the Vosk model; a fixed short deadline would wrongly report a healthy first start as broken, while a hanging registration would never end. The 15 s lie above the boot wait and are still terminally experienced on the spot. *Alternative:* 8 s fixed – rejected (false negatives on first install); no deadline at all – rejected (the P1 itself).

6. **Severity follows the error type, not the color.** `state.syncError` (sync rejected, server unreachable) renders the banner on the neutral `--surface` surface with a `--warning` accent; `state.error` (data/load error) keeps the danger surface. Reason: a sync error leaves the data local, a load error can mean access to data; the same red surface for both teaches the user to ignore red. The sync message becomes „Sync abgelehnt: Server-URL und Secret prüfen. Daten bleiben lokal.“ – the HTTP code is not an action.

7. **Banner and status line are announced only on a real change.** `renderStatus` creates the node once (`ensureStatusBar`) and only patches the text; the banner stays in the DOM with the same message and is not replaced. A dismiss remembers the specifically closed message (`state.dismissedError`), not "banner off" – a new error appears again. Reason: `aria-live` regions announce every DOM replacement; the critique measures exactly that (`app.js:714`). *Alternative:* `aria-live="off"` – rejected, then real state changes would be lost.

## Risks / Trade-offs

- **Classification is a heuristic:** An unknown IndexedDB error lands at "unexpected error". That is more honest than a wrong cause but less concrete than a real diagnostic code (which stands behind details).
- **Immediate error on rejected registration:** On a slow first start, `register()` can briefly fail and succeed on retry; the error state is therefore provided with „Erneut versuchen“ and not final.
- **SessionStorage counter:** In private mode without storage the watchdog does not escalate; the base explanation remains correct.
- **Amber banner on `--surface`:** Contrast must be checked with the existing `--warning` (≥4.5:1 on `#1f2937`); the E2E spec measures it instead of relying on the token.
- **`role="alert"` for the banner:** A newly inserted alert interrupts VoiceOver; therefore insert only for a new message, not on every render.
