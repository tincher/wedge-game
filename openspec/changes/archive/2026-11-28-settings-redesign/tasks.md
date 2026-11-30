# Tasks

## Group 1 — Scaffold & re-home (index + subpages, navigation, specs migrated)

- [x] 1.1 `app.js`: navigation state (`configScreen`, `configBackTarget`, `bagUi`, `undoClub`, persistent `configDraft` store), `openConfig(from)`, `onNavigate`/`onBack` handlers, autosave handler (`onAutosaveSettings`, no render), undo handler; `render()` captures/restores the draft across page changes and empties it only after a successful save.
- [x] 1.2 `configView.js`: dispatcher via `screen` + index (`settingsIndexView`) with group rows/summaries/chevron and `#settings-footer`; subpages units and tolerance (autosave + validation gate + saved), voice input, data, sync (explicit saving, `#sync-test-result`/`#sync-status` always rendered) and clubs (basic CRUD). `getVoiceStatusText`/`getSyncTestResultText`/`getSyncStatusText` stay exported.
- [x] 1.3 `clubsRepo.restoreClub` for undo (same ID); `configDraft.js` unchanged.
- [x] 1.4 Helper `app/e2e/helpers/settings.js` (`openSettings`, `openBag`, `addClub`, `readClubRows`); `voiceMocks.js` imports keep working (re-export).
- [x] 1.5 Migrate all settings specs to index + subpages (settings, clubs, offline, sync, session-tolerance, csv-export, server-csv-export, settings-model-download, voice-settings, voice-input, voice-session, session-flow, session-input, club-units), do not weaken assertions; leave the three sync draft scenarios word-for-word.
- [x] 1.6 Keep Vitest coherent (`configView.test.js`, `app.test.js`, `configDraft.test.js`): new structure, validation gate, autosave debounce, undo, back target, sorting.
- [x] 1.7 Gate: build + E2E green (`npm run build && npm run test:e2e && npm test`).

## Group 2 — Club page (full UX) + bag-screen.spec.js

- [x] 2.1 Sorting ascending by minDistance (display unit), tabular digits, long names with ellipsis, no horizontal scroll.
- [x] 2.2 Explicit edit mode: title „Schläger bearbeiten – <Name>“, highlighted row, scroll, focus on the name field, cancel + „Änderungen speichern“; creation behind `+ Hinzufügen` („Hinzufügen“).
- [x] 2.3 Quiet deletion (secondary, not red) + in-app confirmation with name + undo snackbar (~5 s); empty state with explanation + CTA.
- [x] 2.4 Hit areas ≥44×44 px, ≥12 px spacing; accessible names contain club names.
- [x] 2.5 `app/e2e/bag-screen.spec.js`: order, creation, edit mode, deletion+undo, empty state, truncation (`scrollWidth === clientWidth`), hit areas via `boundingBox()`, accessible names, one contrast pair ≥4.5:1.
- [x] 2.6 Gate: build + E2E green.

## Group 3 — Autosave, validation gate, saved, no draft loss + specs

- [x] 3.1 Finalize autosave debounce (~400 ms) for unit/threshold/language; „Gespeichert“ (aria-live polite); unit writes only `settings.unit` (sessions/tolerances unchanged).
- [x] 3.2 Validation gate per mode (absolute integer, percentage decimal; empty/0/invalid never persisted), German inline error + `aria-invalid` + focus; no autosave when invalid.
- [x] 3.3 No silent draft loss: saving a club keeps the threshold draft, changing the unit keeps the club draft, back keeps the change; empty the store only after a successful save.
- [x] 3.4 `app/e2e/settings-index.spec.js` (groups/summaries, navigation, back target, autosave confirmation, invalid threshold keeps input) and `app/e2e/settings-saves.spec.js` (the three loss-free paths + unit writes only the unit).
- [x] 3.5 Gate: build + E2E green.

## Group 4 — Sync/data finishing touches, voice input status, contrast tokens

- [x] 4.1 Voice input status: „Deaktiviert“ when off (never „Bereit“); download stays in place (no full-render fallback); toggle row right-aligned.
- [x] 4.2 Contrast at token level: `--accent`/`--danger` darker (white ≥4.5:1), `--danger-text`, `--field-border` (≥3:1), `--placeholder` (≥4.5:1); success text `--accent-text`.
- [x] 4.3 Update `DESIGN.md` only for new tokens; assert the contrast pair in `bag-screen.spec.js`.
- [x] 4.4 Sync/data: IDs and explicit saving or export notices unchanged; `#sync-test-result`/`#sync-status` always rendered.
- [x] 4.5 Gate: build + E2E green.

## Group 5 — Finalize specs

- [x] 5.1 Helper `settings.js` complete; all importers deliberately updated; `voiceMocks.js` re-export works.
- [x] 5.2 The three sync scenarios word-for-word and green on the new pages; no assertion weakened.
- [x] 5.3 Gate: build + E2E green.

## Group 6 — Verification

- [x] 6.1 All specs green, no tests skipped by me; `git status` free of scratch files.
- [x] 6.2 Gate (exact): `export PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg" UV_NO_CONFIG=1; cd app && npm run build && npm run test:e2e && npm test` — build exit 0; E2E 0 failures; Vitest green. Specifications: `app/e2e/settings-index.spec.js`, `app/e2e/bag-screen.spec.js`, `app/e2e/settings-saves.spec.js`, `app/e2e/settings.spec.js`, `app/e2e/clubs.spec.js`, `app/e2e/offline.spec.js`, `app/e2e/sync.spec.js`, `app/e2e/session-tolerance.spec.js`, `app/e2e/csv-export.spec.js`, `app/e2e/server-csv-export.spec.js`, `app/e2e/settings-model-download.spec.js`, `app/e2e/voice-settings.spec.js`, `app/e2e/voice-input.spec.js`, `app/e2e/voice-session.spec.js`, `app/e2e/session-flow.spec.js`, `app/e2e/session-input.spec.js`, `app/e2e/club-units.spec.js`.
- [x] 6.3 `openspec validate settings-redesign --strict` successful.

## Group 7 — Port the device fix (build stamp + reload drafts)

- [x] 7.1 Take over the build stamp from master: `app/src/buildInfo.js` (`getBuildStamp()`), `__WEDGE_BUILD__` define in `app/vite.config.js`, `#build-stamp` in the `#settings-footer` of the index („Build: <HEAD> <UTC>“), console log in `main.js`, unit test.
- [x] 7.2 Take over `app/src/ui/settingsDraftStorage.js` with API, `DRAFT_KEY_PREFIX` and SECURITY RULE and wire it to the new IA: debounce mirror across all subpages (id-keyed, merged), reload seed into the in-memory draft, targeted clearing after explicit saving/autosave, complete clearing when leaving the settings area; secret never persisted; `configDraft.js` unchanged.
- [x] 7.3 Port `app/e2e/settings-build-stamp.spec.js` and `app/e2e/settings-reload-drafts.spec.js` to the new navigation with the same titles/intents (`helpers/settings.js`, 390×844); keep the secret, clear-on-save and clear-on-leave assertions.
- [x] 7.4 Delta specs added: `settings-screen` (build stamp, drafts across reload, secret never persisted) and `e2e-tests` (both spec files).
- [x] 7.5 Gate: build + E2E + Vitest green; `openspec validate settings-redesign --strict` successful.
