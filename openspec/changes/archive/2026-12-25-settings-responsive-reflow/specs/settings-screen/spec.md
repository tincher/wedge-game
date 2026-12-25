# Spec Delta

## MODIFIED Requirements

### Requirement: Navigation and back target

The app SHALL open every group as a subpage with a back button to the index. The back button SHALL be a 44×44-px single-line chevron (`←`) named „Zurück“. At normal text (390×844) the title SHALL stay single-line, horizontally centered within 1 px, and the header 57 px (±1 px) high on all five screens. At 320×568 and 200 % text, title and header SHALL stay readable: nothing overlaps chevron or header action, which wraps below the title if needed. Index back returns to its origin (statistics, sessions list, setup); subpage back returns to the index.

#### Scenario: Opened from the statistics returns to the statistics

- **WHEN** the user opens the settings from the statistics and taps back in the index
- **THEN** he lands back in the statistics, not in the setup

#### Scenario: Opened from the sessions list returns to the list

- **WHEN** the user opens the settings from the sessions list and taps back in the index
- **THEN** he lands back in the sessions list, not in the setup

#### Scenario: Subpage returns to the index

- **WHEN** the user opens a subpage (e.g. unit and threshold) and taps back
- **THEN** he lands in the settings index

#### Scenario: Header stays single-line and centered at 390 px

- **WHEN** the user opens the screens settings, unit and threshold, voice input, data, sync and clubs at 390×844
- **THEN** the header is 57 px (±1 px) high each time, the back chevron single-line and the title center within 1 px around the viewport center

#### Scenario: Title stays readable at 320 px and 200 % text

- **WHEN** the user opens any settings screen at 320×568 or at 390×844 with root font size 32 px
- **THEN** the title text is not covered by the back chevron or the header action, the chevron stays 44×44 px, and the title is fully visible (wrapping where needed) without horizontal overflow

#### Scenario: Header action wraps below the title when space runs out

- **WHEN** the clubs screen is opened at 320×568 or at 390×844 with root font size 32 px
- **THEN** the „+ Hinzufügen“ action moves into its own full-width line below the title instead of overlapping the title or the chevron, and at 390×844 with normal text the header remains 57 px (±1 px) high

## ADDED Requirements

### Requirement: Responsive settings reflow at 320 px and 200 % text

All settings screens SHALL have no horizontal overflow (`scrollWidth <= clientWidth`) at 320×568 and at 390×844 with 200 % text (root 32 px). Index rows SHALL let label and summary wrap or stack instead of forcing no-wrap overflow, keeping the chevron inside the row. Unit title and voice model info MUST NOT be clipped. Reflow SHALL reuse existing layout patterns and `em`-based sizing/container queries, without a new pixel breakpoint or second column.

#### Scenario: Index has no horizontal overflow

- **WHEN** the settings index is shown at 320×568 or at 390×844 with root font size 32 px
- **THEN** `document.documentElement.scrollWidth` equals `clientWidth`, every row stays within the view port, and the chevron lies within its row's right boundary

#### Scenario: Index row stacks label and summary

- **WHEN** the settings index is shown at 320×568 or at 390×844 with root font size 32 px
- **THEN** label and summary wrap or stack instead of overflowing, the row's content stays inside the row, and all summaries remain readable

#### Scenario: All settings subpages avoid horizontal overflow

- **WHEN** the user opens clubs, unit and threshold, voice input, data and sync at 320×568 and at 390×844 with root font size 32 px
- **THEN** `document.documentElement.scrollWidth` equals `clientWidth` on each subpage

#### Scenario: Unit title and voice model info stay unclipped

- **WHEN** the unit screen and the voice screen are shown at 320×568 or at 390×844 with root font size 32 px
- **THEN** the title „Einheit und Schwelle“ is not cut off and each voice model row's name and status fit inside the screen without overflowing their row
