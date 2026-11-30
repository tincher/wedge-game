# Settings Screen Specification

## MODIFIED Requirements

### Requirement: Navigation and back target

The app SHALL open every group as its own subpage with a back button to the index. The back button SHALL be a compact, single-line 44×44 px chevron (`←`) with the accessible name „Zurück“; it MUST not wrap at 390 px width. The title (`h1`) SHALL remain exactly horizontally centred and single-line on all settings screens; the header row SHALL have the same height (57 px, ±1 px) on all five screens. The back button of the index SHALL lead to the starting point of the settings: if the settings were opened from the statistics, the user lands in the statistics again; from the sessions list in the sessions list again; from the setup in the setup. The back button of a subpage SHALL always lead to the index, never directly to the setup.

#### Scenario: Opened from the statistics returns to the statistics

- **WHEN** the user opens the settings from the statistics and taps back in the index
- **THEN** they land in the statistics again, not in the setup

#### Scenario: Opened from the sessions list returns to the list

- **WHEN** the user opens the settings from the sessions list and taps back in the index
- **THEN** they land in the sessions list again, not in the setup

#### Scenario: Subpage returns to the index

- **WHEN** the user opens a subpage (e.g. Unit and threshold) and taps back
- **THEN** they land in the settings index

#### Scenario: Header stays single-line and centred at 390 px

- **WHEN** the user opens the screens settings, unit and threshold, voice input, data, sync and clubs at 390×844
- **THEN** the header row is 57 px (±1 px) high each time, the back chevron single-line and the title centre within 1 px around the viewport centre
