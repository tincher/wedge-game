# Test coverage: navigation-history-hub

State: audit after group 6. Every `#### Scenario` line of the delta specs is assigned below
to an executing check. „Playwright“ means: the scenario is played through in the
browser at 390×844 (or the stated width). Pure logic and
server persistence deliberately remain with vitest and pytest.

In the browser tests the history data arises through the real UI
(`startSession`, confirm the prefilled target, end). Only the timestamps
(`ageSession`) and the legacy data shape (`stripSessionTolerance`) are written
directly into IndexedDB in
`app/e2e/helpers/sessionData.js` – both are part of the respective scenario
and not reachable otherwise.

## `specs/e2e-tests/spec.md` — 12 scenarios

| Scenario | Test | Kind | Status |
| --- | --- | --- | --- |
| Key-figure row counts completed sessions | `app/e2e/navigation-hub.spec.js` › the KPI row counts the two completed sessions | Playwright | covered |
| Open session does not change the key figures | `app/e2e/navigation-hub.spec.js` › a fresh open session stays out of the KPI row but in the list | Playwright | covered |
| 25 hour old session is closed on reload | `app/e2e/navigation-hub.spec.js` › a 25 hour old open session is closed on reload and redirects to its summary | Playwright | covered |
| Undo is removed from the session view | `app/e2e/navigation-hub.spec.js` › undo is gone from every reachable session state | Playwright | covered |
| Header geometry on sessions and summary | `app/e2e/navigation-hub.spec.js` › sessions and summary share the 57 px header geometry | Playwright | covered |
| Setup header stays single-line at 320 px | `app/e2e/navigation-hub.spec.js` › the setup header stays on one line at 390 and 320 px | Playwright | covered |
| Back from the summary without a new entry | `app/e2e/navigation-hub.spec.js` › back from the summary returns to the list without a new history entry | Playwright | covered |
| Settings know their origin | `app/e2e/navigation-hub.spec.js` › the settings index knows whether the list or the summary opened it | Playwright | covered |
| Deep link to the summary falls back to setup | `app/e2e/navigation-hub.spec.js` › a deep link to the summary falls back to the setup without stacking | Playwright | covered |
| End session lies in the session header | `app/e2e/navigation-hub.spec.js` › end session lives in the session header, the lower block only continues the loop | Playwright | covered |
| Focus after navigation | `app/e2e/navigation-hub.spec.js` › navigation moves the focus onto the visible heading | Playwright | covered |
| All E2E tests run green | `cd app && npm run test:e2e` | Playwright (gate) | covered |

## `specs/practice-session/spec.md` — 13 scenarios

| Scenario | Test | Kind | Status |
| --- | --- | --- | --- |
| Old session is closed at the time of the last activity | `app/src/logic/staleSessions.test.js` › uses the latest shot instead of startedAt when a shot is newer; `app/e2e/navigation-hub.spec.js` › a 25 hour old open session is closed on reload and redirects to its summary (asserts `endedAt === past`) | Vitest + Playwright | covered |
| Old session without shots uses the start time | `app/src/logic/staleSessions.test.js` › keeps a session at 23 hours and closes one at 25 hours (no shots, `endedAt` = `startedAt`) | Vitest | covered (pure logic) |
| Young open session stays open | `app/src/logic/staleSessions.test.js` › keeps a session at 23 hours and closes one at 25 hours; `app/e2e/navigation-hub.spec.js` › a fresh open session stays out of the KPI row but in the list; `app/e2e/navigation.spec.js` › a running session survives a reload and its stats survive another | Vitest + Playwright | covered |
| Invalid timestamps remain untouched | `app/src/logic/staleSessions.test.js` › leaves sessions without a usable timestamp untouched | Vitest | covered (pure logic) |
| Closing works offline | `app/e2e/offline.spec.js` › a stale session closes offline and a full session still works in flight mode (endedAt = last activity, `syncStatus` = pending); `server/tests/test_db.py` › test_session_upsert_fills_late_ended_at_and_never_erases_it (transfer of the end) | Playwright + pytest | covered |
| Closed session is no longer resumable | `app/e2e/navigation-hub.spec.js` › a 25 hour old open session is closed on reload and redirects to its summary (redirect + no numpad) | Playwright | covered |
| End during speech recognition | `app/src/ui/app.test.js` › ends the session and stops voice capture; `app/src/ui/app.test.js` › discards the pending draft when the session ends before it is confirmed; `app/e2e/navigation-hub.spec.js` › the primary action opens the countdown and does not end the session (end in the countdown) | Vitest + Playwright | covered |
| End in input mode | `app/e2e/navigation-hub.spec.js` › end session lives in the session header, the lower block only continues the loop (header top right, „Weiter“ at the bottom, end not in the lower block, click ends) | Playwright | covered |
| Mis-tap on the primary action ends nothing | `app/e2e/navigation-hub.spec.js` › the primary action opens the countdown and does not end the session; `app/src/state/sessionMachine.test.js` › transitions awaiting-result -> confirming-countdown on inputValue | Playwright + Vitest | covered |
| End in the countdown | `app/e2e/navigation-hub.spec.js` › the primary action opens the countdown and does not end the session (second half: `#end-session` → summary) | Playwright | covered |
| Header action is large enough | `app/e2e/navigation-hub.spec.js` › end session lives in the session header, the lower block only continues the loop (≥ 44 px, completely in the header) | Playwright | covered |
| Playing in airplane mode | `app/e2e/offline.spec.js` › a stale session closes offline and a full session still works in flight mode (second half: start session, record a shot, end) | Playwright | covered |
| iOS requires HTTPS for service workers | — | — | **not covered (platform):** Safari does not register the worker outside a secure context; Chromium under Playwright cannot execute this Safari path. The requirement is documented in README/AGENTS.md and carried by the HTTPS preview workflow. |

