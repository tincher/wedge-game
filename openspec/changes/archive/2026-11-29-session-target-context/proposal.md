# Proposal

## Why

The critique (22/40) names one defect: **target and result are never there at the same time, and a stored shot is neither assessable nor reversible.**

- **P1:** The first digit tap replaces the preselected target; in the countdown it is missing entirely (no target node, 400 px of empty space), and the 80-px number is unlabeled (`labels: []`).
- **P1:** `.voice-status` is the last DOM node (y 808, 14 px) and lies below the fold at 375×667 and 320×568.
- **P1:** After saving, only `0 Schläge` → `1 Schläge` changes; there is no verdict and no undo after the 3-second window.
- **P2:** „Weiter“ ends at y 715 at 375×667 (viewport 667), at 200 % text at y 897 (viewport 844).

The change makes target and result always visible and every stored shot assessable and reversible — without a redesign, without new screens, without a semantic change.

## What Changes

- **Two fixed slots instead of one changing number.** Above the large number, a small target line stands permanently in every capturing state: `Ziel 76 yd` (label, value, session unit). The large number shows exclusively the actual distance and carries its own label: `Ist` in the input, `Erkannte Distanz`/`Eingegebene Distanz` in the countdown. Tapping, `⌫`, `C` and the countdown never change the target line.
- **The preselection is named.** As long as the input still corresponds unchanged to the target, `Ziel übernommen` stands below it; the first change removes the hint. `C` empties the actual input (display `0`, „Weiter“ blocked) and no longer restores the target — the reference stays visible anyway.
- **Voice status moves into the display block.** Directly below the large number, 1rem, with `role="status"`/`aria-live="polite"` and a pulsing dot as a second cue (no animation with `prefers-reduced-motion: reduce`). States: `Hört zu …`, `Erkennt …`, `Modell wird geladen …`, `Fehler`; with enabled but idle capture `Sprache bereit` (distinguishes "off" from "on, but idle"). The line has reserved height in every state and lies within the viewport without scrolling at 375×667 and 320×568.
- **Verdict and undo after every save.** Below the number, for exactly this shot, `✓ Innerhalb · 2 yd` or `– 7 yd daneben` appears (deviation |actual − target|, rounded; hit decision exactly per session threshold) as a live region, next to it `Rückgängig` (`#undo-shot`, ≥44 px). Both stay visible until the next shot is stored or the session is ended — no 3-second window. „Rückgängig“ deletes exactly the last shot (also in IndexedDB), counts the header back, leaves the session open and shows the target of the deleted shot again with the deleted actual distance as preselection; this target is announced again, a new target is only drawn on the next save.
- **Layout contract for the shot loop.** The large number is capped against the viewport height, the numpad gets a maximum height instead of a fixed aspect ratio, and the primary action („Weiter“/„Bestätigen“) stays fully within the viewport above `env(safe-area-inset-bottom)` — also at 375×667, 320×568 and 200 % root font size, without horizontal overflow. Target line and voice status stay visible without scrolling; only the content in between may scroll.

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `practice-session`: target/actual slots in every state, named preselection, voice status in the display block, shot verdict and undo until the next shot, layout contract for the primary action and small viewports.
- `e2e-tests`: new Playwright spec `app/e2e/session-target.spec.js` for target context, verdict, undo and viewport geometry; the history hub requirement is replaced because its scenario "no `#undo-shot`" no longer applies with the new shot undo (OpenSpec does not allow removing individual scenarios from a MODIFIED requirement).

`voice-shot-entry` remains untouched in content: the recognition, confirmation and TTS rules do not change, only the placement of the status line (specified in `practice-session`). `session-tolerance`, `session-stats`, `shot-sync` and `session-export` remain unchanged.

## Impact

- **App:** `app/src/ui/sessionView.js` (target line, display label, `Ziel übernommen`, verdict/undo, voice line in the display block, `C` empties), `app/src/ui/app.js` (last stored shot, verdict calculation via `isWithinTolerance`, `#undo-shot` handler with deletion and target restoration, in-place updates), `app/src/state/sessionMachine.js` (event for restoring target and preselection), `app/src/style.css` (target line, verdict, undo, voice dot, height capping, numpad max height, anchored primary action).
- **Tests:** new `app/e2e/session-target.spec.js`; adaptation of `app/e2e/navigation-hub.spec.js` (undo assertion), `app/e2e/session-input.spec.js` (target line and `C`), possibly a comment/assertions in `app/e2e/session-flow.spec.js`; Vitest `app/src/ui/sessionView.test.js`, `app/src/state/sessionMachine.test.js`, `app/src/ui/app.test.js`.
- **Design:** `DESIGN.md` refines the display rule (two slots instead of "exactly one number per view") and the position of the voice status; no new token.
- **Out of scope:** confirmation for „Beenden“ (the own undo path fixes the reported defect, the abruptness remains open), plural `1 Schläge`, verb „Weiter“, `aria-label` for `⌫`/`C`, next-step text on voice error, visual countdown bar, changes to setup, statistics/edit table, tolerance/sync/export semantics and the font finding (`overused-font`, Arial vs. `system-ui`).
