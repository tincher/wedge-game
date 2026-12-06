# Tasks

## 1. Server: registration asks for a discoverable passkey

- [x] 1.1 Send `authenticatorSelection` in `start_registration`
  (`server/src/server/auth/passkeys.py`): `residentKey: "required"`,
  `userVerification: "preferred"`; verify
  `server/tests/test_passkeys.py::test_registration_options_ask_for_a_discoverable_passkey`
  asserts `residentKey`/`requireResidentKey`/`userVerification`
- [x] 1.2 Prove the narrowed assertion still names the stored credential for a
  credential registered without discoverability and that the request without an
  email stays an explicit empty list; verify
  `test_assert_options_offer_the_account_credential_by_id` and
  `test_assert_options_empty_list_for_an_unknown_or_missing_email`

## 2. App: the account email survives sign-out

- [x] 2.1 Keep the signed-in account's email in `state.authUi.email` when
  `handleSignOutConfirm` resets the UI (`app/src/ui/appAccount.js`), so the
  signed-out screen prefills the field and „Mit Passkey anmelden“ posts it;
  verify `app/src/ui/appAccount.test.js` ("keeps the account email for the next
  passkey sign-in after sign-out")
- [x] 2.2 Persist that email as `lastAccountEmail` in the settings on sign-out
  (`app/src/repos/settingsRepo.js` default, written by `handleSignOutConfirm`)
  and seed `state.authUi.email` from it at boot (`app/src/ui/app.js`), so the
  field is prefilled after a reload too; verify the unit test asserts the stored
  key and the E2E spec reloads before the passkey sign-in

## 3. Verification

- [x] 3.1 Replay `POST /api/auth/passkey/assert/options` on an isolated server
  with the live database copy for omitted email, `email: ""` and the real
  account email; compare `allowCredentials` with the stored `credential_id`
- [x] 3.2 Reproduce the invisible picker with Chrome's CDP virtual authenticator
  against an isolated server: `hasResidentKey: false` + the pre-fix app fails
  (no `assert/verify`), the fixed app signs in; `hasResidentKey: true` with the
  fixed server registers a resident credential and signs in with an empty field
- [x] 3.3 `XDG_CONFIG_HOME=~/.cache/varlock/xdg PATH=~/.cache/varlock/bin:$PATH UV_NO_CONFIG=1 varlock run -- uv run --project server pytest` green
- [x] 3.4 `cd app && npm test` and `cd app && npm run test:e2e` green

## 4. E2E

- [x] 4.1 Add `app/e2e/passkey-signin.spec.js`: non-discoverable passkey +
  sign-out + „Mit Passkey anmelden“ signs in (asserts the posted email and the
  `assert/verify` call), and a discoverable passkey signs in with a cleared
  email field; the virtual authenticator is added through CDP, the mocked server
  reuses `app/e2e/helpers/accountMocks.js`, navigation uses
  `app/e2e/helpers/settings.js`
- [x] 4.2 Confirm the new spec fails without the app fix (email field empty →
  no assertion) and passes with it
