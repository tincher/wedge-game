# Design

## Context

Since `settings-redesign`, the settings are an index with five subpages (`app/src/ui/configView.js`, dispatcher via `screen`). Unit, threshold and language save via autosave with a „Gespeichert“ confirmation; sync saves only explicitly (archived requirement "Sync saves only explicitly"). The draft protection (`configDraft.js`, `settingsDraftStorage.js`) keeps input across renders and page changes. The Impeccable critique of 2026-11-28 (27/40) confirms the structure and names finish defects: the sync switch does not communicate its unsaved state, the header breaks at 390 px, the switches are too small, the threshold hint names a foreign unit without explanation, focus is lost, Escape does not close the delete dialog.

## Goals / Non-Goals

**Goals:**
- The sync state is honest on every screen: saved value in the index, unsaved draft visibly marked, successful saving confirmed and announced.
- Header geometry stable at 390×844 (57 px) and title exactly centered – on all five screens.
- Switches meet the project's own 44-px rule and announce themselves as `switch`.
- The threshold hint explains the stored unit without changing the semantics.
- Focus lands on a sensible target after navigation and saving; the delete dialog can be closed with Escape and is never open at the same time as an edit.

**Non-Goals:**
- No redesign, no new screens, no new tokens.
- No change to `session-tolerance` (the absolute threshold stays stored in `thresholdUnit`, sessions convert exactly) and no change to sync/export semantics.
- No bag presets, duplicates or reorder (H7, deliberately left open).
- No real modal rebuild of the delete dialog (`aria-modal`/focus trap); the exclusivity plus Escape fixes the reported defect without making the rest of the page inert.

## Decisions

1. **The dirty state is derived from a comparison with the saved values, not from "a field was touched".** `syncValuesDiffer(stored, values)` compares toggle, URL (trimmed), secret, storage mode and deadline; `hasSyncDraft(settings, draftFields)` maps the app-wide draft storage (`state.configDraft.fields`) onto the same shape. Rationale: `render()` captures all fields on every build, including unchanged ones – mere presence in the draft would be a false-positive hint. The comparison is pure and unit-testable. *Alternative:* a `dirty` flag in the state – rejected (must be kept in sync on every render/restore, drifts).

2. **Two places, one signal: sticky bar in the sync screen, hint on the index row.** In the screen, a `role="status" aria-live="polite"` line inside the sticky save bar shows „Ungespeicherte Änderungen“ or, after saving, „Gespeichert“. The index stays with the saved summary (`An`/`Aus`) and adds „Ungespeicherte Änderung“ only when the draft differs. Rationale: the critique demands both – the index must not lie, and the unsaved state must be visible before leaving. The saved summary remains the truth about persistence.

3. **The sync save button sits in a sticky bar at the bottom edge of the viewport (`position: sticky; bottom: 0`), not in a second fixed footer.** Rationale: the button was 25 px below the fold; sticky keeps it in view without an additional layout container and scrolls along naturally at the end of the form. The bar is opaque (`--surface`) with a 1px `--border` top edge, the button is 44 px high. *Alternative:* `position: fixed` across the whole app – rejected (permanently covers content, collides with the 480-px column).

4. **A successful sync save does not re-render but confirms in place.** `handleUpdateSettings` writes `state.settings`, clears the saved draft fields and calls `el.markSyncSaved(state.settings)`: update the baseline, set „Gespeichert“, update the `#sync-now` disabled state, focus the status line. Rationale: a full render would replace the just-confirmed status line, lose focus again and re-attach the live region (unreliable announcement). The index summary reads the new state on the next render. *Alternative:* render with a `syncJustSaved` flag – rejected (the focus/announcement problem remains).

5. **Header: absolute page columns, compact 44×44 back chevron, title as the only in-flow element.** A 206 px wide title („Einheit und Schwelle“) leaves only ~76 px per side at 390 px; „← Zurück“ needs ~103 px and cannot coexist with a centered title (`white-space: nowrap` would overlap instead of wrap). The label therefore becomes a chevron with `aria-label="Zurück"` and `title="Zurück"`; the header keeps `min-height: 57px`. Rationale: iOS convention, stable height, exact centering. *Alternative:* shorten or shrink the title – rejected (changes the naming of the group or the title typography). The navigation line in `DESIGN.md` is refined accordingly.

6. **Switches remain native checkboxes but get `role="switch"` and a synchronous `aria-checked`; the row becomes the hit area.** `label.toggle-row` gets `min-height: 44px`, the checkbox stays 48×28 (visual look, `accent-color`). `aria-checked` is updated in the change handler and after every draft restore (`refreshSwitchStates`), because `restoreConfigDraft` only sets `.checked`. Rationale: no custom switch widget with keyboard/pointer logic, but the correct role and a 44-px target. *Alternative:* `role="switch"` on a `<button>` – rejected (more code, rebuild focus/label semantics).

7. **Threshold unit: explain instead of reinterpreting.** The absolute limit stays stored in `thresholdUnit` (default meters); sessions convert exactly into their unit (`session-tolerance`). The label spells out the unit („Meter“), the hint names the stored unit and the rounded equivalent in the active display unit; the index separates „Yards“ and „Toleranz 5 m“. Rationale: the main specification (`club-configuration`) names the active display unit, while the archived semantics store `thresholdUnit` – a reinterpretation would be a semantic change and is excluded. The explanation makes the value assessable without changing it.

8. **Focus is set explicitly after the action, not on every render.** `focusViewHeading`, `focusClubRow`, `markSyncSaved` and the undo action set focus only in reaction to navigation/saving/deleting. Background renders (auto-sync, download progress) must not steal focus. The headings carry `tabindex="-1"`. *Alternative:* a generic focus manager in the render path – rejected (would also focus asynchronous renders).

9. **Delete dialog and editing are exclusive; Escape cancels.** `askDelete` closes the form and removes the row highlight; `openAdd`/`openEdit` close the dialog. Escape on the view element calls `cancelDelete`, which returns focus to the delete button of the affected row. Rationale: a destructive confirmation may have exactly one subject; the focus return keeps keyboard operation coherent.

10. **Edit actions stack instead of wrapping.** `.club-form-actions.stacked` places „Abbrechen“ above „Änderungen speichern“ (both full width, 44 px, primary at the bottom). Rationale: the label „Änderungen speichern“ does not fit into half a line at 390 px; stacking follows the design rule "primary action at the bottom, full width" and leaves the label untouched (the main specification names it verbatim). The delete confirmation keeps the row of two short buttons.

## Risks / Trade-offs

- **Back chevron without a word:** The visible label is dropped; the accessible name stays „Zurück“, the 44×44 target area and the iOS convention carry it. Check once against the iPhone test.
- **Sticky bar:** On iOS Safari, `position: sticky` inside a form with keyboard insets can jump; the button remains reachable at the end of the form, the bar is only a convenience.
- **Dirty comparison:** The secret lives only in the in-memory draft (never in `sessionStorage`); after a reload, a changed secret draft can no longer be recognized as "unsaved" – that is the deliberate security rule, not a regression.
- **Focus on the „Gespeichert“ line:** Screen readers may read the live region and the focused text twice; the announcement matters more than the duplication.
- **No `aria-modal`:** The dialog remains an in-app panel; the rest of the page is not inert. That is the deliberately small solution against the reported defect.
