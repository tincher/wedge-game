# Spec Delta

## MODIFIED Requirements

### Requirement: Sessions overview

The app SHALL show an overview of all locally stored sessions, newest first. Every entry shows start time, club name, mode (carry/total), the range of the session and the number of stored shots. With sync switched off or storage mode "local first", these are all previous sessions; in the mode "minimal local", synced sessions beyond the retention period can be removed locally after successful server contact (capability `shot-sync`) and then no longer appear in the overview.

#### Scenario: Overview lists all sessions

- **WHEN** the user opens the sessions overview and 3 sessions exist
- **THEN** all 3 sessions are displayed, sorted by start time descending, each with date, club, mode, range and shot count

#### Scenario: No sessions present

- **WHEN** the user opens the sessions overview and no session has been stored yet
- **THEN** an understandable notice appears such as "Noch keine Sessions vorhanden"

#### Scenario: Retention removes old synced sessions

- **WHEN** the storage mode is "minimal local" and a synced session lies beyond the period after successful server contact
- **THEN** this session no longer appears in the overview; all remaining sessions remain visible unchanged
