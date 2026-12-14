# Tasks

## 1. Server: sign-in codes replace link-only delivery

- [x] 1.1 Generate the typeable code in `server/src/server/auth/tokens.py`: 8 Crockford Base32 characters (~40 bits), displayed `XXXX-XXXX`; keep the SHA-256 hash storage, 15-min TTL and the `<base>#verify=<code>` link only when a base URL is set; verify extended `server/tests/test_magic_link.py` asserts length/alphabet, normalization-insensitive hashing and link-less mode
- [x] 1.2 Normalize submitted codes before hashing (uppercase, strip `-`/spaces) in the verify path so typed input matches, while legacy 64-char hex codes still verify; verify a parametrized case in `server/tests/test_magic_link.py` (typed lowercase, legacy hex, unknown code → identical rejection)
- [x] 1.3 Invalidate outstanding codes per email on a new request: add `Storage.delete_open_magic_links(email)` (or equivalent in `server/src/server/db.py`) used by `initiate_magic_link`; verify a test shows only the newest code consumes and `used_at` rows are untouched
- [x] 1.4 Rewrite the email in `server/src/server/auth/mail.py`: subject/body name the code first („Your Wedge Game sign-in code“), link appended only when configured; verify `server/tests/test_magic_link.py` inspects `magic_link_message` for code groups and link-optional bodies
- [x] 1.5 Make `WEDGE_AUTH_MAGIC_LINK_URL` optional in `multi`: drop it from the required list in `server/src/server/auth/config.py`, update the `.env.schema` description, regenerate via `varlock load` and confirm `server/src/server/env.py`; verify the startup-validation test now starts `multi` with an empty URL and still aborts on missing RP id/origin/SMTP naming the missing variables
- [x] 1.6 Keep error texts aligned (`server/src/server/messages.py`): the verify rejection stays one identical English message for unknown/used/invalidated/expired; verify `varlock run -- uv run --project server pytest` green from the repo root

## 2. App: passkey-primary block with code entry

- [x] 2.1 Restructure the signed-out block in `app/src/ui/configSyncAccountView.js`: passkey button primary (top), email field + code-request button below; after a request render `#settings-auth-code` (`inputmode=text`, `autocomplete=one-time-code`, `autocapitalize=characters`) with a verify action and „neuen Code senden“; verify extended `configSyncAccountView.test.js` covers both sub-states and that no secret field renders in `multi`
- [x] 2.2 Wire the actions in `app/src/ui/appAccount.js`: request keeps `requestMagicLink` + `ensureServerUrl`; add `handleVerifyCode` normalizing the typed value (or delegate to server normalization), calling `verifyMagicLink`, storing via `saveSession` and firing the existing `onSignedIn` restore; wrong code shows the server's English error and keeps the field; verify `appAccount.test.js`
- [x] 2.3 Add the passkey offer to the signed-in block: shown when the session came from a typed code (`state.authUi` session-only flag) and `isPasskeySupported()`, reusing `onAddPasskey`; dismissing keeps the session; verify `configSyncAccountView.test.js` + `appAccount.test.js`
- [x] 2.4 Protect the new credential field like the existing ones: exclude `settings-auth-code` (value, id, focus) from the `sessionStorage` draft mirror in `app/src/ui/settingsDraftStorage.js`; verify `settingsDraftStorage.test.js` rejects the code in the mirror
- [x] 2.5 Add all new copy to **both** catalogs `app/src/i18n/locales/de.json` and `en.json` (code request/verify/resend/offer + updated `linkSent` semantics: „Code ins App eingeben“), and any new error keys to `errors.json` (English only); verify `cd app && npm test` (i18n parity + structure tests) green

## 3. E2E

- [x] 3.1 Extend `app/e2e/helpers/accountMocks.js`: the mocked verify accepts the typed short code and answers `sessionPayload()`, the magic-link request route records payloads; reuse in both account specs
- [x] 3.2 Add `app/e2e/signin-code.spec.js` per `specs/e2e-tests/spec.md`: passkey button primary in the signed-out block; request → code entry → signed-in (assert `POST /api/auth/verify` carries the normalized code and the next sync uses the token bearer); wrong code stays signed out with the English error; code sign-in shows the passkey offer; helpers: `accountMocks.js`, `settings.js`, German auto-fixture `lang.js`
- [x] 3.3 Update `app/e2e/account.spec.js` to the new block layout (button ids/copy) while keeping the boot `/#verify=` scenarios green; verify the spec still proves strip-once-and-store behavior
- [x] 3.4 Run `cd app && npm run test:e2e` green including `signin-code.spec.js` (this closes the e2e-tests delta's "all green" scenario)

## 4. Integration checks

- [x] 4.1 End-to-end against the real stack: `varlock run -- uv run --project server uvicorn …` with `WEDGE_AUTH_MODE=multi` and an empty `WEDGE_AUTH_MAGIC_LINK_URL`; request a code (captured from the SMTP-less test sender or a local sink), type it into the running app preview; verify sign-in, restore and a synced batch carry the session bearer — documents deployment behavior for the settings footer
- [ ] 4.2 iPhone installed-PWA smoke: with the app added to the home screen, complete a code sign-in without leaving the app and confirm the passkey offer + a subsequent passkey sign-in (or, where WebAuthn is unavailable standalone, confirm the code path remains the documented steady fallback)
- [x] 4.3 Full suite: `cd app && npm test`, `cd app && npm run test:e2e`, `varlock run -- uv run --project server pytest` all green

## Workflow follow-up

- Archive via `/opsx-archive` after user testing on the iPhone; main-spec sync (`user-auth`, `settings-screen`, `shot-sync`, `env-config`, `e2e-tests`) happens there.
- Handover names the worktree path per AGENTS.md; no push from the agent.
