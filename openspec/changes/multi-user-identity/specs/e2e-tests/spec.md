## ADDED Requirements

### Requirement: E2E suite covers the app-side account flow

The Playwright spec `app/e2e/account.spec.js` SHALL test the app-side sign-in and account behaviour against a mocked server: `page.route('**/api/auth/mode', …)` reports `multi` (or `single`), and the auth/sync endpoints deliver controlled responses (a session token, 401, or a magic-link/WebAuthn handshake), so no real server is needed. Checked are: in `multi` mode the sync area shows the sign-in flow instead of the secret field (and vice versa in `single` mode); a successful sign-in shows the account email and a sign-out action; the sync upload carries `Authorization: Bearer <session-token>` (not the shared secret); and sign-out clears the local data. Server-side user scoping (a user cannot read another's data) is covered by the server pytest suite, not here. The spec uses the shared helpers from `app/e2e/helpers/voiceMocks.js` and `app/e2e/helpers/settings.js`.

#### Scenario: Multi mode shows sign-in instead of the secret field

- **WHEN** the test configures sync against a server whose `**/api/auth/mode` reports `multi`
- **THEN** the sync area shows the email/passkey sign-in flow and no `#settings-sync-secret` field

#### Scenario: Single mode keeps the secret field

- **WHEN** the test configures sync against a server whose `**/api/auth/mode` reports `single`
- **THEN** the sync area shows the shared-secret field and no sign-in flow

#### Scenario: Sync carries the session token

- **WHEN** the user signs in and a sync runs
- **THEN** `POST /api/sync` is sent with `Authorization: Bearer <session-token>` and not the shared secret

#### Scenario: Sign-out clears local data

- **WHEN** the signed-in user taps sign-out
- **THEN** the local clubs/sessions/shots are cleared and the sign-in flow is shown again

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `account.spec.js`
