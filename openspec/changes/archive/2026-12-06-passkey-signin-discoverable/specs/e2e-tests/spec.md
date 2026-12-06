## ADDED Requirements

### Requirement: E2E suite covers passkey sign-in after sign-out

The Playwright spec `app/e2e/passkey-signin.spec.js` SHALL prove in the built
bundle that a passkey is offered again after sign-out. The WebAuthn ceremony
SHALL run against Chrome's CDP virtual authenticator (added per page context,
`browserName === 'chromium'` only) instead of the `navigator.credentials` double
of `account.spec.js`, because only a real authenticator models discoverability:
a credential created with `hasResidentKey: false` is invisible to a request
whose `allowCredentials` is empty. The mocked server SHALL come from
`app/e2e/helpers/accountMocks.js` (`mockAuthServer`, `REGISTRATION_OPTIONS`),
navigation from `app/e2e/helpers/settings.js` (`openSettings`, `openSync`,
`writeSettings`, `readStore`) and the German UI from
`app/e2e/helpers/lang.js`.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/passkey-signin.spec.js`

#### Scenario: A non-discoverable passkey is offered after sign-out

- **WHEN** a passkey is registered with a virtual authenticator that cannot create resident credentials, the test signs out, reloads the app and presses „Mit Passkey anmelden“
- **THEN** the email field still holds the account email (also after the reload), `POST /api/auth/passkey/assert/options` carries it, `allowCredentials` names the registered credential, `POST /api/auth/passkey/assert/verify` follows and the account is signed in again

#### Scenario: A discoverable passkey signs in without an email

- **WHEN** the registration options request `residentKey: "required"`, the virtual authenticator can create resident credentials, the test signs out, clears the email field and presses „Mit Passkey anmelden“
- **THEN** the authenticator holds a resident credential, the request carries `{ email: null }` with an empty `allowCredentials` list, and the account is signed in again

#### Scenario: The spec is sensitive to the regression

- **WHEN** the app stops keeping the account email across sign-out
- **THEN** the first scenario fails on the empty email field (it did before the fix)
