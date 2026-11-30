# Screen Routing Specification

## ADDED Requirements

### Requirement: Uniform header row with single-line title

Every view SHALL carry a header row with a single-line title and a height of 57 px (±1 px). Subpages (sessions, session summary, settings, settings subpages) use the shared header with a 44×44 px chevron on the left and a centred title. The setup is the root: no chevron, the title stands in the flow between the actions, on the right stand the two secondary header actions „Sessions“ and „Einstellungen“. Its title MUST remain single-line and, when space is short, be shortened with an ellipsis instead of wrapping; the accessible name remains complete. The running session carries the meta row, the hit count and the „Beenden“ action instead of a title.

#### Scenario: Setup header at 390 px

- **WHEN** the test opens the setup at 390×844
- **THEN** the header row is 57 px (±1 px) high, the title stands in one line and both actions „Sessions“ and „Einstellungen“ are fully visible

#### Scenario: Setup header stays single-line at 320 px

- **WHEN** the test opens the setup at 320×700
- **THEN** the header row is 57 px (±1 px) high, the title occupies exactly one line (ellipsis allowed), both actions are visible, and the accessible name of the heading is still „Neue Session“

#### Scenario: Subpages stay single-line

- **WHEN** the test opens sessions, a summary and the settings at 390×844
- **THEN** all header rows are 57 px (±1 px) high and their titles single-line

## MODIFIED Requirements

### Requirement: In-app back uses the history without duplicate entries

The in-app back affordances (`#config-back` in the settings, `#back-to-setup` in the sessions list, `#stats-back` in the session summary) SHALL go back to an existing internal history entry instead of creating a new one. On a deep link without an internal predecessor the current target SHALL be replaced sensibly (settings subpage → index, settings index → origin setup, statistics or sessions, sessions → setup, summary → setup), so that back subsequently leaves the app. In-place renders (sync status, countdown, autosave) must not create a history entry.

#### Scenario: Back from a subpage

- **WHEN** the test opens „Spracheingabe“ from the index and taps `#config-back`
- **THEN** the index is visible, the fragment is `#/einstellungen`, and the history length has grown by exactly one entry compared to opening the subpage (no further entry from going back)

#### Scenario: Back from the index to the origin

- **WHEN** the test opens the settings from the statistics and taps `#config-back` in the index
- **THEN** the statistics are visible again (origin), not the setup

#### Scenario: Back from the index into the sessions list

- **WHEN** the test opens the settings from the sessions list and taps `#config-back` in the index
- **THEN** the sessions list is visible again (origin), not the setup

#### Scenario: Back into the sessions list without a new entry

- **WHEN** the test opens a session from the sessions list, reads the history length and taps `#stats-back`
- **THEN** the sessions list is visible again and the history length unchanged

#### Scenario: Back from the summary to the setup

- **WHEN** the test ends a session and taps `#stats-back` in the summary
- **THEN** the setup is visible again

#### Scenario: Deep-link back replaces instead of stacking

- **WHEN** the test opens `#/einstellungen/sync`, `#/sessions` or `#/statistik/<id>` directly and taps the respective back chevron
- **THEN** the settings index, the setup or the setup is visible and the history length unchanged (replace instead of push)

#### Scenario: In-place render creates no entry

- **WHEN** the test saves on the sync subpage or runs a connection test (render without screen change)
- **THEN** the history length remains unchanged and the fragment the same

#### Scenario: Draft survives index and subpage

- **WHEN** the test taps on a subpage, goes back to the index and opens the subpage again
- **THEN** the draft is still in the field

#### Scenario: Leaving the settings discards the draft

- **WHEN** the test leaves the settings via `#config-back` or browser back
- **THEN** the sessionStorage mirror is cleared and opening again shows the stored values
