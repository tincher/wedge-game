# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E suite covers the history hub and navigation paths

The Playwright spec `app/e2e/navigation-hub.spec.js` SHALL check the new navigation flow at 390×844. It uses the shared helpers `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `startSession`) and `app/e2e/helpers/settings.js` (`openSettings`, `addClub`, `readStore`) and creates the history data exclusively through the real UI (start session, confirm the prefilled target, end). For the auto-close case, the spec moves the session's `startedAt` and the `createdAt` of its shots into the past via IndexedDB and reloads the page. The spec MUST prove that the key-figure row (`.history-stats`) counts only completed sessions, that a 25 hour old open session is closed on reload and is no longer resumable, that a fresh open session stays open, that back from the summary (`#stats-back`) into the sessions list creates no history entry, that the settings index knows its origin, that a deep link to the summary falls back to the setup via replace, that the heading has the focus after navigation, that „Beenden“ (`#end-session`) lies in the session header instead of the lower action block and that no undo action (`#undo-shot`) exists any more. `app/e2e/session-tolerance.spec.js` SHALL replace the previous `#open-sessions` click after a reload of the summary with `#stats-back`; `app/e2e/navigation.spec.js` SHALL continue to leave the sessions list via `#open-sessions` in the setup and `#back-to-setup`.

#### Scenario: Key-figure row counts completed sessions

- **WHEN** the test starts two sessions, confirms the prefilled target each time, ends both and opens the sessions overview
- **THEN** `.history-stats` shows the cards „Sessions“ with 2, „Schläge“ with 2 and „Innerhalb Schwelle“ with 100 %

#### Scenario: Open session does not change the key figures

- **WHEN** the test starts a third session without ending it and returns to the sessions overview
- **THEN** the cards stay at 2 sessions and 2 shots, while the list shows three entries

#### Scenario: 25 hour old session is closed on reload

- **WHEN** the test sets the timestamps of an open session to 25 hours ago via IndexedDB and reloads the page
- **THEN** the session counts as completed in `.history-stats`, and `#/session/<id>` redirects to `#/statistik/<id>` instead of showing the numpad

#### Scenario: Undo is removed from the session view

- **WHEN** the test renders a running session in every reachable state
- **THEN** no `#undo-shot` and no visible „Rückgängig“ action exists

#### Scenario: Header geometry on sessions and summary

- **WHEN** the test opens the sessions overview and a summary
- **THEN** the header row is 57 px (±1 px) high each time, the back chevron 44×44 px without wrapping and the title centre within 1 px around the viewport centre

#### Scenario: Setup header stays single-line at 320 px

- **WHEN** the test opens the setup at 320×700
- **THEN** the header row is 57 px (±1 px) high, the title occupies one line, both actions are visible and the accessible name of the heading is „Neue Session“

#### Scenario: Back from the summary without a new entry

- **WHEN** the test opens a session in the sessions list, reads the history length and taps `#stats-back`
- **THEN** the sessions list is visible again and the history length unchanged

#### Scenario: Settings know their origin

- **WHEN** the test opens the settings from the sessions list and taps `#config-back` in the index
- **THEN** the sessions list is visible again; opened from the summary, the same way leads back into the summary

#### Scenario: Deep link to the summary falls back to setup

- **WHEN** the test opens `#/statistik/<id>` directly and taps `#stats-back`
- **THEN** the setup is visible and the history length unchanged

#### Scenario: End session lies in the session header

- **WHEN** the test starts a session and measures the header as well as the lower action block
- **THEN** `#end-session` lies in the header, is at least 44 px high, and the lower action block contains only the shot loop („Weiter“)

#### Scenario: Focus after navigation

- **WHEN** the test changes from the setup into the sessions overview or from the list into a summary
- **THEN** the visible `h1` is the focused element each time

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `navigation-hub.spec.js`, `navigation.spec.js`, `session-tolerance.spec.js` and the voice specs