## `specs/screen-routing/spec.md` — 12 scenarios

| Scenario | Test | Kind | Status |
| --- | --- | --- | --- |
| Setup header at 390 px | `app/e2e/navigation-hub.spec.js` › the setup header stays on one line at 390 and 320 px | Playwright | covered (new) |
| Setup header stays single-line at 320 px | `app/e2e/navigation-hub.spec.js` › the setup header stays on one line at 390 and 320 px | Playwright | covered |
| Subpages stay single-line | `app/e2e/navigation-hub.spec.js` › sessions and summary share the 57 px header geometry; `app/e2e/settings-index.spec.js` › the header keeps one height and a centred title on every settings screen | Playwright | covered |
| Back from a subpage | `app/e2e/navigation.spec.js` › in-app back updates the URL without stacking an entry; `app/e2e/navigation.spec.js` › a settings sub-screen is its own history entry (growth on opening) | Playwright | covered |
| Back from the index to the origin | `app/e2e/settings-index.spec.js` › back from the index returns to the stats view it was opened from; `app/e2e/navigation-hub.spec.js` › the settings index knows whether the list or the summary opened it | Playwright | covered |
| Back from the index into the sessions list | `app/e2e/navigation-hub.spec.js` › the settings index knows whether the list or the summary opened it; `app/src/ui/app.test.js` › opens the settings from the sessions overview and returns to the list | Playwright + Vitest | covered |
| Back into the sessions list without a new entry | `app/e2e/navigation-hub.spec.js` › back from the summary returns to the list without a new history entry | Playwright | covered |
| Back from the summary to the setup | `app/e2e/navigation-hub.spec.js` › the KPI row counts the two completed sessions (`#stats-back` after session end → setup) | Playwright | covered |
| Deep-link back replaces instead of stacking | `app/e2e/navigation.spec.js` › a deep-linked settings sub-screen survives a reload (back replaced by the index); `app/e2e/navigation-hub.spec.js` › the hub chevron and a deep-linked hub replace instead of stacking; `app/e2e/navigation-hub.spec.js` › a deep link to the summary falls back to the setup without stacking | Playwright | covered |
| In-place render creates no entry | `app/e2e/navigation.spec.js` › in-place renders (sync save) add no history entry | Playwright | covered |
| Draft survives index and subpage | `app/e2e/navigation.spec.js` › a settings draft survives index and sub-screen navigation; `app/e2e/settings-reload-drafts.spec.js` › a settings draft survives a full reload and never stores the secret | Playwright | covered |
| Leaving the settings discards the draft | `app/e2e/navigation.spec.js` › browser back out of the settings dismisses the draft like the back button; `app/e2e/settings-reload-drafts.spec.js` › the draft mirror is cleared on save and when the settings view is left | Playwright | covered |

