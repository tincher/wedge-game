# shot-sync Specification

## Purpose
Transfers the locally recorded practice data automatically or manually to the configured server and marks it as synced only after a secured confirmation – data loss is excluded; an optional retention removes only confirmed, old sessions and only when the server is reachable.

## Requirements

### Requirement: Sync configuration, off by default

Sync SHALL be configurable in the settings and **off** by default. To enable it, the user SHALL enter a server URL (default: prefilled with the public Cloudflare URL of their own deployment; self-hosters enter their own URL; development: `tincher.de`); the app offers a connection test (health endpoint). The app SHALL discover the server's auth mode from the server as soon as a server URL is available – at boot when sync is enabled and a URL is stored (online only), in the sync screen while a URL is typed (debounced), and on the explicit save of the sync settings with sync enabled – and adapt the credential step **before** any secret entry, save or successful connection test: in `single` mode the user enters the shared secret, in `multi` mode the user signs in to an account (passkey sign-in as the primary path, with an emailed, typed sign-in code as the fallback; the optional `#verify=` deep link additionally signs the app in at boot) and no secret field is shown. The shared secret is never the `multi` credential; discovery needs none. The discovery MUST NOT run when sync is off, when no URL is configured or when the device is offline, and a failed probe stays silent without changing the stored mode. If sync is not configured or off, no sync takes place and the app behaves fully locally. An empty URL counts as "not configured" – the URL must always be set explicitly (no same-origin fallback to `/api`). Cross-origin servers (CORS) are out of scope: the app and API are same-origin.

#### Scenario: Fresh installation is offline-first

- **WHEN** the app is freshly installed
- **THEN** sync is off, no network accesses are made for sync (including no auth-mode probe), and all functions work locally

#### Scenario: Enable sync

- **WHEN** the user enables sync, enters a server URL and the secret and triggers the connection test
- **THEN** the app shows the result of the test (reachable/error), without changing local data

#### Scenario: Enable sync in multi mode

- **WHEN** the user enables sync, enters a server URL and the server reports `multi` mode
- **THEN** the app shows a sign-in flow (passkey + email/code entry) instead of a secret field as soon as the mode is discovered, without waiting for a secret or a connection test, and the connection test reflects the sign-in state; in `multi` mode the upload SHALL carry the account session token, never the shared secret

#### Scenario: Mode discovery needs no secret and no test

- **WHEN** a server URL becomes available (typed in the sync screen or stored with sync enabled at boot) and the device is online
- **THEN** the app requests `GET /api/auth/mode` without an Authorization header, without saving the settings and without a connection test

#### Scenario: Discovery stays offline and silent

- **WHEN** the device is offline, sync is off or no URL is configured
- **THEN** no auth-mode request is made and local play works unchanged; a failed probe changes no stored state and shows no message

#### Scenario: First enablement gates on the explicit save

- **WHEN** sync is off with a usable URL stored, the user switches sync on and saves without typing a URL
- **THEN** the save probes `GET /api/auth/mode`; a `multi` answer persists the mode and the next sync takes the account gate instead of sending the shared secret, while a `single` or unusable answer changes nothing

#### Scenario: Server rejects the shared secret in multi mode

- **WHEN** the stored mode is `multi` and no account session token exists
- **THEN** a sync attempt refuses before contacting the server (status `signedOut`) and keeps all data local while the single-mode bearer is never sent
### Requirement: Automatic sync triggers

With sync configured and enabled, the app SHALL sync automatically: (a) when the app is opened if the device is online, and (b) at the end of every session if the device is online. In addition, a manual upload button with a display of pending records SHALL exist. During an upload no second one is possible at the same time (inflight guard).

#### Scenario: Sync on app open

- **WHEN** the app is opened with sync enabled and an existing network connection and pending records exist
- **THEN** an upload of the pending records starts automatically

#### Scenario: Sync at session end

- **WHEN** the user ends a session and the device is online (sync enabled)
- **THEN** an upload of the pending records starts automatically

#### Scenario: Offline everything stays local

