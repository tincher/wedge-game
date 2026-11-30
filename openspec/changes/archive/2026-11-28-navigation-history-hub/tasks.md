# Tasks

> **Status:** planning complete, implementation in a separate session.
> Work through the groups in order: 1–4 touch the same files
> (`app.js`, `style.css`, views). Run the respective gate after each group;
> group 5 is the E2E net, group 6 the wrap-up.

## Group 1 — One header pattern and the history hub (sessions)

- [x] 1.1 Create `app/src/ui/viewHeader.js`: `renderViewHeader({ title, backId, actionHtml })` produces exactly today's settings markup (`.view-header.settings-header`, 44×44 chevron with `aria-label="Zurück"`/`title="Zurück"`, `h1 tabindex="-1"`, right action column or spacer). `configView.js` delegates `settingsHeader` there without changing markup or classes; the existing header geometry tests (`app/e2e/settings-index.spec.js`) must stay green unchanged.
- [x] 1.2 Create `app/src/logic/historyStats.js`: `computeHistoryStats(sessions, shots, displayUnit)` counts only sessions with `endedAt`, sums their shots, checks every shot against the threshold of its own session (`computeStats`/`isWithinTolerance`) and returns `sessionCount`, `shotCount`, `withinThresholdPercent` (weighted, `null` without scorable shots) as well as `unscoredShotCount` for legacy data without a valid threshold. No Ø deviation.
- [x] 1.3 `app/src/ui/sessionsView.js`: header via `renderViewHeader` (`#back-to-setup`, title „Deine Sessions“); above the list `.history-stats` with three `.stat-card` („Sessions“, „Schläge“, „Innerhalb Schwelle“) and, if `unscoredShotCount > 0`, the quiet notice „Altdaten ohne Schwelle zählen nur bei den Schlägen.“; no cards without a completed session; third card `–` without scorable shots; footer „Neue Session“ (primary) + „Einstellungen“ (`#open-config`, secondary).
- [x] 1.4 `app/src/ui/app.js` + `app/src/style.css`: `loadSessions` computes the history key figures from the already loaded sessions/shots and passes them to `renderSessionsView`; `openConfig` handler for the list; `state.configBackTarget` knows `'sessions'` as origin (return into the list); thanks to `tabindex="-1"`, `focusViewHeading` focuses the new heading as well. Key-figure row in the existing `stats-cards` geometry, no new token, no shadow.
- [x] 1.5 Vitest: `app/src/logic/historyStats.test.js` (two sessions, open one excluded, legacy data without a threshold, no scorable shots → `null`, weighting instead of the mean of the percentages) and `app/src/ui/sessionsView.test.js` (cards/notice/empty state, chevron aria, footer actions, no cards without a completed session, `h1` focusable).
- [x] 1.6 `app/src/style.css`: pin down the setup header – `.view-header` `min-height: 57px`, `.view-header h1` `min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;`. At 390 px „Neue Session“ remains complete, at 320 px shortened to a single line; both header actions stay visible.
- [x] 1.7 Gate: `cd app && npm test` green.

## Group 2 — Back from the summary and settings in the footer

- [x] 2.1 `app/src/ui/statsView.js`: header via `renderViewHeader` (`#stats-back`, title „Session-Zusammenfassung“); footer „Neue Session“ (primary), „CSV exportieren“, „Einstellungen“ (`#open-config`); remove „Alle Sessions“ (`#open-sessions`); remove the `onOpenSessions` prop and wiring.
- [x] 2.2 `app/src/ui/app.js`: `onBack` of the summary calls `router.back({ view: 'setup' })` (stack leads to the sessions list, after session end to the setup, deep link via replace to the setup); `openConfig` keeps `configBackTarget`; remove the dead `onOpenSessions` handler.
- [x] 2.3 Vitest: `app/src/ui/statsView.test.js` (chevron + handler, footer without „Alle Sessions“, settings handler, title centred via markup) and `app/src/ui/app.test.js` (statistics back uses `router.back`, settings opened from the statistics return there).
- [x] 2.4 Gate: `cd app && npm test` green.

## Group 3 — „Beenden“ into the header, remove dead undo

- [x] 3.1 `app/src/ui/sessionView.js`: `#end-session` into the header (right, secondary, min. 44 px), in every state; remove it from the lower `secondary-actions` block. Render the `announcing` branch without „↩ Rückgängig“ (remove button and listener); remove the `onUndoShot` prop. Header left `Schläger · Modus` (ellipsis when space is short), the hit count remains as the second `.session-meta`.
- [x] 3.2 `app/src/style.css`: `.session-header` as a 57 px row with three elements, `#end-session` as a compact header action, the first meta may shrink (`min-width: 0`, ellipsis); the lower action block contains only the loop.
- [x] 3.3 `app/src/ui/app.js`: remove `onUndoShot` from the `renderSessionView` props and `handleUndoShot`; `updateSessionViewInPlace` stays compatible with the hit counter index (still the second `.session-meta`).
- [x] 3.4 `app/src/state/sessionMachine.js`: remove the `undoShot` event and `lastShot` from the context (no other readers); adjust `sessionMachine.test.js` accordingly (no undo test, no `lastShot`).
- [x] 3.5 Vitest: `sessionView.test.js` (end in the header in `awaiting-result`, `confirming-countdown`, `announcing`; no `#undo-shot`; hit count still the second `.session-meta`), update `sessionMachine.test.js` and `app.test.js`.
- [x] 3.6 Gate: `cd app && npm test` green.

