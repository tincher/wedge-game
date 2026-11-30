# Tasks

## Group 1 — Unit truth (P0)

- [x] 1.1 `app/src/logic/units.js`: `formatDistance(value, fromUnit, toUnit, { maxFractionDigits = 1 })` with `Intl.NumberFormat('de-DE')` (comma, at most one digit, no `,0`); `displayValue` remains unchanged as the integer formatter. Extend `app/src/logic/units.test.js` (5 m → „5,5 yd“, same unit → no second value, 100 yd → „91,4 m“).
- [x] 1.2 `app/src/ui/statsView.js`: render target/actual per row via `displayValue(shot.x, shot.unit, unit)`; meta line „Entfernungen in Yards“/„Entfernungen in Metern“ immediately below the header; tolerance line „Toleranz: ±5 m · 5,5 yd“ (same unit: „±5 yd“; percent: „10 % der Ziel-Distanz“).
- [x] 1.3 `app/src/style.css`: `.stats-unit` as a quiet meta line (0.8125rem, Flag Shadow); no new surface.

## Group 2 — Verdict per shot (P1)

- [x] 2.1 `app/src/logic/stats.js`: export `shotVerdict(shot, options)` — exact decision via `isWithinTolerance`, Δ from the displayed values, direction „zu weit“/„zu kurz“, decimal case below 1 unit; leave `computeStats` unchanged. Extend `app/src/logic/stats.test.js` (edge case 5,4/5,6 yd at 5 m, Δ 0, rounding).
- [x] 2.2 `app/src/ui/statsView.js`: remove column `#`, header `Ziel · Ist · Ergebnis · Aktion`; result cell with mark `✓`/`×` (Sight Green/Flag Shadow as font), visible delta and direction, screen-reader text „Innerhalb der Schwelle“/„Außerhalb der Schwelle“; row action `aria-label="Schlag <n> bearbeiten"`.
- [x] 2.3 `app/src/style.css`: `.shot-verdict`, `.verdict-mark` (font, no surface), `tabular-nums`.

## Group 3 — Table in the design system and reflow (P1)

- [x] 3.1 `app/src/style.css`: `.shots-table` with the `stats-table` metrics (0.9375rem, 10px 8px, hairline, muted 500 heads); `.distance` as a `nowrap` span; actions ≥44 px with ≥12 px spacing.
- [x] 3.2 `app/src/style.css`: `.shots-table-wrap { container-type: inline-size }`, container query below ~20em for the two-line row („Ziel → Ist“, below „Ergebnis + Aktion“); at 200 % text the same rule applies, no px breakpoint.
- [x] 3.3 `app/src/ui/statsView.js`: place `table` in `.shots-table-wrap` and output cells with `<span class="distance"><span class="value">…</span> <span class="unit">…</span></span>`.

## Group 4 — Editor state (P1)

- [x] 4.1 `app/src/ui/statsView.js`: editor as its own sub-row `<tr class="shot-edit-row">` with field (token `input-field`, 1rem, ≥44 px), unit suffix, actions „Speichern“/„Abbrechen“/„Löschen“; data row stays visible and height-stable.
- [x] 4.2 `app/src/ui/statsView.js`: validation on save — empty/0/negative/non-numeric: no callback, `role="alert"` message „Bitte eine Distanz größer als 0 eingeben.“, `aria-invalid="true"`, focus in the field; valid: `convert(value, unit, shot.unit)` and `onUpdateShot(shotId, { actualDistance })` unrounded.
- [x] 4.3 `app/src/style.css`: `.shot-edit-row`, `.shot-edit-input` (Night Turf, 1px, 10px radius, 1rem, ≥44 px), stacked actions with ≥12 px spacing; `.error` for the message.

## Group 5 — Safe deletion with undo (P0)

- [x] 5.1 `app/src/repos/shotsRepo.js`: `restoreShot(shot)` (db.put of the remembered record, same ID/`syncStatus`); extend `app/src/repos/repos.test.js` (restoring changes no other records, `synced` stays `synced`).
- [x] 5.2 `app/src/ui/app.js`: `handleDeleteShotFromStats` remembers the record before deletion, keeps it in state for ~5 s, renders the snackbar and offers `onUndoDeleteShot`; undo calls `restoreShot` + `refreshSessionShots`; focus after deletion on „Rückgängig“, after undo on the row action; the window ends when leaving the view.
- [x] 5.3 `app/src/style.css`: `.undo-snackbar` in the summary (existing look, `role="status"`), undo button ≥44 px.
- [x] 5.4 `app/src/ui/statsView.test.js`/`app/src/ui/app.test.js`: idle row without delete action, deletion from the editor, snackbar text, undo call and focus.

## Group 6 — Browser regression

- [x] 6.1 Write `app/e2e/summary-payoff.spec.js`: meters session in yards/meters (`seedSecurityData`), exact verdict at the 5-m threshold, idle rows without deletion + undo, editor metric/validation/conversion, 320 px and 200 % text; helpers `app/e2e/helpers/voiceMocks.js`, `app/e2e/helpers/settings.js`, `app/e2e/helpers/securityData.js`.
- [x] 6.2 `cd app && npm run test:e2e` green, including `summary-payoff.spec.js` and the existing `navigation-hub.spec.js`, `session-tolerance.spec.js`, `csv-export.spec.js`, `security.spec.js`, `setup-card.spec.js`.

## Group 7 — Verification

- [x] 7.1 `DESIGN.md`: refine the shot list as a verdict list (four columns, result anatomy, two-line reflow, deletion only in the editor) — no new token.
- [x] 7.2 `openspec validate summary-payoff --strict` successful.
- [x] 7.3 Final gate: `cd app && npm run build && npm test && npm run test:e2e` — build exit 0, Vitest green, E2E 0 failures.
