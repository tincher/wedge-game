# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E suite covers target context, shot verdict and undo

The Playwright spec `app/e2e/session-target.spec.js` SHALL check the session flow as a browser regression: the permanent target line in numpad and countdown, the named prefill, the verdict after every saved shot, `#undo-shot` with deletion and restoration as well as the visibility of voice status and primary action at small viewports and with large text. The spec uses the shared helpers `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `enableVoice`, `startSession`) and `app/e2e/helpers/settings.js` (`openSettings`, `addClub`, `readStore`), so that no real microphone, no TTS and no ASR model are needed. Shots are entered deterministically via the numpad; database assertions read the store `shots` via `readStore`. The spec sets 390×844 as default and additionally checks 375×667, 320×568 as well as 390×844 with a 32 px root font size. Existing specs that assume the old single-slot display or "no undo" (`app/e2e/navigation-hub.spec.js`, `app/e2e/session-input.spec.js`, `app/e2e/session-flow.spec.js`) SHALL be adjusted to the new contract without weakening other assurances.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/session-target.spec.js`, `session-flow.spec.js`, `session-input.spec.js`, `voice-input.spec.js` and `navigation-hub.spec.js`

#### Scenario: Target stays visible while typing

- **WHEN** the spec starts a session, reads the target line, types the digits 8 and 0 and reads again
- **THEN** the text of `.target-line` is unchanged (`Ziel <target> yd`), `.input-display` shows `80`, and `.display-label` is `Ist`

#### Scenario: Target stays visible in the countdown

- **WHEN** the spec triggers the transcript `dreiundsiebzig` with the voice mock and the `confirming-countdown` appears
- **THEN** `.target-line` still shows the previously read target, `.confirm-value` shows `73`, and `.confirm-label` names `Erkannte Distanz`

#### Scenario: Prefill is named

- **WHEN** the spec starts a session and reads the display before the first input
- **THEN** `.input-display` shows the target value, `.display-label` `Ist`, and below the number stands `Ziel übernommen`

#### Scenario: Verdict and undo after saving

- **WHEN** the spec saves the prefilled target with `Weiter` and `#confirm-shot`
- **THEN** `.shot-verdict` shows `✓ Innerhalb · genau`, `#undo-shot` is visible and at least 44 px high, and the header shows `1 Schläge`

#### Scenario: Undo removes exactly one shot

- **WHEN** the spec saves two shots, taps `#undo-shot` and reads `readStore('shots')`
- **THEN** the header shows `1 Schläge`, `.shot-verdict` has disappeared, the URL is still `#/session/<id>`, and the store contains exactly one shot

#### Scenario: Undo restores target and prefill

- **WHEN** the spec saves a shot with an actual value deviating from the target, taps `#undo-shot` and reads the display
- **THEN** `.target-line` shows the target of the deleted shot again, and `.input-display` is prefilled with its actual value

#### Scenario: No undo before the first shot or in the countdown

- **WHEN** the spec renders the session before the first save and during the `confirming-countdown`
- **THEN** `#undo-shot` has the count 0 each time

#### Scenario: Voice status lies in the display block and above the fold

- **WHEN** the spec opens a session with enabled voice at 390×844, 375×667 and 320×568
- **THEN** `.voice-status` lies below the big number, above the primary action and completely within the viewport; at 390×844 it shows `Hört zu …` and carries `role="status"` with `aria-live="polite"`

#### Scenario: Voice off and voice on are distinguishable

- **WHEN** the spec opens a session without voice and one with enabled voice
- **THEN** `.voice-status` is completely absent with disabled voice, and with enabled voice a state line from `Hört zu …`, `Erkennt …`, `Modell wird geladen …`, `Fehler` or `Sprache bereit` stands there

The idle state „Sprache bereit“ is not reachable via the interface in the running session (the recording starts with the session and ends with it); the unit test of the view therefore secures it, not the browser spec.

#### Scenario: Primary action stays visible at small viewports

- **WHEN** the spec measures the session at 375×667, at 320×568 and at 390×844 with a 32 px root font size
- **THEN** `#submit-input` lies completely within the viewport each time and is at least 44 px high, and `document.documentElement.scrollWidth` is not larger than `clientWidth`

### Requirement: E2E suite covers the history hub, navigation paths and the saved shot

This requirement replaces the removed requirement "E2E suite covers the history hub and navigation paths"; all scenarios are preserved, only the former assurance "no undo" is dropped, because `session-target-context` introduces an undo bound to the last saved shot (behaviour is checked by `app/e2e/session-target.spec.js`).

The card labels of the key-figure row are deliberately not checked by this requirement: the capability `session-history` defines them and its own E2E requirement measures them. Here only the values count, so that renaming the cards does not set two changes against each other.

The Playwright spec `app/e2e/navigation-hub.spec.js` SHALL check the new navigation flow at 390×844. It uses the shared helpers `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `startSession`) and `app/e2e/helpers/settings.js` (`openSettings`, `addClub`, `readStore`) and creates the history data exclusively through the real UI (start session, confirm the prefilled target, end). For the auto-close case, the spec moves the session's `startedAt` and the `createdAt` of its shots into the past via IndexedDB and reloads the page. The spec MUST prove that the key-figure row (`.history-stats`) counts only completed sessions, that a 25 hour old open session is closed on reload and is no longer resumable, that a fresh open session stays open, that back from the summary (`#stats-back`) into the sessions list creates no history entry, that the settings index knows its origin, that a deep link to the summary falls back to the setup via replace, that the heading has the focus after navigation, that „Beenden“ (`#end-session`) lies in the session header instead of the lower action block and that `#undo-shot` appears after a saved shot in the `.shot-feedback` block of the shot loop. `app/e2e/session-tolerance.spec.js` SHALL replace the previous `#open-sessions` click after a reload of the summary with `#stats-back`; `app/e2e/navigation.spec.js` SHALL continue to leave the sessions list via `#open-sessions` in the setup and `#back-to-setup`.

#### Scenario: Key-figure row counts completed sessions

- **WHEN** the test starts two sessions, confirms the prefilled target each time, ends both and opens the sessions overview
- **THEN** `.history-stats` shows three cards with the values 2 (completed sessions), 2 (shots) and 100 % (hit rate)

#### Scenario: Open session does not change the key figures

- **WHEN** the test starts a third session without ending it and returns to the sessions overview
- **THEN** the cards stay at 2 sessions and 2 shots, while the list shows three entries

#### Scenario: 25 hour old session is closed on reload

- **WHEN** the test sets the timestamps of an open session to 25 hours ago via IndexedDB and reloads the page
- **THEN** the session counts as completed in `.history-stats`, and `#/session/<id>` redirects to `#/statistik/<id>` instead of showing the numpad

#### Scenario: Undo belongs to the shot loop

- **WHEN** the test saves a shot and measures the running session
- **THEN** `#undo-shot` exists within `.shot-feedback` (not in the header and not in the lower action block), and the URL stays `#/session/<id>`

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
- **THEN** all tests of the suite pass (0 failures), including `navigation-hub.spec.js`, `navigation.spec.js`, `session-tolerance.spec.js`, `session-target.spec.js` and the voice specs

## REMOVED Requirements

The following requirement of the main specification `e2e-tests` is dropped, because its scenario „Undo is removed from the session view“ contradicts the new undo function. It is replaced by "E2E suite covers the history hub, navigation paths and the saved shot".

- `### Requirement: E2E suite covers the history hub and navigation paths`
