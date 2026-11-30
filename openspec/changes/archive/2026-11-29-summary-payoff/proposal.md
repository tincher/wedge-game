# Proposal

## Why

The Impeccable critique of the session summary (`docs/critiques/2026-11-28-stats.md`, 19/40, „Poor (top edge)“) names two trust defects and three finish defects on the screen whose only job is honest data and a safe look at the individual shot:

- **P0 – wrong unit:** `statsView.js` prints the stored magnitude with the display unit (`${shot.targetDistance} ${unit}`). A session stored in meters (target 60 m, actual 70 m) reads as `60 yd / 70 yd` with display unit yards, i.e. 5,6 yd too short; the tolerance line does convert but rounds 5 m → **5 yd** (`Math.round`, exactly 5,47). Three numbers on one screen are silently falsified.
- **P0 – one-tap deletion:** 12 × „Löschen“ at 76,9×32 px in `#dc2626`, 4,2 px next to „Bearbeiten“; one click removes the shot without a dialog, without a snackbar, without a way back (`statsView.js:130–132`). The hit rate changes unnoticed and irrevocably.
- **P1 – no verdict per shot:** The table shows only `# / Ziel / Ist / Aktionen`. Whoever wants to know which two shots missed the 83 % does 12 subtractions in their head, while "Aktionen" is the boldest font in the table.
- **P1 – table without a design system:** No CSS rule exists for `.shots-table`; measured 16 px/700, 1 px cell padding, 36 px row height. At 320 px target/actual wrap to 47,8 px and „112 yd“ separates the unit; at 200 % text the layout viewport grows to 634 px (the browser zooms to ~0,61×) – the text setting is bypassed.
- **P1 – raw field in the editor:** A native `input[type=number]` (white, 13,33 px Arial, 21 px high, without a unit) is focused, zooms iOS in, grows to 68 px row height and shifts the neighboring rows; „Speichern“ is 32 px high, and an empty or 0 value silently does nothing.

The change turns the admin view into the payoff screen it should be: **the numbers are right in every unit, every shot carries its verdict, and deletion is no longer the loudest thumb path.** No redesign of the rest of the screen.

## What Changes

- **Unit truth:** Every distance in the shot list runs through `displayValue(shot.x, shot.unit, unit)`; the absolute tolerance shows its stored value with at most one decimal place **and** the converted display (`Toleranz: ±5 m · 5,5 yd`, with the same unit only `±5 yd`, in percent mode `Toleranz: 10 % der Ziel-Distanz`). The display unit is named exactly once (`Entfernungen in Yards`).
- **Verdict instead of administration:** The `#` column is dropped; the shot list becomes `Ziel · Ist · Ergebnis · Aktion`. „Ergebnis“ carries a mark (`✓`/`×`), the magnitude of the deviation and the direction (`✓ 2 yd zu kurz`, `× 8 yd zu weit`); the decision comes exactly from `isWithinTolerance`, never from the rounded display.
- **Table in the system:** `.shots-table` inherits the `stats-table` metrics (0,9375 rem, 10×8 px, hairline, muted 500 heads), `tabular-nums`, ≥44 px actions with ≥12 px spacing and the "Unit Stays Attached" rule. Below four columns (320 px or 200 % text) the row becomes two lines instead of being truncated or zoomed.
- **Editor as its own state:** The edit click opens an editor sub-row with the `input-field` token (Night Turf, 1 px, 10 px radius, 1 rem, ≥44 px), a visible unit suffix and a fixed row height. „Speichern“ converts the input from the display into the stored unit; empty/0/negative writes nothing but shows `Bitte eine Distanz größer als 0 eingeben.` (`role="alert"`, `aria-invalid`).
- **Deletion behind the editor, with undo:** In the idle row there is exactly one quiet 44-px action („Bearbeiten“); „Löschen“ lives in the edit state. After deletion the existing `.undo-snackbar` appears („„Schlag 4“ gelöscht.“ + „Rückgängig“, about 5 s, `role="status"`), which restores the record with the same ID and the same sync status.

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `session-stats`: unit correctness in the shot list and tolerance line, per-shot verdict, table metric and reflow, edit state with validation and unit conversion, safe deletion with undo; the key figure semantics (`Treffergüte-Metriken`) stay unchanged.
- `e2e-tests`: new Playwright spec `app/e2e/summary-payoff.spec.js` for meters-in-yards display, verdict, delete/undo path, editor and 320 px/200 % text.

`shot-store`, `local-shot-log`, `session-tolerance`, `session-export` and `session-history` remain untouched: no schema, server or threshold semantics change. The local undo writes the remembered record back with the same ID and touches no other records – exactly what `local-shot-log` already assures.

## Impact

- **App:** `app/src/ui/statsView.js` (units, verdict, columns, editor sub-row, delete/undo markup), `app/src/logic/units.js` (formatting with at most one decimal place, German comma), `app/src/logic/stats.js` (per-shot deviation/verdict), `app/src/repos/shotsRepo.js` (`restoreShot`), `app/src/ui/app.js` (delete snapshot, undo, focus), `app/src/style.css` (`.shots-table`, editor, snackbar wiring).
- **Tests:** `app/src/logic/units.test.js`, `app/src/logic/stats.test.js`, `app/src/ui/statsView.test.js`, `app/src/repos/repos.test.js`, `app/src/ui/app.test.js`, new `app/e2e/summary-payoff.spec.js`.
- **Design:** `DESIGN.md` refines the shot list as a verdict list (four columns, `Ergebnis` anatomy, two-line reflow) – no new token, no new surface.
- **Out of scope:** comparison with the last session (question 3 of the critique, belongs to the sessions overview), sorting/filtering/bulk deletion, session identity in the header (date/club/duration), renaming the key figure „Innerhalb Schwelle“ or an explanatory line for beginners, empty state and CSV button on an empty session, redundancy of the by-club table, repositioning the tolerance line, syncing a shot deletion to the server, restyling the remaining screens, change to `session-tolerance` or the statistics key figures.
