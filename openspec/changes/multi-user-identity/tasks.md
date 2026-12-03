## 1. Configuration and schema

- [ ] 1.1 Add the auth variables to `.env.schema` (`WEDGE_AUTH_MODE`, `WEDGE_AUTH_RP_ID`, `WEDGE_AUTH_ORIGIN`, `WEDGE_AUTH_MAGIC_LINK_URL`, `WEDGE_AUTH_TOKEN_TTL`, `WEDGE_AUTH_ALLOW_REGISTRATION`, `WEDGE_SMTP_*`) with types, defaults and `@sensitive` markers; verify `varlock load` validates and regenerates `server/src/server/env.py` without secrets
- [ ] 1.2 Extend the SQLite schema (`db.py`) with `users`, `sessions` and `credentials` tables and a `user_id` column on `clubs`/`sessions`/`shots` defaulting to the sentinel legacy value; verify `varlock run -- uv run --project server pytest` still green and an existing database opens with the new columns

## 2. Auth core

- [ ] 2.1 Implement the `require_user` dependency that resolves the current user in both `single` (shared secret) and `multi` (session token) modes; verify pytest covers single-mode unchanged, multi-mode 401 on the old secret, and missing-mode fallback
- [ ] 2.2 Implement session token issuance, hashed storage, TTL check and revocation (`sessions` table); verify pytest covers valid/expired/revoked tokens

## 3. Magic link registration and sign-in

- [ ] 3.1 Implement the magic-link request and verify endpoints (single-use, short-lived, email required, `WEDGE_AUTH_ALLOW_REGISTRATION` honoured) with SMTP delivery behind a test-double; verify pytest covers new-email, existing-email, reuse, expiry and disabled registration
- [ ] 3.2 Wire SMTP delivery from the `WEDGE_SMTP_*` config and the `WEDGE_AUTH_MAGIC_LINK_URL` base; verify a captured outbound email contains the link and no code is returned in any response body, and that `multi` mode rejects link issuance when SMTP is unconfigured

## 4. Passkeys (WebAuthn)

- [ ] 4.1 Implement WebAuthn registration and assertion endpoints bound to the configured `RP_ID`/`ORIGIN`, storing credentials against the user; verify pytest covers register, sign-in, and unknown-credential rejection
- [ ] 4.2 Make passkey registration optional at first sign-in and re-registerable later; verify the flow signs in with magic link alone and later with a passkey

## 5. User-scoped data and migration

- [ ] 5.1 Scope `store_batch`, `get_session`, `export_shots` and the export query to the resolved user and attribute new rows with the user's `user_id`; verify pytest proves a user cannot read or overwrite another user's data (sync, export, single export)
- [ ] 5.2 Implement the one-time legacy-data claim driven by `WEDGE_AUTH_LEGACY_USER_EMAIL` and the `single → multi` switch; verify pytest covers the designated account claiming legacy rows exactly once, other accounts starting empty, and an unset email leaving rows unclaimed

## 6. App sign-in and account state

- [ ] 6.1 Add server auth-mode discovery (`GET /api/auth/mode`) to the sync connection path and render the secret field (single) or sign-in flow (multi) accordingly; verify the sync settings view updates without a full-render regression
- [ ] 6.2 Add the account state (session token in IndexedDB, email, signed-in flag), `authHeaders` sending the session token in `multi` mode, and sign-out that revokes and clears local data; verify unit tests cover the token never entering the settings draft mirror
- [ ] 6.3 Add the sign-in screen and signed-in account display (email + sign-out) with the i18n strings in both `de` and `en` catalogs; verify `cd app && npm test` green and the i18n parity test passes

## 7. E2E and localization

- [ ] 7.1 Add the new auth error messages to `server/src/server/messages.py` (English only) and use them in the auth endpoints; verify the server-localization tests cover identical English text with and without `Accept-Language`
- [ ] 7.2 Add the Playwright spec `app/e2e/account.spec.js` (mode discovery, sign-in vs secret field, session-token sync header, sign-out clears data) using the shared helpers; verify `cd app && npm run test:e2e` green including the new spec
