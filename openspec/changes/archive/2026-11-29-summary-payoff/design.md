# Design

## Context

`app/src/ui/statsView.js` renders the summary from `session`, `shots` and `settings.unit`. Every shot carries its own `unit` and `syncStatus`; `computeStats` and `isWithinTolerance` (`app/src/logic/stats.js`) already decide the hit quality exactly in the display unit. There is no CSS rule for the shot list; the browser renders it. Deletion calls `deleteShot` directly, without a way back. The editor replaces a cell with a native number field.

The critique of 2026-11-28 (19/40) documents three wrong numbers (60 m → „60 yd“, 5 m → „5 yd“), a 32-px one-tap delete path without undo, a missing per-shot verdict, an unstyled table that breaks at 320 px and 200 % text, and a raw field with iOS zoom. This change fixes exactly these points.

## Goals / Non-Goals

**Goals:**
- Every displayed distance is correct in the display unit and inseparable as number + unit; the tolerance names stored value and display.
- Every shot carries its verdict (inside/outside, deviation, direction) – decided exactly, legible without mental arithmetic.
- The shot list uses the design system metric and stays without horizontal overflow and without browser zoom at 320 px and 200 % text.
- Editing is a styled state with unit, validation and conversion back into the stored unit.
- Deletion is no longer one-tap but lies in the editor and can be undone for about 5 s.

**Non-Goals:**
- No redesign of the header, the cards, the by-club table or the footer.
- No change to `computeStats` semantics, `session-tolerance` or the threshold fields.
- No server/schema topic: deleted shots are still not synced to the server (existing behavior), undo is purely local.

## Decisions

1. **Conversion at rendering, never at storage.** `statsView` formats every distance via `displayValue(shot.x, shot.unit, unit)`; `shot.unit`, `targetDistance` and `actualDistance` remain untouched. Reason: stored sessions are immutable measurement data, the display unit is a setting – a migration would rewrite historical values and change the export. *Alternative:* normalize values into the active unit when saving – rejected (data loss on unit change, export/sync semantics affected).

2. **One formatter for decimal places, `displayValue` remains the integer formatter.** New in `logic/units.js`: `formatDistance(value, fromUnit, toUnit, { maxFractionDigits = 1 })` with `Intl.NumberFormat('de-DE')` (comma, at most one digit, no `,0`). The tolerance uses it for the stored value **and** the display equivalent; the rows and the avg deviation remain integer (`displayValue`) so that the table stays quiet. Reason: only the tolerance was demonstrably rounded wrongly (5,47 → 5); a decimal value in every row would make the densest surface of the app unreadable.

3. **The deviation is formed from the displayed values, the verdict from the exact ones.** `verdict = isWithinTolerance(shot, …)` (unrounded); `Δ = displayValue(actual) − displayValue(target)`. This way every row adds up: 66 yd and 77 yd yield "11 yd", not "10,9". The direction („zu weit“/„zu kurz“) is carried by the sign, the number stays without "+"/"−"; if the exact deviation is smaller than 1 display unit, the magnitude is shown with one decimal place (`× 0,4 yd zu kurz`), so that a miss never appears as "0 yd". Reason: the critique demands an exact decision **and** traceable numbers; the rounding difference to the decision is visible only in the edge case and is then spelled out. *Alternative:* Δ always with one decimal place – rejected (rows contradict the subtraction of the two visible numbers).

4. **The mark carries the verdict as text, color is reinforcement.** `✓` (Sight Green, font) or `×` (Flag Shadow) plus screen-reader-only „Innerhalb der Schwelle“ / „Außerhalb der Schwelle“; no second surface, no badge. Reason: color alone is not a carrier (critique/"Sam"), and DESIGN.md allows green only as a font color.

5. **Deletion moves into the editor; undo instead of a modal.** In the idle row exactly one quiet action remains („Bearbeiten“, 44 px, accessible name „Schlag 4 bearbeiten“). The editor offers „Speichern“ (primary), „Abbrechen“ and „Löschen“ (danger) in its own sub-row. After deletion the existing `.undo-snackbar` appears with an about 5 s window and restores the **remembered record** via `restoreShot` (db.put, same ID, same `syncStatus`). Reason: the critique demands "away from the red column, undo instead of a modal"; a shot is a measurement, not master data – the club page's confirmation dialog would be a second click for the same protection that undo gives more cheaply. *Alternative:* confirmation dialog as with clubs – rejected (modal for 12 rows, no way back after confirmation).

6. **Editor as a sub-row, not as a cell replacement.** When editing, a second row (`<tr class="shot-edit-row">`) appears below the data row with field + unit suffix, below it the three actions. The data row stays visible; its height and that of the neighboring rows do not change. Reason: the reported defect is exactly the reflow (36 → 68 px, neighboring rows wrapping) that a cell replacement produces. The field uses the `input-field` token (1 rem ⇒ no iOS zoom) and is ≥44 px.

7. **Saving converts back, validation instead of a silent no-op.** The editor shows the display unit; `statsView` converts the entered value with `convert(value, displayUnit, shot.unit)` and passes it to `onUpdateShot` (unrounded; existing `updateShot` semantics set `syncStatus: 'pending'`). Empty, 0, negative or non-numeric: no write, `role="alert"` error, `aria-invalid="true"`, focus stays in the field. Reason: a value that reads "77 yd" in the table must not be stored as 77 m; a rejected save must be visible.

8. **Reflow via a container query in `em`, not via a px media query.** The table lies in `.shots-table-wrap { container-type: inline-size }`; below about 20 em (320 px at a 16 px root, 390 px at 200 % text) every row becomes two lines ("Ziel → Ist", below "Ergebnis + Aktion"). A px media query would not apply at 200 % text – exactly the reported defect (layout grows to 634 px, browser zooms to 0,61×). Number and unit stand in a `nowrap` span, so that "112 / yd" no longer separates. *Alternative:* rebuild as cards/grid in JS – rejected (table semantics and column heads are retained).

9. **No more `#` count column.** The row number lives only in the accessible name („Schlag 4 bearbeiten“) and in the undo message („„Schlag 4“ gelöscht.“). Reason: the critique names the number as a wasted column; the order is not golf information. The message nonetheless stays unambiguous because it names the moment of deletion.

## Risks / Trade-offs

- **Two-line reflow at 390 px and 200 % text:** The table becomes taller; that is intended (text grows instead of shrinking) and costs scrolling.
- **Δ from displayed values:** At 0,5 boundaries the displayed deviation can differ by 1 from the exact one; the hit decision stays exact, and the edge case below 1 unit is spelled out with decimals.
- **Undo window is purely in memory:** A reload within the 5 s loses the undo option (as with the clubs). The shot is then finally deleted; that is the deliberate limit.
- **No server undo:** If the shot was already `synced`, it remains on the server; `restoreShot` writes `syncStatus` back unchanged, so that undo does not create a second upload. The server behavior is unchanged and not part of this change.
- **Container query:** presupposes a modern browser (iOS 16+, Chromium 105+); the app runs anyway as a PWA on current devices, the fallback is the four-column table.
