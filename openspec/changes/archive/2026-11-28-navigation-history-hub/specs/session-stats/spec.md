# Session Stats Specification

## ADDED Requirements

### Requirement: Back and settings from the summary

The session summary SHALL carry a 44×44 px back chevron (`←`, accessible name „Zurück“) on the left in the header and a centred, single-line title; the header row SHALL be 57 px (±1 px) high. The chevron SHALL lead back to the origin: if the summary was opened from the sessions list, into the sessions list; after ending a session or on a deep link into the setup. The way MUST not create an additional history entry; on a deep link without an internal predecessor the current target SHALL be replaced with the setup. The footer SHALL contain exactly one primary action („Neue Session“) and the secondary actions „CSV exportieren“ and „Einstellungen“; an „Alle Sessions“ button MUST NOT be offered any more. „Einstellungen“ SHALL open the settings, whose back chevron leads back into the summary.

#### Scenario: Back into the sessions list

- **WHEN** the user opens a session in the sessions list and taps the back chevron in the summary
- **THEN** the sessions list is visible again, the history length is unchanged, and the session URL `#/statistik/<id>` is left

#### Scenario: Back after the session end

- **WHEN** the user ends a session and taps the back chevron in the summary
- **THEN** the setup is visible again

#### Scenario: Deep-link back replaces to the setup

- **WHEN** the test opens `#/statistik/<id>` directly and taps the back chevron
- **THEN** the setup is visible and the history length unchanged (replace instead of push)

#### Scenario: Settings and back

- **WHEN** the user taps „Einstellungen“ in the summary and taps the back chevron in the index
- **THEN** the same summary is visible again

#### Scenario: No „Alle Sessions“ in the footer any more

- **WHEN** the summary is rendered
- **THEN** the footer contains „Neue Session“, „CSV exportieren“ and „Einstellungen“, but no „Alle Sessions“ button

#### Scenario: Header geometry at 390 px

- **WHEN** the test opens the summary at 390×844
- **THEN** the header row is 57 px (±1 px) high, the chevron 44×44 px without wrapping and the title centre within 1 px around the viewport centre

#### Scenario: Focus after navigation

- **WHEN** the user opens a session from the sessions list
- **THEN** the visible `h1` is the focused element
