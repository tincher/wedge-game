# Design

## Context

The running session (`app/src/ui/sessionView.js`, orchestration in `app/src/ui/app.js`) has five visible states: `announcing`, `awaiting-result`, `confirming-countdown`, `confirming` (legacy path) and `session-ended`. The hands-free start skips `announcing` and lands directly in `awaiting-result`; after a saved shot the machine switches `confirming-countdown → announcing → awaiting-result` and renders anew. Today the big number is prefilled with the target in `awaiting-result` and is replaced on the first digit tap; the target node exists only in the `announcing` branch, which the real flow never renders. `#undo-shot` was removed in `navigation-history-hub` as dead code, because it hung only in the unreachable `announcing` branch; the undo action itself was never reachable, not wrong.

The critique (22/40) demands exactly two things: the target context at the moment of decision and a verdict per shot that also carries the correction. The session threshold is already defined exactly (`app/src/logic/stats.js`, `isWithinTolerance`), the database can delete shots (`deleteShot`), and the TTS announcement is available via `announceWhileMuted`.

## Goals / Non-Goals

**Goals:**
- Target and actual are visible simultaneously and separately named in every capturing state; no state change silently changes the meaning of the big number.
- The voice status is visible in the display block, above the fold, as a live region and with a second, not purely colour-based cue.
- Every saved shot receives a verdict by the session threshold and is revocable until the next shot; undo restores target and value.
- The primary action stays completely within the viewport at 375×667, 320×568 and 200 % text.

**Non-Goals:**
- No confirmation for „Beenden“, no new summary or editing flow (the existing correction in the statistics remains).
- No change to tolerance/sync/export semantics, no new screens or tokens.
- No timer/bar redesign of the countdown; the text remains „Wird in 3 Sekunden gespeichert …“.
- No rebuild of the setup, no new bag functions, no typography correction (Arial vs. `system-ui`).

## Decisions

1. **Two permanent slots: small target line, big actual number.** The target line (`.target-line`, 1rem, `tabular-nums`, `#9ca3af`) stands in the display block above the number and is rendered in every capturing state — also in the countdown and after saving. The big number keeps its 5rem role, but always shows the actual distance and carries a label (`.display-label` „Ist“; in the countdown „Erkannte Distanz“/„Eingegebene Distanz“ remain). Reason: the defect was not the prefill, but that target and result used the same element. Two slots solve recall (H6), change of meaning (H4) and the empty confirm screen in one. *Alternative:* target only as a placeholder in the input field — rejected (disappears on the first tap, exactly the reported defect).

2. **The prefill remains but is named; `C` clears only the actual input.** The user still starts at the target and nudges with ±1/±5 (praised by the critique as the right physical model). As long as the value is unchanged, `Ziel übernommen` stands below the number; the first change removes the hint. `C` resets the actual input to empty/`0` and leaves the target line untouched. Reason: the previous `C` behaviour (restore target) was only necessary because the target otherwise disappeared; with a permanent target line, the default meaning of `C` (clear) is the more honest one. *Alternative:* `C` keeps "restore target" and is renamed — rejected (second special meaning, additional labelling).

3. **The voice status moves into the display block and reserves height.** It stands directly below the big number (not after the primary action), carries `role="status"`/`aria-live="polite"` and a dot that pulses during active recording (`prefers-reduced-motion: reduce` switches the animation off). With enabled voice and no running recording, `Sprache bereit` stands there, so that "voice off" (no line) and "voice on, but idle" are distinguishable. Reason: the line was the last DOM node and below the fold at 375×667/320×568; the position in the display block keeps it above the fold in every state, and the reserved height prevents jumping between „Hört zu …“ and „Sprache bereit“. *Alternative:* status sticky at the bottom edge — rejected (shrinks the numpad further and stays at the edge).

4. **Verdict and undo stay visible until the next shot, not 2–8 seconds.** The saved shot is the answer to "did I hit it?"; it must not disappear after a fixed time, and a timer would compete with the next announcement and the next countdown for the same region. The verdict (`.shot-verdict`, live region) and `#undo-shot` (≥44 px, accessible name „Letzten Schlag rückgängig machen“) stand in the `.shot-feedback` block below the number and are replaced with the next save or removed at session end. *Alternative:* 2 s verdict + 5 s undo — rejected (two timers, not deterministically testable, and the answer disappears before the user has put the club down).

