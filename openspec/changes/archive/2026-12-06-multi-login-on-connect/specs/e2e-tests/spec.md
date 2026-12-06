## ADDED Requirements

### Requirement: E2E suite covers the immediate multi sign-in on connect

The Playwright spec `app/e2e/account.spec.js` SHALL prove in the built bundle that a `multi` server's sign-in flow appears without a secret and without a connection test, both while typing the URL and at boot with a stored configuration, and that a device without a known auth mode shows neither credential until the user connects. It uses the mocked server from `app/e2e/helpers/accountMocks.js` (`page.route` for `**/api/auth/mode` and the auth endpoints), the navigation helpers from `app/e2e/helpers/settings.js` (`openSettings`, `openSync`, `readSettings`, `writeSettings`) and the language fixture from `app/e2e/helpers/lang.js` (German UI). The existing `single`-mode scenarios SHALL stay unchanged in behaviour: URL, secret field, connection test and save as before.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/account.spec.js`

#### Scenario: A fresh sync screen is neutral

- **WHEN** the test opens the sync screen on a fresh installation (no stored auth mode, sync off)
- **THEN** `#sync-credentials` carries `data-auth-mode="unknown"`, neither `#settings-sync-secret` nor `#auth-send-link` exists, `#auth-mode-status` is visible, and no `/api/auth/mode` request was made

#### Scenario: Typed multi URL switches to sign-in without a secret step

- **WHEN** the test opens sync, types the URL of the mocked `multi` server and pauses
- **THEN** `GET /api/auth/mode` was requested, `#auth-send-link` is visible, `#settings-sync-secret` has a count of 0, the same `#settings-server` node still holds the typed URL, and IndexedDB still contains the previously stored URL and its unknown mode (nothing was saved)


#### Scenario: Boot discovery is the sign-in gate

- **WHEN** a device with sync enabled, a stored `single` mode and the URL of the mocked `multi` server is reloaded online and the sync screen is opened
- **THEN** the stored mode becomes `multi`, the sign-in flow is visible without any secret field and without a connection test

#### Scenario: Saving an untouched prefilled URL gates without a restart

- **WHEN** the test starts sync with a stored `multi` server URL while sync is off, switches sync on and clicks `#save-sync` without typing a URL or reloading
- **THEN** the mode probe runs, `#sync-credentials` switches to `multi`, `#auth-send-link` is visible, `#settings-sync-secret` has a count of 0, `#sync-test-result` contains „Anmeldung erforderlich“, and a following `#sync-now` shows the sign-in gate with no `/api/sync` request and no error banner

#### Scenario: Switching sync on reveals the account flow without a save

- **WHEN** the test starts with a stored `multi` server URL, no known auth mode and sync off, opens the sync screen and switches `#settings-sync-enabled` on
- **THEN** one mode request is made, `#sync-credentials` switches to `multi`, `#auth-send-link` is visible, `#settings-sync-secret` has a count of 0, the stored `syncEnabled` is still `false`, and `authMode` becomes `multi` without a save or reload

#### Scenario: An unreachable server keeps the credential area neutral

- **WHEN** the mode endpoint fails, the sync screen is opened with no known mode and sync is switched on
- **THEN** `#sync-credentials` stays `unknown`, `#auth-mode-status` names the unreachable server, `#auth-mode-retry` is visible, neither credential field exists, and no error banner appears

#### Scenario: Single mode stays byte-for-byte the old flow

- **WHEN** the test types the URL of the mocked `single` server
- **THEN** the mode is discovered without a secret, `#settings-sync-secret` stays visible, no account UI appears, and the connection test still reports reachable

#### Scenario: Offline boot stays local and silent

- **WHEN** the app is reloaded offline with a stored `multi` configuration
- **THEN** the setup is usable, no auth-mode request is made, and the sync screen still shows the sign-in flow from the stored mode without a secret field
