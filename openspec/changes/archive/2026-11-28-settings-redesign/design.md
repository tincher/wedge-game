# Design

## Context

The settings (`app/src/ui/configView.js`) are today a single page with club CRUD, app settings, sync and export. `session-tolerance`, `server-sync` and `app-csv-export` are already delivered and archived: threshold mode/value, the sync group and the CSV exports exist and are only re-homed here, not changed semantically. The other lead's draft protection (`app/src/ui/configDraft.js` + render hook, in-place updaters without a full-render fallback) and the unit-safe editing (`fix-club-unit-edit`) are retained.

## Goals / Non-Goals

**Goals:**
- Index + subpages instead of one long page; one primary action per view.
- Visible edit mode, quiet deletion with undo, empty state.
- Autosave with a validation gate for unit/threshold/language; no silent draft loss.
- Contrast at token level ≥ AA; hit areas ≥44 px; accessible names with club names.
- All existing IDs are retained (only the page moves); all specs green.

**Non-Goals:**
- Threshold semantics (absolute in `thresholdUnit`, percentage decimal) – belongs to `session-tolerance`, unchanged.
- Sync/export semantics – belongs to `shot-sync`/`session-export`/`server-export`, unchanged.
- Default bag presets, ML, new dependencies or framework.
- sessionStorage draft persistence and build stamp (arrive later from the other lead; here only the placeholder `#settings-footer` and the central draft location).

## Decisions

1. **Index + subpages in one module, dispatcher via `screen`.** `renderConfigView({ screen, … })` renders exactly one page (`index` | `clubs` | `unit` | `voice` | `data` | `sync`); internal render functions per page stay in `configView.js` so that the import surface of `app.js` and the tests stays stable. Each page carries the class `.config-view` so that `captureConfigDraft`/`restoreConfigDraft` apply unchanged. *Alternative:* six new files – rejected (more import churn, no gain); a flat page with accordions – rejected (user decision: index + club page).

2. **Navigation/back model as app.js state.** `state.configScreen` (current subpage) and `state.configBackTarget` (`'setup'` | `'stats'`, where the settings were opened from). `openConfig(from)` sets both and starts on `index`. The index back button jumps to `configBackTarget`; every subpage back button to `index`. A single `onBack` handler branches via `configScreen`. *Rationale:* contract 7 (statistics → settings → back lands in the statistics). *Alternative:* a navigation stack – rejected (two levels suffice, no history needed).

3. **Autosave with debounce (400 ms) and a validation gate.** Unit, threshold mode/value and language save without a button. The threshold value is validated per mode (absolute = integer > 0, percentage = decimal > 0) before anything reaches `settingsRepo`; empty/0/invalid is never persisted, stays in the field, shows a German inline error, sets `aria-invalid` and keeps the focus. Unit writes only `state.settings.unit` (contract 3); sessions/tolerances are never converted. „Gespeichert“ appears in an aria-live-polite line after a successful save. *Alternative:* explicit save button as today – rejected (critique P2: two save models); immediate saving on every keystroke – rejected (IDB load, flicker).

4. **Autosave does not re-render.** `onAutosaveSettings` updates `state.settings` + IDB without `render()`, so that focus/draft are kept while typing; the index summary updates when navigating back (render from `state.settings`). The sync „Speichern“ button stays explicit and renders (draft-safe). *Rationale:* contract 1/5; in-place updaters stay without a full-render fallback.

5. **Deletion is quiet with in-app confirmation + undo.** Each row has a secondary (not red) delete button; red only in the confirmation. The confirmation is an in-app panel (no `window.confirm`), names the club and offers delete/cancel. After deletion a snackbar with „Rückgängig“ appears (~5 s, in memory only). Undo restores the club with its original ID (`clubsRepo.restoreClub`) so that history/session references remain intact. *Alternative:* native `<dialog>` – rejected (jsdom testability, one tone step suffices); new ID on undo – rejected (breaks the club references of the shots).

6. **The club form state is app.js state (`bagUi`).** `state.bagUi = { form: 'closed'|'add'|'edit', editingId, confirmDeleteId }` survives render and page changes. Mode changes (create/edit/cancel/confirm) happen in place on the club page (no `render()`, no draft overwrite); asynchronous renders read `bagUi` (mode) and the draft storage (values). *Rationale:* contract 11 (no silent loss); prevents an add draft from bleeding into an edit.

7. **Persistent draft storage in app.js, `configDraft.js` unchanged.** `render()` captures the live draft (via `captureConfigDraft`) into a persistent store `state.configDraft` and restores from it after every build – also across page changes (IDs missing on the new page are skipped). The store is emptied only after a successful save (sync save, club save, autosave), never on render or page change. The sync draft handling stays central in `app.js`/`configDraft.js` so that the sessionStorage layer can sit next to it later. *Rationale:* lead requirement; contract 11. *Alternative:* discard the draft per page – rejected (loses input when navigating).

8. **Contrast at token level.** `--accent` darker (white ≥4.5:1), `--danger` darker (white ≥4.5:1) plus `--danger-text` for error text on dark; new `--field-border` (≥3:1 on surface) and `--placeholder` (≥4.5:1). Success text uses `--accent-text`. The bag spec asserts one computed pair. *Alternative:* contrast per element – rejected (contract 10: token level); only increase font weight – rejected (16 px/500 is not "large text", 3:1 does not suffice).

9. **Sorting by the displayed minimum distance.** The list sorts ascending by `displayValue(minDistance, club.unit, unit)` (converted into the display unit), on a tie by max distance and name – deterministic, not UUID order. *Rationale:* mixed units should appear visually ascending; contract/plan "ascending by minDistance".

## Risks / Trade-offs

- **Screen split changes spec selectors:** all settings specs are deliberately migrated (navigation + selectors), assertions not weakened. The other lead's three sync scenarios stay word-for-word and green.
- **Undo in memory only:** a reload within the 5 s discards the undo option (deliberate, plan recommendation).
- **Autosave debounce:** a very fast page change within 400 ms could lose an unsaved change; the persistent store keeps the value, and the validation gate never saves invalid input.
- **iOS focus:** programmatic focus after render is best-effort (see `configDraft.js`); the values are the guarantee.