## `specs/session-history/spec.md` — 13 scenarios

| Scenario | Test | Kind | Status |
| --- | --- | --- | --- |
| Two completed sessions yield the key figures | `app/e2e/navigation-hub.spec.js` › the KPI row counts the two completed sessions; `app/src/logic/historyStats.test.js` › counts completed sessions and their shots | Playwright + Vitest | covered |
| Open sessions do not count | `app/e2e/navigation-hub.spec.js` › a fresh open session stays out of the KPI row but in the list; `app/src/logic/historyStats.test.js` › excludes open sessions and their shots | Playwright + Vitest | covered |
| Legacy data without a threshold counts only in the shots | `app/e2e/navigation-hub.spec.js` › legacy sessions without a threshold count only as sessions and shots (cards, „–“, notice); `app/src/logic/historyStats.test.js` › counts legacy shots as shots but not in the hit rate | Playwright + Vitest | covered (new) |
| No completed session | `app/e2e/navigation-hub.spec.js` › the KPI row is absent while no session has ended (empty and only open); `app/src/ui/sessionsView.test.js` › omits the KPI row without a completed session | Playwright + Vitest | covered (new) |
| No scorable shots | `app/e2e/navigation-hub.spec.js` › a completed session without shots shows a dash instead of 0 %; `app/src/ui/sessionsView.test.js` › shows a dash instead of 0 % when nothing is scorable | Playwright + Vitest | covered (new) |
| Key figures work offline | `app/e2e/navigation-hub.spec.js` › the KPI row is computed from local data while offline; `app/e2e/offline.spec.js` › a stale session closes offline and a full session still works in flight mode | Playwright | covered (new) |
| Key figures follow a shot correction | `app/e2e/navigation-hub.spec.js` › the KPI row follows a shot deleted in the summary | Playwright | covered (new) |
| Opening from the setup | `app/e2e/navigation-hub.spec.js` › the KPI row counts the two completed sessions (`#open-sessions`) | Playwright | covered |
| Opening from the summary | `app/e2e/navigation-hub.spec.js` › back from the summary returns to the list without a new history entry | Playwright | covered |
| Back to the setup | `app/e2e/navigation-hub.spec.js` › the hub chevron and a deep-linked hub replace instead of stacking | Playwright | covered (new) |
| Settings from the footer | `app/e2e/navigation-hub.spec.js` › the settings index knows whether the list or the summary opened it; `app/src/ui/app.test.js` › opens the settings from the sessions overview and returns to the list | Playwright + Vitest | covered |
| Header geometry at 390 px | `app/e2e/navigation-hub.spec.js` › sessions and summary share the 57 px header geometry | Playwright | covered |
| Focus after navigation | `app/e2e/navigation-hub.spec.js` › navigation moves the focus onto the visible heading | Playwright | covered |

## `specs/session-stats/spec.md` — 7 scenarios

| Scenario | Test | Kind | Status |
| --- | --- | --- | --- |
| Back into the sessions list | `app/e2e/navigation-hub.spec.js` › back from the summary returns to the list without a new history entry | Playwright | covered |
| Back after the session end | `app/e2e/navigation-hub.spec.js` › the KPI row counts the two completed sessions | Playwright | covered |
| Deep-link back replaces to the setup | `app/e2e/navigation-hub.spec.js` › a deep link to the summary falls back to the setup without stacking | Playwright | covered |
| Settings and back | `app/e2e/navigation-hub.spec.js` › the settings index knows whether the list or the summary opened it | Playwright | covered |
| No „Alle Sessions“ in the footer any more | `app/e2e/navigation-hub.spec.js` › sessions and summary share the 57 px header geometry (footer: one primary, two secondary actions); `app/src/ui/statsView.test.js` › offers exactly one primary and two secondary footer actions, no "Alle Sessions" | Playwright + Vitest | covered |
| Header geometry at 390 px | `app/e2e/navigation-hub.spec.js` › sessions and summary share the 57 px header geometry | Playwright | covered |
| Focus after navigation | `app/e2e/navigation-hub.spec.js` › navigation moves the focus onto the visible heading | Playwright | covered |

## `specs/settings-screen/spec.md` — 4 scenarios

