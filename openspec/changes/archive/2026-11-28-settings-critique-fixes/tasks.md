# Tasks

## Group 1 — Make the sync state honest (P1)

- [x] 1.1 `configView.js`: pure helpers `getStoredSyncValues`, `syncValuesDiffer`, `hasSyncDraft`; dirty line `#sync-saved` (`role="status"`, `aria-live="polite"`, `tabindex="-1"`) in a sticky save bar with `#save-sync` (min. 44 px), updated live on `input`/`change`; `el.markSyncSaved(settings)` and `el.refreshSyncDirtyState()` for in-place confirmation and baseline update; `#sync-test-result` with `role="status"`/`aria-live="polite"`.
- [x] 1.2 `app.js`: `handleUpdateSettings` saves, clears the drafts and confirms in place (`markSyncSaved`, focus on „Gespeichert“) instead of re-rendering; index prop `unsavedDrafts.sync` from `hasSyncDraft(settings, configDraft.fields)`.
- [x] 1.3 `style.css`: `.sync-save-bar` sticky at the bottom, opaque, button 44 px; `.settings-row-unsaved` as a quiet but visible hint.
- [x] 1.4 Vitest: dirty derivation (toggle/URL/secret/mode/deadline, unchanged draft ≠ dirty, saved state after save) and live-line markup.
- [x] 1.5 `app/e2e/settings-index.spec.js`: draft without persistence, save button inside the viewport, „Gespeichert“ + focus, index state + hint, `#sync-test-result` role.
- [x] 1.6 Gate: `npm run build && npm run test:e2e && npm test` green.

## Group 2 — Header geometry and switches (P2)

- [x] 2.1 `configView.js`/`style.css`: back button as a 44×44 chevron with `aria-label="Zurück"`, absolute page columns, `min-height: 57px`, title on one line and exactly centered, header actions `nowrap`.
- [x] 2.2 `configView.js`/`style.css`: toggle rows `min-height: 44px`, checkbox with `role="switch"` and synchronous `aria-checked`; `refreshSwitchStates` after draft restore in `app.js`.
- [x] 2.3 Vitest: header markup (chevron name, `tabindex="-1"` on the title), `refreshSwitchStates`.
- [x] 2.4 `app/e2e/settings-index.spec.js`: height/center/back button on all five screens, toggle row ≥44 px and `role="switch"`/`aria-checked` for voice input and sync.
- [x] 2.5 Gate: `npm run build && npm run test:e2e && npm test` green.

## Group 3 — Threshold grammar (P2)

- [x] 3.1 `configView.js`: label `Fehlschlag-Schwelle (Meter)` or `(%)`, hint with the stored unit and the rounded equivalent in the display unit; index summary `Yards · Toleranz 5 m`; no change to `session-tolerance` semantics.
- [x] 3.2 Vitest: label/hint in yards and the yards=meters case, percent mode, index summary.
- [x] 3.3 Gate: `npm run build && npm run test:e2e && npm test` green.

## Group 4 — Focus, delete dialog, build stamp, edit actions

- [x] 4.1 `configView.js`/`app.js`: `focusViewHeading`/`focusClubRow`; focus after navigation, club save, delete (undo action), undo (row) and sync save („Gespeichert“); background renders do not focus.
- [x] 4.2 `configView.js`: delete confirmation closes with Escape and returns focus; confirmation and editing are mutually exclusive.
- [x] 4.3 `style.css`/`configView.js`: build stamp 12 px; club form actions stacked (primary at the bottom, full width, 44 px) instead of a wrapping label.
- [x] 4.4 Vitest: focus helpers (jsdom), Escape/exclusivity, stacked actions.
- [x] 4.5 `app/e2e/bag-screen.spec.js`: Escape without deletion + focus back, edit/delete confirmation exclusive, actions on one line ≥44 px; `app/e2e/settings-build-stamp.spec.js`: font size ≥12 px.
- [x] 4.6 Gate: `npm run build && npm run test:e2e && npm test` green.

## Group 5 — Verification

- [x] 5.1 `DESIGN.md`: refine the navigation line to the compact back chevron (no new token).
- [x] 5.2 `openspec validate settings-critique-fixes --strict` successful.
- [x] 5.3 Final gate (exact): `export PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg" UV_NO_CONFIG=1` and `cd app && npm run build && npm run test:e2e && npm test` — build exit 0, E2E 0 failures, Vitest green. Checked specs: `app/e2e/settings-index.spec.js`, `app/e2e/bag-screen.spec.js`, `app/e2e/settings-build-stamp.spec.js`, `app/e2e/settings-saves.spec.js`, `app/e2e/settings-reload-drafts.spec.js`, `app/e2e/sync.spec.js`, `app/e2e/voice-settings.spec.js`, `app/e2e/settings.spec.js`, `app/e2e/clubs.spec.js`, `app/e2e/offline.spec.js`, `app/e2e/session-tolerance.spec.js`, `app/e2e/csv-export.spec.js`, `app/e2e/server-csv-export.spec.js`, `app/e2e/settings-model-download.spec.js`, `app/e2e/voice-input.spec.js`, `app/e2e/voice-session.spec.js`, `app/e2e/session-flow.spec.js`, `app/e2e/session-input.spec.js`, `app/e2e/club-units.spec.js`.
