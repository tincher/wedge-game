# Proposal

## Why

`multi` sign-in today depends on an emailed **magic link** (`<app-url>#verify=<code>`) that the app intercepts at boot. In the app's actual deployment target – the **installed PWA on the iPhone (standalone)** – that link can never reach the app: iOS opens email links in Safari, and Safari keeps storage separate from the installed app, so the session lands in the wrong container while the single-use code is already burned. `window.open`/popup hand-offs are unavailable in standalone mode too. The email sign-in path therefore fails exactly where it is needed, and the passkey flow has no usable bootstrap on a fresh device.

## What Changes

- The email delivers a **short, typeable sign-in code** (8 characters from an unambiguous 32-character alphabet, e.g. `K7MQ-2XPD`) instead of relying on the link. Same trust model as the magic link: 15-minute lifetime, single-use, stored only as a SHA-256 hash; the verify endpoint stays `POST /api/auth/verify` with `{ code }` – no API contract change.
- The sign-in screen gains a **code entry field**: enter the email, request a code, type the code into the app, signed in. This works identically in Safari, in a desktop browser and in the installed standalone PWA – no link opening, no cross-container hand-off.
- **Passkey-first ordering**: „Sign in with passkey“ becomes the primary action of the signed-out block; email + typed code is the fallback/bootstrap. After a code sign-in the app offers to **save a passkey** (Face ID/Touch ID) so future sign-ins need neither email nor link.
- The `#verify=` boot deep link **stays** (it still works for browser users; the link simply carries the same short code), but it is no longer the required path. The email link becomes **optional**: `WEDGE_AUTH_MAGIC_LINK_URL` is no longer required in `multi` mode; the email always carries the code.
- **Guessing stays impractical**: the 8-character code from a 32-character alphabet carries ~40 bits of entropy, a new request for an email invalidates that email's outstanding codes, and the existing per-IP verify rate limit (`WEDGE_AUTH_VERIFY_RATE_LIMIT`) answers brute-force attempts with HTTP 429. No new rate-limit configuration.
- `single` mode (shared secret), the REST contract, the storage schema and `WEDGE_AUTH_VERIFY_RATE_LIMIT` semantics are unchanged. No string is hard-coded: new copy goes into both i18n catalogs, new error texts into `errors.json` (English).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-auth`: the emailed magic link becomes a typeable sign-in code (short, unambiguous alphabet, 15 min, single-use, hashed; a new request invalidates the address's outstanding codes and the per-IP verify limit stays the guessing defence — no per-code attempt counter, see design D2); `multi` requires **code delivery** and the magic-link URL becomes optional; anti-enumeration and rate limiting keep their exact guarantees.
- `settings-screen`: the signed-out credential block is passkey-primary with email + code entry; a code sign-in triggers the passkey offer; the `#verify=` boot deep link is kept but secondary.
- `shot-sync`: the credential-step wording of the `multi` flow describes email + typed code (plus passkey) instead of the magic-link deep link as the sign-in path.
- `env-config`: `WEDGE_AUTH_MAGIC_LINK_URL` changes from required-in-`multi` to optional (its absence simply omits the link from the email).
- `e2e-tests`: Playwright coverage of the new flow – request code, type code, signed in; passkey button primary in the signed-out block; passkey offer after a code sign-in; deep link still verified at boot.

## Impact

- **Server**: `server/src/server/auth/tokens.py` (short code generation, invalidate outstanding codes per email on re-request), `server/src/server/auth/mail.py` (code-first email template, optional link), `server/src/server/api/auth_routes.py` + `server/src/server/auth/config.py` (optional `WEDGE_AUTH_MAGIC_LINK_URL`), `server/src/server/db.py` (drop outstanding codes for the address), `.env.schema` (description), `server/tests/`.
- **App**: `app/src/ui/configSyncAccountView.js` (code entry field + passkey-primary layout, signed-in passkey offer), `app/src/ui/appAccount.js` (verify-code action, offer state), `app/src/auth/authService.js` (reuse `verifyMagicLink` for the typed code), `app/src/auth/bootVerify.js` (unchanged behavior, now secondary), `app/src/i18n/locales/{de,en}.json` + `errors.json` (keys for code entry, offer and failures in both languages).
- **E2E**: `app/e2e/helpers/accountMocks.js` (code request/verify routes), updated `app/e2e/account.spec.js`, new `app/e2e/signin-code.spec.js`; `app/e2e/passkey-signin.spec.js` keeps covering the passkey picker.
- **Not affected**: `single` mode, sync payload, export endpoints, passkey ceremony internals, session token model.
