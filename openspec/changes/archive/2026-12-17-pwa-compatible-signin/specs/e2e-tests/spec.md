# e2e-tests Delta

## ADDED Requirements

### Requirement: E2E suite covers code sign-in without any link

The Playwright spec `app/e2e/signin-code.spec.js` SHALL prove in the built bundle that a `multi` account signs in by typing the emailed code, with no deep link and no WebAuthn involved: email entry, code request, code entry, signed-in state. The server SHALL be mocked through `app/e2e/helpers/accountMocks.js` (`mockAuthServer`, `sessionPayload`; its route set covers the code request and verify endpoints), navigation through `app/e2e/helpers/settings.js` and the German UI through the auto fixture in `app/e2e/helpers/lang.js`, so the spec needs neither a real server nor SMTP. The existing boot-deep-link coverage in `app/e2e/account.spec.js` SHALL be kept and updated to the new copy.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/signin-code.spec.js` and the updated `app/e2e/account.spec.js`

#### Scenario: Passkey is the primary sign-in action

- **WHEN** the mocked server reports `multi` mode and the sync area renders the signed-out block
- **THEN** the passkey sign-in button is present as the primary action and the email field with the code-request button is present below it, with no shared-secret field anywhere

#### Scenario: Typing the code signs the account in

- **WHEN** the user enters the account email, requests a code, types the code the mocked verify endpoint expects (in lowercase, without the separator) and confirms
- **THEN** `POST /api/auth/verify` carries the normalized code, the returned session is stored (the signed-in block shows the account email) and the next sync request uses the session token bearer

#### Scenario: A wrong code stays signed out with the server error

- **WHEN** the user submits a code the mocked server rejects as unknown/expired
- **THEN** the server's English error is shown in the block, the account stays signed out and the code field remains editable

#### Scenario: Code sign-in offers passkey registration

- **WHEN** a code sign-in completes on a device where the mocked WebAuthn support is present
- **THEN** the signed-in block shows the passkey offer and pressing it starts the registration ceremony against the mocked server

#### Scenario: The deep link still signs in at boot

- **WHEN** `app/e2e/account.spec.js` opens the app freshly with `/#verify=<valid-code>`
- **THEN** the app verifies the code once at boot, stores the session and strips the fragment (the kept behavior of the previous change)
