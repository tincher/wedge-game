# Session History Specification

## ADDED Requirements

### Requirement: Key figures in the history

As soon as at least one completed session (`endedAt` set) exists, the sessions overview SHALL show a key-figure row with three cards above the list:

| Card | Value | Rule |
| --- | --- | --- |
| Sessions | Count | completed sessions |
| Schläge | Sum | shots of these completed sessions |
| Innerhalb Schwelle | Percentage | weighted share of the shots within the threshold of their own session |

Every shot MUST be checked against the immutable threshold of its session (`toleranceMode`, `tolerance`, `toleranceUnit`), never against the current setting. The rate SHALL be weighted over all scorable shots (`round(within / scorable × 100)`), not as the mean of the session percentages. Sessions without a valid threshold (legacy data) SHALL count in „Sessions“ and „Schläge“ but not enter the rate; only when such shots exist, the quiet notice „Altdaten ohne Schwelle zählen nur bei den Schlägen.“ SHALL appear below the cards. Without scorable shots the third card SHALL show `–` instead of `0 %`. An Ø deviation across sessions MUST NOT be displayed, because it mixes clubs, targets and units. Without a completed session no key-figure row SHALL appear; list and empty state remain unchanged. All values MUST be computed locally without network.

#### Scenario: Two completed sessions yield the key figures

- **WHEN** the user has two completed sessions with one shot each within the respective threshold and opens the sessions overview
- **THEN** the cards show „Sessions“ 2, „Schläge“ 2 and „Innerhalb Schwelle“ 100 %

#### Scenario: Open sessions do not count

- **WHEN** a session has no `endedAt` yet (younger than 24 hours) and the user opens the sessions overview
- **THEN** this session is missing from „Sessions“, „Schläge“ and the hit rate, but still appears in the list

#### Scenario: Legacy data without a threshold counts only in the shots

- **WHEN** a completed session has no valid threshold and contains shots
- **THEN** its shots increase „Sessions“ and „Schläge“, but not the hit rate, and below the cards stands „Altdaten ohne Schwelle zählen nur bei den Schlägen.“

#### Scenario: No completed session

- **WHEN** only open sessions or no session at all exist
- **THEN** no key-figure row appears, only the list or the empty state

#### Scenario: No scorable shots

- **WHEN** completed sessions exist, but no shots with a valid threshold
- **THEN** the card „Innerhalb Schwelle“ shows `–` instead of `0 %`

#### Scenario: Key figures work offline

- **WHEN** the device is in airplane mode and the user opens the sessions overview
- **THEN** key figures and list are computed exclusively from the locally stored data

#### Scenario: Key figures follow a shot correction

- **WHEN** the user deletes or corrects a shot in the summary and goes back into the sessions overview with the chevron
- **THEN** the cards show the updated shot count and hit rate of the same database

## MODIFIED Requirements

### Requirement: Navigation to the overview

The sessions overview SHALL be reachable both from the session setup (start page) and from the session summary. The header SHALL follow the settings pattern: a 44×44 px back chevron (`←`, accessible name „Zurück“) on the left, a centred, single-line title „Deine Sessions“ and a header row of 57 px (±1 px). The chevron SHALL lead back to the setup without creating a new history entry. In the footer, „Neue Session“ SHALL remain the only primary action; below it, „Einstellungen“ SHALL open the settings as a secondary action.

#### Scenario: Opening from the setup

- **WHEN** the user taps „Sessions“ in the setup
- **THEN** the sessions overview is displayed

#### Scenario: Opening from the summary

- **WHEN** the user taps the back chevron in the session summary
- **THEN** the sessions overview is displayed

#### Scenario: Back to the setup

- **WHEN** the user opens the sessions overview from the setup and taps the back chevron
- **THEN** the setup is visible again and the history length unchanged

#### Scenario: Settings from the footer

- **WHEN** the user taps „Einstellungen“ in the sessions overview and taps the back chevron in the index
- **THEN** the sessions overview is visible again

#### Scenario: Header geometry at 390 px

- **WHEN** the test opens the sessions overview at 390×844
- **THEN** the header row is 57 px (±1 px) high, the chevron 44×44 px without wrapping and the title centre within 1 px around the viewport centre

#### Scenario: Focus after navigation

- **WHEN** the user changes from the setup into the sessions overview
- **THEN** the visible `h1` is the focused element
