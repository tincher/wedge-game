## 1. Configuration and schema

- [ ] 1.1 Add the auth variables to `.env.schema` (`WEDGE_AUTH_MODE`, `WEDGE_AUTH_RP_ID`, `WEDGE_AUTH_ORIGIN`, `WEDGE_AUTH_MAGIC_LINK_URL`, `WEDGE_AUTH_VERIFY_RATE_LIMIT`, `WEDGE_AUTH_TOKEN_TTL`, `WEDGE_AUTH_ALLOW_REGISTRATION`, `WEDGE_AUTH_LEGACY_USER_EMAIL`, `WEDGE_SMTP_*`) with types, defaults (multi-only values default empty) and `@sensitive` markers; verify `varlock load` validates and regenerates `server/src/server/env.py` without secrets, and that `multi` mode without the required RP/SMTP/magic-link values aborts startup with a clear error
- [ ] 1.2 Extend the SQLite schema (`db.py`) with `users`, `auth_sessions` and `credentials` tables, create the implicit user row (fixed constant id) at startup, and add a `user_id` column on `clubs`/`sessions`/`shots` defaulting to the implicit user's id so existing rows are attributed automatically; verify `varlock run -- uv run --project server pytest` still green and an existing database opens with the new columns and the implicit user

## 2. Auth core

- [ ] 2.1 Implement the `require_user` dependency that resolves the current user in both modes — `single`: shared secret → the implicit user row; `multi`: session-token hash lookup in `auth_sessions` → user; verify pytest covers single-mode unchanged, multi-mode 401 on the old secret, and missing-mode fallback to `single`
- [ ] 2.2 Implement session token issuance, SHA-256 hashed storage, TTL check and revocation (`auth_sessions` table); verify pytest covers valid/expired/revoked tokens

## 3. Magic link registration and sign-in

- [ ] 3.1 Implement the magic-link request and verify endpoints (256-bit single-use code, stored only hashed, 15-minute lifetime, email required, `WEDGE_AUTH_ALLOW_REGISTRATION` honoured, verify rate-limited per client IP via `WEDGE_AUTH_VERIFY_RATE_LIMIT` → English HTTP 429 on excess) with SMTP delivery behind a test-double; verify pytest covers new-email, existing-email, reuse, expiry, rate limit, disabled registration, and that the request response never reveals whether an email exists
- [ ] 3.2 Wire SMTP delivery via stdlib `smtplib` from the `WEDGE_SMTP_*` config and the `WEDGE_AUTH_MAGIC_LINK_URL` base; verify a captured outbound email contains the link and no code is returned in any response body, and that `multi` mode rejects link issuance when SMTP is unconfigured

## 4. Passkeys (WebAuthn)

- [ ] 4.1 Add the `webauthn` dependency (`uv add --project server webauthn`) and implement WebAuthn registration and assertion endpoints bound to the configured `RP_ID`/`ORIGIN`, storing credentials against the user; verify pytest covers register, sign-in, and unknown-credential rejection
- [ ] 4.2 Make passkey registration optional at first sign-in and re-registerable later; verify the flow signs in with magic link alone and later with a passkey

## 5. User-scoped data and migration

- [ ] 5.1 Scope `store_batch`, `get_session`, `export_shots` and the export query to the resolved user, attribute new rows with the user's `user_id`, and guard the session/club upserts with `WHERE <table>.user_id = excluded.user_id` so a foreign record ID in a batch cannot modify another user's row; verify pytest proves a user cannot read or overwrite another user's data (sync, export, single-session export, foreign-ID batch)
- [ ] 5.2 Implement the one-time legacy claim driven by `WEDGE_AUTH_LEGACY_USER_EMAIL` and the `single → multi` switch (a single idempotent `UPDATE … WHERE user_id = <implicit>` when the designated account is created or signs in); verify pytest covers the designated account claiming the implicit user's rows exactly once, other accounts starting empty, and an unset email leaving the rows with the implicit user (invisible to all accounts)

## 6. App sign-in and account state

- [ ] 6.1 Add server auth-mode discovery (`GET /api/auth/mode`) to the sync connection path and render the secret field (single) or sign-in flow (multi) accordingly; verify the sync settings view updates without a full-render regression
- [ ] 6.2 Add the account state (session token in IndexedDB, email, signed-in flag), `authHeaders` sending the session token in `multi` mode, and sign-out that revokes the token, warns when unsynced `pending` records would be lost, and only then clears local data; verify unit tests cover the token never entering the settings draft mirror
- [ ] 6.3 Intercept a `#verify=<code>` magic-link fragment at boot, before the hash router runs: call the verify endpoint once, store the session token, strip the fragment, and show the server's English error for invalid/expired/used codes; verify unit tests cover the boot handling and the fragment cleanup
- [ ] 6.4 Add the sign-in screen and signed-in account display (email + sign-out) with the i18n strings in both `de` and `en` catalogs; verify `cd app && npm test` green and the i18n parity test passes

## 7. E2E and localization

- [ ] 7.1 Add the new auth error messages to `server/src/server/messages.py` (English only, including the HTTP 429 rate-limit message) and use them in the auth endpoints; verify the server-localization tests cover identical English text with and without `Accept-Language`
- [ ] 7.2 Add the Playwright spec `app/e2e/account.spec.js` (mode discovery, sign-in vs secret field, session-token sync header, `#verify=` deep-link sign-in at boot, WebAuthn via a mocked `navigator.credentials` / CDP virtual authenticator, sign-out warning with pending data and clearing of local data) using the shared helpers; verify `cd app && npm run test:e2e` green including the new spec
