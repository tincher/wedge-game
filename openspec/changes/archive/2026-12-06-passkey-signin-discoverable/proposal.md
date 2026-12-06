# Proposal

## Why

A user signed in with a magic link, added a passkey, signed out and then pressed
„Mit Passkey anmelden“ – and the browser offered no passkey at all. The server
log showed the assertion *options* being served (three attempts) and not a single
`assert/verify` call: the browser was handed a request that had nothing to offer.

Two independent decisions produced that request:

1. **The registration never asked for a discoverable passkey.** The creation
   options carried no `authenticatorSelection`, so the browser applied its
   default `residentKey: "discouraged"`. A credential created that way is only
   reachable when the request names its id; it is invisible to the
   discoverable-credential request ("show every passkey of this site").
2. **The app dropped the account email at sign-out.** The passkey button posts
   the email field, the field was cleared with the account, so the app asked for
   `{ email: null }`. The server answered `allowCredentials: []` – the
   discoverable request – and the picker had nothing to show. The same
   credential *was* reachable: the very same endpoint with the account email
   answers `allowCredentials: [{ id: <stored credential id> }]`.

So the device held a working passkey that no path of the UI could name.

## What Changes

- **Registration asks for a discoverable passkey.**
  `start_registration` sends `authenticatorSelection` with
  `residentKey: "required"` (and `userVerification: "preferred"`), so new
  passkeys are stored as discoverable credentials and appear in the signed-out
  picker even when no email is given.
- **Sign-in keeps naming the account.** Signing out keeps the account email in
  the sign-in field and in the settings (`lastAccountEmail`, device-local), so
  the passkey request is narrowed to that account's credential id – also after
  an app reload. This is what rescues passkeys that were registered before the
  discoverable request existed, including the user's current one.
- **The discoverable request stays an explicit empty list.** WebKit asks for a
  security key instead of showing the picker when `allowCredentials` is missing,
  so the server keeps sending `allowCredentials: []` for an unknown or absent
  email (no behaviour change; documented by a test).
- **No account enumeration.** The narrowed and the discoverable answer stay
  indistinguishable for unknown addresses, as before.

Out of scope: passkey management (renaming/removing credentials), the sync UI
around the credential section, and any change to the relying-party
configuration.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-auth`: Passkey registration requests a discoverable credential
  (`residentKey: "required"`); passkey sign-in with the account email names that
  account's credential ids, and the request without an email stays the explicit
  discoverable request.
- `settings-screen`: The signed-in account's email stays in the sign-in field
  after sign-out and across a reload (`lastAccountEmail` in the settings), so
  „Mit Passkey anmelden“ can narrow the request to that account.
- `e2e-tests`: Playwright coverage in `app/e2e/passkey-signin.spec.js` with
  Chrome's CDP virtual authenticator for both the non-discoverable and the
  discoverable passkey.

## Impact

- **`server/src/server/auth/passkeys.py`**: `start_registration` sends
  `authenticator_selection` (`residentKey` required, user verification
  preferred); `start_assertion` documents the explicit empty list.
- **`app/src/ui/appAccount.js`**: sign-out keeps the account email for the
  sign-in field and stores it as `lastAccountEmail` in the settings.
- **`app/src/ui/app.js`**: the boot seeds the sign-in field from
  `lastAccountEmail`, so the email survives a reload.
- **`app/src/repos/settingsRepo.js`**: `lastAccountEmail` (default `''`).
- **Tests**: `server/tests/test_passkeys.py`, `app/src/ui/appAccount.test.js`,
  `app/e2e/passkey-signin.spec.js` (new).
- **Not affected**: the REST contract, storage schema, sync payload, the
  magic-link flow, `single` mode, and the relying-party configuration.