| Scenario | Test | Kind | Status |
| --- | --- | --- | --- |
| Opened from the statistics returns to the statistics | `app/e2e/settings-index.spec.js` › back from the index returns to the stats view it was opened from | Playwright | covered |
| Opened from the sessions list returns to the list | `app/e2e/navigation-hub.spec.js` › the settings index knows whether the list or the summary opened it | Playwright | covered |
| Subpage returns to the index | `app/e2e/settings-index.spec.js` › each group row opens its own sub-screen and back returns to the index | Playwright | covered |
| Header stays single-line and centred at 390 px | `app/e2e/settings-index.spec.js` › the header keeps one height and a centred title on every settings screen | Playwright | covered |

## `specs/shot-sync/spec.md` — 3 scenarios

| Scenario | Test | Kind | Status |
| --- | --- | --- | --- |
| Open session is ended subsequently | `server/tests/test_db.py` › test_session_upsert_fills_late_ended_at_and_never_erases_it (upsert, once-only); `app/src/sync/syncService.test.js` › posts the batch with bearer secret and marks exactly the acked IDs as synced (client ACK) | pytest + Vitest | covered (server persistence) |
| An end is not deleted by null | `server/tests/test_db.py` › test_session_upsert_fills_late_ended_at_and_never_erases_it | pytest | covered (server persistence) |
| Server test covers the upsert | `varlock run -- uv run --project server pytest` | pytest (gate) | covered |

## Gaps closed in this pass

Newly added or extended checks (all green):

- `app/e2e/navigation-hub.spec.js` › **the setup header stays on one line at 390 and 320 px** — 390 px case added (the test previously checked only 320 px).
- `app/e2e/navigation-hub.spec.js` › **the KPI row is absent while no session has ended** — both empty states (no session, only open session).
- `app/e2e/navigation-hub.spec.js` › **a completed session without shots shows a dash instead of 0 %**.
- `app/e2e/navigation-hub.spec.js` › **legacy sessions without a threshold count only as sessions and shots** — including the visible notice.
- `app/e2e/navigation-hub.spec.js` › **the KPI row follows a shot deleted in the summary**.
- `app/e2e/navigation-hub.spec.js` › **the KPI row is computed from local data while offline**.
- `app/e2e/navigation-hub.spec.js` › **the hub chevron and a deep-linked hub replace instead of stacking**.
- `app/e2e/navigation-hub.spec.js` › **the primary action opens the countdown and does not end the session** — mis-tap and ending in the countdown.
- `app/e2e/navigation-hub.spec.js` › **end session lives in the session header, the lower block only continues the loop** — click on „Beenden“ in input mode added.
- `app/e2e/offline.spec.js` › **a stale session closes offline and a full session still works in flight mode** — offline closing, offline key figures and a complete playing flow in airplane mode.
- `app/e2e/navigation.spec.js` › **a deep-linked settings sub-screen survives a reload** — back-replace to the index added.
- `app/e2e/navigation-hub.spec.js` › **sessions and summary share the 57 px header geometry** — footer without „Alle Sessions“ checked in the browser.
- `app/src/ui/app.test.js` › **discards the pending draft when the session ends before it is confirmed**.
- `app/e2e/helpers/sessionData.js` — shared helpers `ageSession`, `stripSessionTolerance`, `readSession` (extracted from `navigation-hub.spec.js`, so that `offline.spec.js` uses the same data basis).

## Not Playwright on purpose

- **`staleSessions` decisions** (23/24/25 h, last shot vs. `startedAt`, invalid timestamps): pure function without DOM, remains in `app/src/logic/staleSessions.test.js`. The browser case (reload/offline) is additionally covered as a Playwright test.
- **`historyStats` computation** (weighting, threshold of the session itself, legacy data): pure logic in `app/src/logic/historyStats.test.js`; the visible consequences (cards, „–“, notice) are checked by the Playwright tests above and `sessionsView.test.js`.
- **Session upsert of the server** (set `ended_at`, `null` deletes no end): SQLite persistence in `server/tests/test_db.py`; a browser test would only duplicate the server stack. The client part (ACK marks `synced`) is covered in `syncService.test.js`.
- **Header centring of the settings**: `settings-index.spec.js` covers all five screens at 390 px; `settingsDraftStorage`/`configDraft` remain vitest.
- **iOS HTTPS requirement**: platform behaviour of Safari, not executable in Chromium/Playwright (see table `practice-session`).
