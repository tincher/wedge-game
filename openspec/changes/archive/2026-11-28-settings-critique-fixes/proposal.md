# Proposal

## Why

The Impeccable critique of the redesigned settings (`.impeccable/critique/2026-11-28T14-02-55Z__app-src-ui-configview-js.md`) rates them 27/40; the goal was 28. The direction is right (index + subpages, autosave, quiet deletion), but one trust defect and a few 390-px finish defects keep them below "Good":

- **P1:** The sync switch looks saved, but is not. After flipping it there is no feedback, „Speichern“ sits 25 px below the fold, the index still says „Aus“, and on reopening the switch shows „An“ because of the draft – while IndexedDB holds `syncEnabled: false`.
- **P2:** `← Zurück` wraps onto two lines on three screens at 390 px (header 75 px instead of 57 px, title 14,9 px off center).
- **P2:** The two switches are 48×28 checkboxes in 34-px rows (below the project's own 44-px rule) and announce themselves as `checkbox`, not as `switch`.
- **P2:** The absolute threshold shows `(m)` under a yards display without explaining the relation; the index summarizes this as `Yards · 5 m`.
- **P2/minor:** Focus falls to `<body>` after navigation and saving, Escape does not close the delete dialog, the dialog coexists with an open edit, the build stamp is 11 px, and the edit buttons become 60 px high because their label wraps.

This change fixes exactly these points – without a redesign, without changing threshold semantics and without tackling the 42-field bag presets (H7).

## What Changes

- **Sync stays explicitly saved, but honest:** The save button sits in a sticky bar inside the viewport (≥44 px), an `aria-live="polite"` line shows „Ungespeicherte Änderungen“ while editing and „Gespeichert“ after a successful save. The index continues to summarize the **saved** state and additionally shows „Ungespeicherte Änderung“ when a sync draft differs from it. `#sync-test-result` becomes `role="status"` with `aria-live="polite"`.
- **Stable header at 390 px:** The back button becomes a compact 44×44 chevron with the accessible name „Zurück“; the page columns are absolute, the title stays exactly centered and on one line, and the header height is the same on all five screens (57 px).
- **Switches as switches:** Both toggle rows are at least 44 px high (the whole row is the hit area), the checkbox keeps its visual look and gets `role="switch"` + a synchronous `aria-checked`.
- **Threshold grammar:** The label spells out the unit (`Fehlschlag-Schwelle (Meter)`), the hint explains that the absolute value is stored in this unit and converted into the display unit for sessions (including the rounded equivalent in the active display unit). The index summary separates display unit and tolerance explicitly (`Yards · Toleranz 5 m`). The semantics (`session-tolerance`) stay unchanged.
- **Focus and destructive actions:** Navigation focuses the new heading; saving a club focuses the saved row, saving sync the „Gespeichert“ line, deleting/undo the undo action or the restored row respectively. The delete dialog closes with Escape and closes an open edit (and vice versa), so that two clubs are never meant at the same time.
- **Finishing touches:** Build stamp at 12 px (still quiet), edit actions stacked (primary at the bottom, full width, 44 px each) instead of a wrapping label.

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `settings-screen`: sync feedback/dirty state and index hint, stable header with a centered title, 44-px switches with `role="switch"`, threshold grammar, focus after navigation/saving, Escape in the delete dialog and its exclusivity, build stamp ≥12 px.
- `club-configuration`: edit/delete are exclusive modes, Escape cancels the delete confirmation, focus on the row after saving, edit actions on one line and ≥44 px. The distance/unit scenarios stay unchanged.
- `e2e-tests`: extended browser regression for the sync dirty/saved path, header geometry at 390×844, switch hit areas and roles, Escape/focus and the build stamp.

`session-tolerance`, `shot-sync`, `session-export` and `server-export` remain untouched.

## Impact

- **App:** `app/src/ui/configView.js` (header, sync bar, dirty helpers, switches, threshold text, focus/Escape helpers, stacked actions), `app/src/ui/app.js` (focus after navigation/saves, in-place confirmation on sync save, index hint), `app/src/style.css` (header layout, sticky bar, toggle rows, build stamp, stacked actions).
- **Tests:** `app/e2e/settings-index.spec.js`, `app/e2e/bag-screen.spec.js`, `app/e2e/settings-build-stamp.spec.js`; Vitest `app/src/ui/configView.test.js` (dirty derivation, threshold text, focus helpers, switch ARIA).
- **Design:** `DESIGN.md` only for the refined navigation row (compact back chevron) – no new token, no new surface.
- **Out of scope:** threshold semantics (`session-tolerance`), sync/export semantics, default bag presets/duplicates/reorder (H7), Vosk/secret help, rebuilding the data summary, modal rebuild of the delete dialog.