## Group 4 — Close orphaned sessions after 24 hours

- [x] 4.1 `app/src/logic/staleSessions.js`: `STALE_SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000` and `findStaleOpenSessions(sessions, shots, { now, maxAgeMs })`. Only sessions without `endedAt`; last activity = latest valid `shot.createdAt`, otherwise valid `startedAt`; close only when `now - last > maxAgeMs`; `endedAt` = last activity as ISO; sessions without a usable timestamp untouched. Vitest: boundary case 23/24/25 h, shots beyond `startedAt`, several shots, invalid timestamps, foreign shots.
- [x] 4.2 `app/src/repos/sessionsRepo.js`: `closeStaleSessions({ now, maxAgeMs })` reads sessions + shots, closes the matches via `updateSession` (sets `syncStatus: 'pending'`) and returns the count. Repo test with fake-indexeddb: `endedAt`, `syncStatus` and idempotence (second call changes nothing).
- [x] 4.3 `server/src/server/db.py`: upsert sessions on batch store instead of `INSERT OR IGNORE` – `ON CONFLICT(id) DO UPDATE SET ended_at = COALESCE(excluded.ended_at, sessions.ended_at)`; other fields unchanged. `server/tests/test_db.py`: a subsequently supplied `endedAt` is set, other fields stay, a later `null` does not delete the end.
- [x] 4.4 `app/src/ui/app.js`: `await closeStaleSessions()` at start after `loadData()` and before `router.start()` as well as at the beginning of `loadSessions()` (idempotent). No UI notice, no additional screen; errors must not block the start (handle like a load error).
- [x] 4.5 Gate: `cd app && npm test` green and `varlock run -- uv run --project server pytest` green (from the repo root).

## Group 5 — E2E regression

- [x] 5.1 New `app/e2e/navigation-hub.spec.js`: scenarios from `specs/e2e-tests/spec.md` — key figures (2 sessions/2 shots/100 %, fresh open third session does not count), header geometry sessions + summary (57 px, chevron 44, title centre ±1), back from the summary without history growth, settings origin sessions/statistics, deep-link back via replace, focus on the heading, setup header at 320×700 single-line with complete accessible name, „Beenden“ in the header and lower block only with „Weiter“, no `#undo-shot`, a 25 h session is closed on reload and `#/session/<id>` redirects to the summary. Helpers: `installVoiceMocks`, `startSession`, `openSettings`, `addClub`, `readStore`; viewport 390×844, setup header additionally 320×700.
- [x] 5.2 `app/e2e/session-tolerance.spec.js`: replace `#open-sessions` after the reload of the summary with `#stats-back`. `app/e2e/session-flow.spec.js`: remove the reference to the never reachable undo. `app/e2e/navigation.spec.js` and `app/e2e/sync.spec.js`: check that their `#open-sessions` clicks still point to the setup; adjust only if needed.
- [x] 5.3 `cd app && npm run build && npm run test:e2e` green including `navigation-hub.spec.js`, `navigation.spec.js`, `session-tolerance.spec.js`, `session-flow.spec.js`, `voice-input.spec.js`, `csv-export.spec.js`, `sync.spec.js`, `settings-index.spec.js`.

## Group 6 — Design, validation, wrap-up

- [x] 6.1 `DESIGN.md`: make navigation more precise (chevron on sessions/summary, „Beenden“ in the session header, settings as footer action in the history), extend the layout by the key-figure row, remove undo from the session description (if mentioned there); no new token, no new surface.
- [x] 6.2 Visual check at 390×844 and 320×700: header rows 57 px, title not covered by the chevron, session header not wrapping, key-figure row readable, empty state unchanged. Screenshots as evidence. Follow-up finding: the long title „Session-Zusammenfassung“ ran under the chevron at 375/320 px; fixed with a 52 px column reservation below 390 px (`app/src/style.css`), evidenced at 390/375/320 px in `/home/joel/.cache/opencode/tmp/opencode/navigation-hub/fix/` and by the new 375/320 case in `app/e2e/navigation-hub.spec.js`.
- [x] 6.3 Check the scope guard: the settings are visually unchanged (compare header markup before/after the refactor, existing `settings-index.spec.js` geometry tests green); no route, no screen and no dependency added.
- [x] 6.4 `openspec validate navigation-history-hub --strict` succeeds.
- [x] 6.5 Final gate: `cd app && npm run build && npm run test:e2e && npm test` — build exit 0, E2E 0 failures, vitest green.
