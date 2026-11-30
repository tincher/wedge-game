# Tasks

## Group 1 — Target and actual slot (P1)

- [x] 1.1 `app/src/ui/sessionView.js`: render `.target-line` (`Ziel <n> <unit>`, `aria-label` `Ziel-Distanz <n> <unit>`, not in a live region) as a permanent block in the display of `AWAITING_RESULT` and `CONFIRMING_COUNTDOWN`; include `CONFIRMING` (legacy path). The big number keeps `.input-display`/`.confirm-value`, receives the label `.display-label` „Ist“ in `AWAITING_RESULT` and an `aria-label` `Ist-Distanz <n> <unit>`.
- [x] 1.2 `app/src/ui/sessionView.js`: name the prefill visibly — hint `Ziel übernommen` as its own node below the number (outside `.input-display`, so that existing text assertions of the specs remain unchanged), as long as the value still equals the target; remove it on the first digit, `⌫`, ±1/±5. `C` clears the actual input (`0`, „Weiter“ disabled) and no longer restores the target; the target line stays in all cases.
- [x] 1.3 `app/src/style.css`: `.target-line` (1rem, `tabular-nums`, `#9ca3af`, fixed spacing to the number), `.display-label` in the existing label typography; no new token.
- [x] 1.4 Vitest `app/src/ui/sessionView.test.js`: target line present in `awaiting-result` and `confirming-countdown` and unchanged while typing, `Ist` label, `Ziel übernommen` appears/disappears, `C` clears the actual input, `aria-label` of both slots.

## Group 2 — Voice status in the display block (P1)

- [x] 2.1 `app/src/ui/sessionView.js`: move `.voice-status` into the display block directly below the big number (all session states), `role="status"`/`aria-live="polite"`, `.voice-dot` as a second cue; with enabled voice and no recording `Sprache bereit`, with disabled voice no line.
- [x] 2.2 `app/src/ui/app.js`: adapt `updateSessionViewInPlace` to the fixed position/fixed presence of the line (no structural render just because of the status); the height remains reserved.
- [x] 2.3 `app/src/style.css`: `.voice-status` 1rem/`#9ca3af` in the display block, `.voice-dot` with pulse animation and `@media (prefers-reduced-motion: reduce) { animation: none }`; reserved minimum height.
- [x] 2.4 Vitest `app/src/ui/sessionView.test.js`: position in the display block, roles/`aria-live`, `Sprache bereit` vs. no line, `.voice-dot` present.

## Group 3 — Verdict and undo (P1)

- [x] 3.1 `app/src/state/sessionMachine.js`: add event `restoreShot` (context `targetDistance`, `inputValue`) for `AWAITING_RESULT`; extend `sessionMachine.test.js` with the transition.
- [x] 3.2 `app/src/ui/app.js`: keep the last saved shot in the session state (`lastSavedShot`), compute the verdict via `isWithinTolerance` from `app/src/logic/stats.js` with the session threshold (deviation `Math.round(|actual − target|)`), copy `✓ Innerhalb · <n> <unit>` / `✓ Innerhalb · genau` / `– <n> <unit> daneben`.
- [x] 3.3 `app/src/ui/app.js`: `#undo-shot` handler — `deleteShot(lastSavedShot.id)`, `refreshSessionShots`, machine via `restoreShot` to the target/actual of the deleted shot, announce the target again via `announceWhileMuted(() => announceTarget(...))`, render anew; remove the verdict on countdown start and session end; draw no new target.
- [x] 3.4 `app/src/ui/sessionView.js`: `.shot-feedback` with `.shot-verdict` (`role="status"`) and `#undo-shot` (≥44 px, `aria-label` „Letzten Schlag rückgängig machen“) in `AWAITING_RESULT`, only when a shot is saved; do not render in the countdown and before the first shot.
- [x] 3.5 `app/src/style.css`: `.shot-feedback` below the number, `.shot-verdict` 0.875–1rem, `#undo-shot` secondary and ≥44 px, no wrapping at 320 px.
- [x] 3.6 Vitest `app/src/ui/app.test.js` and `app/src/ui/sessionView.test.js`: verdict inside/outside/exact, undo deletes exactly one shot, restores target and prefill, header counts back, URL stays the session, no undo before the first shot/in the countdown.

## Group 4 — Layout contract for small screens (P2)

- [x] 4.1 `app/src/style.css`: cap the big number against the viewport height (setup range pattern, e.g. `min(5rem, 18vh)`), numpad `max-height` + compressible keys instead of a fixed `aspect-ratio`, the display block may shrink.
- [x] 4.2 `app/src/style.css`: anchor the primary action (`.session-actions`/`#submit-input`, `.confirm-actions`/`#confirm-shot`) above `env(safe-area-inset-bottom)`, content above it scrollable, no horizontal overflow at 320 px and 200 % text.
- [x] 4.3 Vitest/visual check: bring existing `sessionView.test.js` expectations for label/position in line; no structural change to `.session-header` (`#end-session` stays in the header).

## Group 5 — E2E regression

- [x] 5.1 New `app/e2e/session-target.spec.js`: target line in numpad and countdown, named prefill, verdict inside/exact, `#undo-shot` deletes exactly one shot (store `shots` via `readStore`), undo restores target/prefill, no undo before the first shot/in the countdown, voice status in the display block at 390×844/375×667/320×568, `Sprache bereit` vs. no line, `#submit-input` completely in the viewport at 375×667/320×568/200 % text. Helpers: `installVoiceMocks`, `enableVoice`, `startSession` from `app/e2e/helpers/voiceMocks.js`, `openSettings`, `addClub`, `readStore` from `app/e2e/helpers/settings.js`.
- [x] 5.2 `app/e2e/navigation-hub.spec.js`: replace the three "no `#undo-shot`" assertions with "`#undo-shot` lies in `.shot-feedback` after a saved shot"; leave all other navigation/key-figure scenarios unchanged.

## Group 6 — Verification

- [x] 6.1 `DESIGN.md`: make the display rule more precise to two slots (small target line + big actual number, capping against viewport height), document the position of the voice status in the display block and the verdict/undo window; no new token.
- [x] 6.2 Gate: `cd app && npm run build && npm run test:e2e && npm test` — build exit 0, E2E 0 failures including `session-target.spec.js`, vitest green. The existing specs `session-flow.spec.js`, `session-input.spec.js`, `voice-input.spec.js`, `voice-session.spec.js`, `navigation-hub.spec.js`, `setup-card.spec.js`, `session-tolerance.spec.js`, `csv-export.spec.js`, `sync.spec.js`, `offline.spec.js` stay green.
- [x] 6.3 `openspec validate session-target-context --strict` succeeds.
- [x] 6.4 Final gate (exact): `export PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg" UV_NO_CONFIG=1` and `cd app && npm run build && npm run test:e2e && npm test` as well as `varlock run -- uv run --project server pytest -q` — build exit 0, E2E 0 failures, both test suites green.
