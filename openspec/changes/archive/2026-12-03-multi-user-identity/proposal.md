# Proposal

## Why

The server today has no concept of a user: a single shared bearer secret (`WEDGE_SYNC_SECRET`) authorizes every sync and export, and all data lands in one undifferentiated pool. Anyone who knows the secret can read or write everyone's data. To run a shared instance (a family or club on one server) the app needs real per-user accounts whose data is strictly isolated, while private self-hosters must be able to keep the current simple single-user behaviour unchanged.

## What Changes

- **Pluggable authentication providers**: passkeys (WebAuthn) as the primary method and email magic links as the second method and recovery path. No OAuth, no passwords (out of scope).
- **User accounts**: open self-registration with a required email address, no admin role or invite flow. A `users` table plus an `auth_sessions` table (opaque bearer tokens, stored hashed, with TTL) replace the shared secret in multi-user mode. An implicit user row is created at startup in both modes and owns all pre-existing data.
- **User-scoped data**: `clubs`, `sessions` and `shots` gain a `user_id`; `/api/sync` and `/api/export` are attributed and filtered to the authenticated user, so one account can never see or overwrite another's data — including by resubmitting a foreign record ID (the session/club upserts are guarded by `user_id`).
- **Configurable auth mode**: a new `WEDGE_AUTH_MODE` (`single` | `multi`). `single` (the default) keeps the existing `WEDGE_SYNC_SECRET` bearer and one implicit user; `multi` enables the account system. The API is always user-scoped internally — `single` is just "exactly one implicit user".
- **App sign-in**: the app discovers the server's auth mode and renders either the shared-secret field (single) or an email + passkey sign-in flow with a signed-in account state and sign-out (multi). A magic-link `#verify=<code>` fragment is intercepted at boot, before the hash router runs. Sign-out warns when unsynced pending records would be lost, then clears local data.
- **Migration**: on a `single → multi` switch, the pre-existing rows (owned by the implicit user) are claimed exactly once by the account configured via `WEDGE_AUTH_LEGACY_USER_EMAIL`, so no data is lost. If it is unset, the rows stay with the implicit user, who cannot sign in under `multi`, and are never visible to any account.

## Capabilities

### New Capabilities

- `user-auth`: User identity, account registration (email + magic link), passkey registration/sign-in, session tokens and user-scoped authorization for the data endpoints, plus the `single | multi` mode switch and the legacy-data claim.

### Modified Capabilities

- `shot-sync`: The sync configuration and upload are attributed to the signed-in user in `multi` mode (the shared secret is replaced by the account session token); behaviour in `single` mode is unchanged.
- `server-export`: The server export becomes user-scoped — it returns only the authenticated user's data in `multi` mode instead of the whole pool.
- `env-config`: New configuration surface (auth mode, passkey relying-party id/origin, magic-link URL and verify rate limit, SMTP for magic links, token TTL, registration toggle, legacy user email).
- `settings-screen`: New sign-in / account UI, the `#verify=` deep-link handling and sign-out (with pending-data warning) in the sync area, shown only when the server runs in `multi` mode.
- `server-localization`: New English-only error messages for the auth endpoints (fail closed, identical for every request, no account enumeration).
- `e2e-tests`: Playwright coverage of the app-side sign-in / account flow and the mode-adaptive sync configuration.

## Impact

- **`server/`**: new `users`, `auth_sessions` and `credentials` tables plus a `user_id` column on `clubs`/`sessions`/`shots` defaulting to the implicit user's id (`db.py`); a `require_user` dependency replacing `require_sync_secret` for `/api/sync` and `/api/export`; new auth endpoints (mode, magic-link request/verify, WebAuthn register/assert, logout); SMTP delivery via stdlib `smtplib`; new `webauthn` dependency (`uv add --project server webauthn`).
- **`app/`**: sign-in screen and account state (session token in IndexedDB, never in the settings draft mirror), mode discovery, `#verify=<code>` boot handling, `authHeaders` sending the session token in `multi` mode, sign-out that warns about unsynced pending data, revokes and clears local data.
- **`.env.schema`**: new `WEDGE_AUTH_MODE`, `WEDGE_AUTH_RP_ID`, `WEDGE_AUTH_ORIGIN`, `WEDGE_AUTH_MAGIC_LINK_URL`, `WEDGE_AUTH_VERIFY_RATE_LIMIT`, `WEDGE_SMTP_*`, `WEDGE_AUTH_TOKEN_TTL`, `WEDGE_AUTH_ALLOW_REGISTRATION`, `WEDGE_AUTH_LEGACY_USER_EMAIL` (all documented; secrets marked `@sensitive`; multi-only values have empty defaults and are validated at startup in `multi` mode).
- **Builds on** `server-sync`/`server-export` (endpoints), `env-config` (schema), `settings-screen` (sync UI). `pull-restore-sync` builds on this change for restore-on-new-device. Cross-origin (CORS) deployments are out of scope: the app and API are same-origin via the Caddy `/api/*` proxy.
