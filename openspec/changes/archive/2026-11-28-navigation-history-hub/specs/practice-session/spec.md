# Practice Session Specification

## ADDED Requirements

### Requirement: Orphaned sessions are closed after 24 hours

At start and before every load of the sessions overview, the app SHALL close every session without `endedAt` whose last activity is more than 24 hours ago. Last activity is the latest `createdAt` of its shots, otherwise `startedAt`. `endedAt` SHALL be exactly this point in time, not the time of the app start, so that the history shows the actual period. Younger open sessions SHALL remain unchanged and resumable via reload or deep link. The closing MUST happen locally without network and treat the session like a regularly ended one: `syncStatus` becomes `pending`, statistics, export and key figures behave unchanged. Sessions without a usable timestamp SHALL remain untouched; shots without a valid `createdAt` are ignored. A deep link to `#/session/<id>` of such a closed session SHALL redirect to its summary.

#### Scenario: Old session is closed at the time of the last activity

- **WHEN** an open session has had no shot for 25 hours and the app starts
- **THEN** `endedAt` is set to the time of the last shot, the session counts as completed and appears in the sessions list like a regularly ended session

#### Scenario: Old session without shots uses the start time

- **WHEN** an open session without shots was started 25 hours ago
- **THEN** `endedAt` is set to `startedAt` and the session is kept as an empty completed session

#### Scenario: Young open session stays open

- **WHEN** an open session had its last activity 23 hours ago
- **THEN** `endedAt` stays empty, the session does not count in the history key figures and a reload or deep link resumes it

#### Scenario: Invalid timestamps remain untouched

- **WHEN** an open session has neither a valid `startedAt` nor a shot with a valid `createdAt`
- **THEN** it stays open and is not closed automatically

#### Scenario: Closing works offline

- **WHEN** the app starts in airplane mode and an orphaned session exists
- **THEN** it is closed locally, and the next sync transfers it with a set `endedAt`

#### Scenario: Closed session is no longer resumable

- **WHEN** the test opens `#/session/<id>` of an automatically closed session
- **THEN** the app shows `#/statistik/<id>` instead of a running session

## MODIFIED Requirements

### Requirement: End the session via button at any time

The app SHALL offer a „Beenden“ button in every state of the running session, via which the user can complete the session. The button SHALL stand in the header of the session on the right as a secondary action with a hit area of at least 44 px and MUST NOT lie in the lower action block of the shot loop, so that a tap on the primary action („Weiter“, „Bestätigen“) cannot end the session. The hit count SHALL remain visible in the header. When ending, the running recording is stopped.

#### Scenario: End during speech recognition

- **WHEN** the user taps „Beenden“ during the correction phase
- **THEN** the current draft is discarded, the recording stopped and the session ended

#### Scenario: End in input mode

- **WHEN** the session is in input mode (`awaiting-result`)
- **THEN** `#end-session` stands in the header at the top right, „Weiter“ is the primary action at the bottom end, and „Beenden“ is not part of the lower action block

#### Scenario: Mis-tap on the primary action ends nothing

- **WHEN** the user taps the primary action „Weiter“ in input mode
- **THEN** the session switches into the confirmation countdown and stays open

#### Scenario: End in the countdown

- **WHEN** the user taps „Beenden“ in the header during the confirmation countdown
- **THEN** the session is ended and the summary shown

#### Scenario: Header action is large enough

- **WHEN** the test opens the running session at 390×844
- **THEN** `#end-session` is at least 44 px high, lies completely in the header and is separated from the lower action block

### Requirement: Complete offline operation

The entire playing flow (setup, announcement, recording, ending) MUST work without a network connection as soon as the app has been loaded once and cached by the service worker. For iOS/Safari a secure context (HTTPS) is required for this, so that the service worker is registered at all. The service worker SHALL be registered with `updateViaCache: 'none'`, so that iOS does not fetch `sw.js` from the HTTP cache during update checks.

#### Scenario: Playing in airplane mode

- **WHEN** the device is in airplane mode and the user plays through a complete session
- **THEN** all shots are stored locally and no function is restricted

#### Scenario: iOS requires HTTPS for service workers

- **WHEN** the app is opened on an iPhone via HTTP (not localhost)
- **THEN** Safari registers no service worker and offline operation is not available

## REMOVED Requirements

### Requirement: Undo the last shot

**Reason**: The action was rendered only in the transient `announcing` state, which no flow reaches (session start and every confirmed shot switch to `awaiting-result` before rendering). It was therefore dead code, not a usable function.

**Migration**: Wrongly recorded shots are edited or deleted in the session summary (capability `session-stats`). An undo action in the running flow no longer exists.