5. **Verdict exactly by the session threshold, deviation rounded.** The decision uses `isWithinTolerance` with the session's `{toleranceMode, tolerance, toleranceUnit, displayUnit}` (no rounding), the displayed deviation is `Math.round(|actual − target|)` in the session unit. Copy: `✓ Innerhalb · 2 yd`, `✓ Innerhalb · genau` at 0, `– 7 yd daneben`. Reason: the summary must not judge differently from the line in the flow; the rounding affects only the display of the number, not the hit decision. *Alternative:* own percentage/absolute logic in the view — rejected (two truths).

6. **Undo deletes exactly one shot and returns to the same target.** The handler deletes the last saved shot via `deleteShot`, reloads the shots (header counts back), sets the machine to `awaiting-result` with `targetDistance` = target of the deleted shot and `inputValue` = deleted actual distance and announces this target again. A new target is drawn only at the next save. Reason: undo is a correction, not a restart; without a new announcement, screen (old target) and last spoken target (new target) would diverge. *Alternative:* undo additionally discards the already drawn next target and draws anew — rejected (changes the target distribution and the announcement order without benefit).

7. **`#undo-shot` returns — with a defined window and visible reference.** The earlier decision "no in-session undo" removed dead code, not a function. This undo hangs on a really saved shot, is visible only in `awaiting-result` after a save (not in the countdown, not before the first shot) and stays until the next shot. This collides with the existing E2E scenario "Undo is removed from the session view". OpenSpec does not allow dropping a scenario from a MODIFIED requirement (the archive would lose it); therefore the history-hub requirement is replaced in the `e2e-tests` delta spec via REMOVED and taken up again as a new ADDED requirement with all scenarios except the undo assurance (behaviour is checked by `session-target.spec.js`). *Alternative:* name undo differently („Letzten Schlag verwerfen“), so that the old assurance stays literally true — rejected (the critique and the user language say „Rückgängig“, and the old assurance was a deliberate decision against dead code, not against the function).

8. **Layout: cap the number, limit the numpad, anchor the primary action.** The 5rem are capped against the viewport height (e.g. `min(5rem, 18vh)` or an equivalent rule), the numpad gets `max-height` and may compress its keys instead of forcing a fixed `aspect-ratio`, and the action block stays visible above `env(safe-area-inset-bottom)` at the bottom edge (sticky), while the content above scrolls. Reason: at 200 % text the number is 160 px high while the numpad stays unchanged; the action slipped to y 897 at 844 px viewport. The capping follows the setup range rule already in use. *Alternative:* let only the page scroll — rejected (the one-thumb rule demands the action in the thumb area, not at the end of the document).

9. **The countdown remains what it is in content.** 3 seconds, `Korrigieren` aborts, `Bestätigen` saves immediately; the target line makes the decision possible without rebuilding the countdown. A visual drain bar or another countdown text is deliberately not part of this change. *Alternative:* countdown as "last chance" with a bar — rejected (separate change, no prerequisite for the target).

## Risks / Trade-offs

- **Undo stays visible for a long time:** After the first shot, `Rückgängig` is permanently in the display block until the next shot is saved. That is intended (correction without time pressure), but can be perceived as an additional action next to the numpad. Countermeasures: secondary look, 44 px, position above the numpad instead of in the thumb path at the bottom, unambiguous accessible name.
- **Repeated announcement on undo:** An undo announces the restored target again (microphone muted during TTS, active again afterwards). That is a short additional sound, but prevents the divergence between hearing and screen.
- **Undo after sync:** Within the window a shot is practically never synced (auto-sync runs only at session end). Should it be, undo deletes locally; the server keeps it — the existing sync semantics (no delete protocol) are not changed.
- **Capping of the number:** At 200 % text the big number becomes smaller than 160 px; the target line and the label stay in rem and grow along. That is the deliberate trade so that the primary action stays visible.
- **`C` changes its behaviour:** Whoever was used to `C` as "restore target" now finds the target permanently above. No data loss, but a behaviour change that the spec explicitly names.
