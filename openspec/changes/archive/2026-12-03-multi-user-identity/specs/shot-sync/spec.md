## MODIFIED Requirements

### Requirement: Sync configuration, off by default

Sync SHALL be configurable in the settings and **off** by default. To enable it, the user SHALL enter a server URL (default: prefilled with the public Cloudflare URL of their own deployment; self-hosters enter their own URL; development: `tincher.de`); the app offers a connection test (health endpoint). The app SHALL discover the server's auth mode from the server and adapt the credential step: in `single` mode the user enters the shared secret, in `multi` mode the user signs in to an account (email + passkey, plus the `#verify=` magic-link deep link handled at boot) and no secret field is shown. If sync is not configured or off, no sync takes place and the app behaves fully locally. An empty URL counts as "not configured" – the URL must always be set explicitly (no same-origin fallback to `/api`). Cross-origin servers (CORS) are out of scope: the app and API are same-origin.

#### Scenario: Fresh installation is offline-first

- **WHEN** the app is freshly installed
- **THEN** sync is off, no network accesses are made for sync, and all functions work locally

#### Scenario: Enable sync

- **WHEN** the user enables sync, enters a server URL and the secret and triggers the connection test
- **THEN** the app shows the result of the test (reachable/error), without changing local data

#### Scenario: Enable sync in multi mode

- **WHEN** the user enables sync, enters a server URL and the server reports `multi` mode
- **THEN** the app shows a sign-in flow (email + passkey) instead of a secret field, and the connection test reflects the sign-in state; in `multi` mode the upload SHALL carry the account session token, never the shared secret
