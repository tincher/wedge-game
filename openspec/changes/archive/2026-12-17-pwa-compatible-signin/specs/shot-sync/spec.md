# shot-sync Delta

## MODIFIED Requirements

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
