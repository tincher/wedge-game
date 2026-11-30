# Proposal

## Why

Today the settings answer three unrelated jobs on a 1.677 px long page: club CRUD, app settings and sync. The Impeccable critique (18/40, `.impeccable/critique/2026-11-28T11-05-50Z__app-src-ui-configview-js.md`) shows six problems: invisible edit mode, eight red delete pills as an eye-catcher, settings below the fold, two save models with silent draft loss, native validation bubbles and contrasts below AA. The user should open the settings and see the right group immediately – not scroll first.

## What Changes

- **Settings index** with group rows (clubs, units and tolerance, voice input, data, sync), value summary and chevron, without a save button. A 480-px column, no new breakpoint. Footer placeholder `#settings-footer`.
- **Own subpages** per group with `← Zurück` to the index; the index jumps back to the point of origin (statistics or setup).
- **Club page**: sorted ascending by minDistance, tabular digits, creation behind `+ Hinzufügen`, explicit edit mode (title, highlighted row, cancel, „Änderungen speichern“), quiet deletion with in-app confirmation and undo snackbar (~5 s), empty state, truncated long names, hit areas ≥44 px.
- **Autosave** for unit, threshold and voice input (debounce ~400 ms) with a „Gespeichert“ confirmation (aria-live polite); threshold validation per mode as a gate before `settingsRepo`, German inline error with `aria-invalid` and focus.
- **Sync and data** keep their IDs and explicit saving (sync) or export buttons (data) respectively; the in-place updaters for `#sync-test-result`/`#sync-status`/`#voice-status` stay without a full-render fallback.
- **Contrast at token level**: field border ≥3:1, placeholder ≥4.5:1, white on primary and danger ≥4.5:1.
- **No silent draft loss**: drafts survive render and page changes; deletion only after a successful save. `configDraft.js` stays unchanged.

## Capabilities

### New Capabilities

- `settings-screen`: index with group rows, navigation/back target, autosave with validation gate, voice input status, explicit sync saving, data export and draft safety.
- `e2e-tests`: browser regression for the index, the club page and the save paths (`app/e2e/settings-index.spec.js`, `bag-screen.spec.js`, `settings-saves.spec.js`) plus migration of the existing settings specs.

### Modified Capabilities

- `club-configuration`: sorted list, explicit edit mode, quiet deletion with undo, empty state, truncation, hit areas and accessible names; unit-safe editing is retained.

## Impact

- **App:** `app/src/ui/configView.js` (dispatcher + subpages), `app/src/ui/app.js` (navigation, autosave, undo, draft storage), `app/src/style.css` (tokens + layout), `app/src/repos/clubsRepo.js` (restore for undo).
- **Tests:** new E2E specs + helper `app/e2e/helpers/settings.js`; migration of `settings`, `clubs`, `offline`, `sync`, `session-tolerance`, `csv-export`, `server-csv-export`, `settings-model-download`, `voice-settings`, `voice-input`, `voice-session`, `session-flow`, `session-input`, `club-units`; Vitest `configView.test.js`, `app.test.js`, `configDraft.test.js`.
- **Design:** `DESIGN.md` only for new tokens (field border, placeholder, danger text, darker accent/danger surface).
- **Out of scope:** default bag presets (P3), ML target announcements, threshold semantics (belongs to `session-tolerance`, already archived – is not changed), sync/export semantics (belongs to `shot-sync`/`session-export`/`server-export`).
