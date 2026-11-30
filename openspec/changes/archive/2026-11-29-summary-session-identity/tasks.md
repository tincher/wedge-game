# Tasks

## Group 1 — Planning artifacts

- [x] 1.1 Create `openspec/changes/summary-session-identity/proposal.md`, `design.md`, delta specs (`session-stats`, `e2e-tests`) and this task list following the pattern of the archived changes; justify the user decision (meta line in the content, header unchanged) and the format/legacy data/wrapping/SR decisions.

## Group 2 — Meta line in the summary

- [x] 2.1 `app/src/ui/statsView.js`: `sessionIdentity(session)` as a pure derivation — club from `clubName` (fallback `Unbekannter Schläger`), date from `startedAt` via `Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })` with `formatToParts` to `Sa, 28. Nov`, duration from `startedAt`/`endedAt` (`Math.round`, `unter 1 min` below one minute); missing/invalid timestamps drop the respective segment, never `0 min`.
- [x] 2.2 `app/src/ui/statsView.js`: render the meta line directly after `renderViewHeader` and before `.stats-unit`; visible segments as club/date (`<time datetime>`) /duration, separator `·` with a non-breaking space before it; set `aria-describedby="summary-identity"` on the existing `h1` (without changing `viewHeader.js`) and mark the line as `role="group"` with a fully spelled-out `aria-label`.
- [x] 2.3 `app/src/style.css`: `.summary-identity` as a quiet, wrapping line (`overflow-wrap: anywhere`, club emphasized, date/duration `nowrap`); no new token, no change to header, cards or tables.

## Group 3 — Unit tests

- [x] 3.1 `app/src/ui/statsView.test.js`: meta line with club/date/duration and order below the title; local time zone via a fixed timestamp; rounding (`12 min`, `unter 1 min`); open session without `endedAt` (no `0 min`); missing/invalid `startedAt`; missing club name; `aria-describedby` on the `h1` and fully spelled-out `aria-label` of the group; no horizontal overflow is an E2E matter.

## Group 4 — Browser regression

- [x] 4.1 Write `app/e2e/summary-identity.spec.js`: meta line of a session tapped in the history (same club, same local date, same rounded duration), open session via `#/statistik/<id>` without duration, legacy data without club/date, long club name at 320 px and 200 % text without overflow and with an unchanged 57-px header, `aria-describedby`/group description without an additional live region; helpers `app/e2e/helpers/voiceMocks.js`, `app/e2e/helpers/settings.js`, `app/e2e/helpers/securityData.js`.
- [x] 4.2 `cd app && npm run test:e2e` green, including `summary-identity.spec.js`, `summary-payoff.spec.js`, `navigation-hub.spec.js` and `history-resume.spec.js`.

## Group 5 — Verification

- [x] 5.1 `openspec validate summary-session-identity --strict` successful.
- [x] 5.2 `openspec validate --all --strict` successful.
- [x] 5.3 Final gate: `cd app && npm run build && npm test && npm run test:e2e` — build exit 0, Vitest green, E2E 0 failures.
- [x] 5.4 `docs/critique-roadmap.md` section 7: mark session identity as decided/implemented (form, link to the change, no new scope); small German commits on `merry-mongoose`, nothing pushed, hook not bypassed.