- **WHEN** the app is opened offline or a session is ended offline
- **THEN** no sync takes place, all data stays locally pending, and the play flow is fully usable

### Requirement: Confirmation-based marking instead of deletion

After a successful response (HTTP 200 with ACK lists), the app SHALL locally mark exactly those records as `synced` whose IDs are contained in the ACK lists – and never others. The sync process itself deletes no local data.

#### Scenario: Only confirmed records are marked

- **WHEN** the server confirms 10 of 15 sent shot IDs
- **THEN** the app marks exactly these 10 shots as `synced`; the remaining 5 stay `pending`

#### Scenario: Full upload leaves the history intact

- **WHEN** all sent IDs were confirmed
- **THEN** no `pending` records are present anymore, all stay stored locally and the app shows a success message with timestamp and count

### Requirement: No data loss on errors

On network errors, timeouts, HTTP error statuses (incl. 401), invalid or incomplete responses, the app MUST keep all local data unchanged (status `pending`) and show an understandable error message; a renewed sync remains possible.

#### Scenario: Sync in airplane mode fails

- **WHEN** a sync is triggered with the network switched off
- **THEN** the app shows an error message and all records remain locally as `pending`

#### Scenario: Wrong secret

- **WHEN** the server rejects the sync with 401
- **THEN** all data stays locally unchanged and the app shows an understandable error message (hint on URL/secret)

### Requirement: Storage mode and retention

The app SHALL offer a storage mode: "local first" (default) keeps all data locally permanently; "minimal local" removes synced sessions that are older than the retention period. The period SHALL be configurable (default 30 days), measured from the session's start time. Removed SHALL be exclusively: (a) only sessions with status `synced` (incl. their shots), (b) only after successful server contact (sync/connection test), (c) only in mode "minimal local". If sync is off or the server is not reachable, nothing is removed; unsynced data is never removed automatically.

#### Scenario: Local first keeps everything

- **WHEN** the storage mode is "local first" and sessions are synced
- **THEN** all sessions and shots stay stored locally permanently

#### Scenario: Minimal local cleans up after a successful sync

- **WHEN** the mode is "minimal local" with a period of 30 days, a synced session is 40 days old and a sync was successful
- **THEN** this session with its shots is removed locally; newer and unsynced sessions stay

#### Scenario: Server not reachable – no removal

- **WHEN** the mode is "minimal local" but the server is not reachable
- **THEN** nothing is removed locally, not even old synced sessions

#### Scenario: Configure the period

- **WHEN** the user sets the retention period to 60 days
- **THEN** in mode "minimal local" only synced sessions older than 60 days are removed

### Requirement: Sync status display

The app SHALL permanently display the timestamp and the number of records of the last successful sync, as well as the number of pending records.

#### Scenario: Last sync visible

- **WHEN** the user opens the sync area after a successful sync
- **THEN** he sees the timestamp and number of the last transferred records, also after an app restart

### Requirement: A belated session end reaches the server

A session may already have been synced while it was still open. If it is closed locally later (regularly or automatically after 24 hours), the next sync SHALL deliver its `endedAt` belatedly. The server MUST accept a renewed batch with the same session ID and update `ended_at`, without changing other stored fields of the session or reporting an error. A later batch without `endedAt` MUST not delete an already stored end. The local marking stays confirmation-based (`synced` only after ACK).

#### Scenario: An open session is ended belatedly

- **WHEN** an open session was already synced with `endedAt: null`, is closed automatically later and the next sync sends it again
- **THEN** the server updates `ended_at` to the belated timestamp, the session stays unique, and the client marks it as `synced` after ACK

#### Scenario: An end is not deleted by null

- **WHEN** the server has already stored an `ended_at` for a session and another batch sends the same session without `endedAt`
- **THEN** the stored `ended_at` stays unchanged

#### Scenario: Server test covers the upsert

- **WHEN** `varlock run -- uv run --project server pytest` is executed
- **THEN** `server/tests/test_db.py` checks the session upsert (`ended_at` set, other fields unchanged, `null` deletes no end) and all server tests are green
