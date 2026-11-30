# Spec Delta

## Purpose

Transfers the locally recorded practice data automatically or manually to the configured server and marks it as synced only after secured confirmation – data loss is excluded; an optional retention removes only confirmed, old sessions and only when the server is reachable.

## ADDED Requirements

### Requirement: Sync configuration, off by default

Sync SHALL be configurable in the settings and **off** by default. To enable it, the user SHALL enter a server URL (default: prefilled with the public Cloudflare URL of their own deployment; self-hosters enter their own URL; development: `tincher.de`) and the shared secret; the app offers a connection test (health endpoint). If sync is not configured or off, no sync takes place and the app behaves fully locally. An empty URL counts as "not configured" – the URL must always be set explicitly (no same-origin fallback to `/api`).

#### Scenario: Fresh installation is offline-first

- **WHEN** the app is freshly installed
- **THEN** sync is off, no network accesses are made for sync, and all functions work locally

#### Scenario: Enable sync

- **WHEN** the user enables sync, enters a server URL and the secret and triggers the connection test
- **THEN** the app shows the result of the test (reachable/error) without changing local data

### Requirement: Automatic sync triggers

With configured, enabled sync, the app SHALL synchronise automatically: (a) when the app is opened, if the device is online, and (b) at the end of every session, if the device is online. In addition, a manual upload button with a display of the pending records SHALL exist. During an upload no second one is possible at the same time (inflight guard).

#### Scenario: Sync on app open

- **WHEN** the app is opened with enabled sync and an existing network connection and pending records exist
- **THEN** an upload of the pending records starts automatically

#### Scenario: Sync at session end

- **WHEN** the user ends a session and the device is online (sync enabled)
- **THEN** an upload of the pending records starts automatically

#### Scenario: Offline everything stays local

- **WHEN** the app is opened offline or a session is ended offline
- **THEN** no sync takes place, all data stays locally pending, and the playing flow is usable without restriction

### Requirement: Confirmation-based marking instead of deletion

After a successful response (HTTP 200 with ACK lists), the app SHALL mark locally exactly the records as `synced` whose IDs are contained in the ACK lists – and never others. The sync process itself deletes no local data.

#### Scenario: Only confirmed records are marked

- **WHEN** the server confirms 10 of 15 sent shot IDs
- **THEN** the app marks exactly these 10 shots as `synced`; the remaining 5 stay `pending`

#### Scenario: Full upload leaves the history intact

- **WHEN** all sent IDs were confirmed
- **THEN** no `pending` records are left, all remain stored locally and the app shows a success message with time and count

### Requirement: No data loss on errors

On network errors, timeouts, HTTP error status (incl. 401), invalid or incomplete responses, the app MUST keep all local data unchanged (status `pending`) and show an understandable error message; a renewed sync remains possible.

#### Scenario: Sync in airplane mode fails

- **WHEN** a sync is triggered with the network switched off
- **THEN** the app shows an error message and all records remain locally as `pending`

#### Scenario: Wrong secret

- **WHEN** the server rejects the sync with 401
- **THEN** all data remains locally unchanged and the app shows an understandable error message (hint on URL/secret)

### Requirement: Storage mode and retention

The app SHALL offer a storage mode: "local first" (default) keeps all data locally permanently; "minimal local" removes synced sessions that are older than the retention period. The period SHALL be configurable (default 30 days), measured from the start time of the session. Exclusively SHALL be removed: (a) only sessions with status `synced` (incl. their shots), (b) only after successful server contact (sync/connection test), (c) only in the mode "minimal local". If sync is off or the server unreachable, nothing is removed; unsynced data is never removed automatically.

#### Scenario: Local first keeps everything

- **WHEN** the storage mode is "local first" and sessions are synced
- **THEN** all sessions and shots remain stored locally permanently

#### Scenario: Minimal local clears up after a successful sync

- **WHEN** the mode is "minimal local" with a period of 30 days, a synced session is 40 days old and a sync was successful
- **THEN** this session with its shots is removed locally; newer and unsynced sessions remain

#### Scenario: Server unreachable – no removal

- **WHEN** the mode is "minimal local", but the server is unreachable
- **THEN** nothing is removed locally, not even old synced sessions

#### Scenario: Configure the period

- **WHEN** the user sets the retention period to 60 days
- **THEN** in the mode "minimal local" only synced sessions older than 60 days are removed

### Requirement: Sync status display

The app SHALL permanently display the time and the number of records of the last successful sync, as well as the number of pending records.

#### Scenario: Last sync visible

- **WHEN** the user opens the sync section after a successful sync
- **THEN** they see the time and number of the last transferred records, also after an app restart
