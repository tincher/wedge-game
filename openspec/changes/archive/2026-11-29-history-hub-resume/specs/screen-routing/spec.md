# Screen Routing Specification

## MODIFIED Requirements

### Requirement: Uniform header with a one-line title

Every view SHALL have a header with a one-line title; at normal text size it is 57 px (±1 px) high. Subpages (sessions, session summary, settings, settings subpages) use the shared header with a 44×44-px chevron on the left and a centered title. The setup is the root and carries **only the title** „Neue Session“ in the header; „Sessions“ and „Einstellungen“ are secondary footer actions below the primary action (each ≥44 px high), not part of the header. At every width from 320 px and at 200 % text size, the title MUST render without overlapping the back chevron and without horizontal scrolling, stay on one line and must not shrink to an illegible width. On subpages, the title SHALL respect the 44×44-px back column at every text size: at 390 px width and 200 % text size (root 32 px) the title must not overlap the chevron; the header may grow to content height in the process. If a title fits into the reserved center (e.g. „Deine Sessions“ at 390 px and 200 % text size), it MUST be fully visible; if the space is physically not enough, it ends on one line with an ellipsis instead of disappearing under the chevron. The running session carries the meta line, the hit count and the action „Beenden“ instead of a title.

#### Scenario: Setup header at 390 px

- **WHEN** the test opens the setup at 390×844
- **THEN** the header is 57 px (±1 px) high, the title „Neue Session“ stands on one line and fully visible in the header, and the header contains no action buttons

#### Scenario: Setup header stays on one line at 320 px

- **WHEN** the test opens the setup at 320×700
- **THEN** the header is 57 px (±1 px) high, the title „Neue Session“ is fully legible and on one line, and the page has no horizontal overflow

#### Scenario: Setup header at 200 % text size

- **WHEN** the test opens the setup at 390 px width with a 32 px root font size
- **THEN** the title stays fully legible (no 8-px sliver), the header grows at most to the height of its content, and no horizontal overflow arises

#### Scenario: Navigation is in the footer

- **WHEN** the test opens the setup
- **THEN** „Sessions“ (`#open-sessions`) and „Einstellungen“ (`#open-config`) are visible below the primary action, each at least 44 px high, and trigger the navigation

#### Scenario: Subpages stay on one line

- **WHEN** the test opens sessions, a summary and the settings at 390×844
- **THEN** all headers are 57 px (±1 px) high, their titles on one line and the chevron columns unchanged

#### Scenario: Subpage header at 200 % text size

- **WHEN** the test opens the sessions overview at 390 px width and 32 px root font size
- **THEN** the title „Deine Sessions“ does not overlap the 44×44-px back chevron, is fully visible, stays on one line, and the page has no horizontal overflow
