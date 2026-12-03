# Design

## Context

The server is FastAPI + SQLite (stdlib `sqlite3`, no ORM, schema created with `CREATE TABLE IF NOT EXISTS` in `server/src/server/db.py`). Auth today is `require_sync_secret` (`server/src/server/api/auth.py`): a constant-time compare of `Authorization: Bearer <token>` against `WEDGE_SYNC_SECRET`, fail closed, shared by `/api/sync` and `/api/export`. Client-generated UUIDs are the primary keys, so writes are idempotent. The app is a vanilla-JS offline-first PWA; its single global settings record (IndexedDB) holds `serverUrl`, `syncEnabled` and `syncSecret`. Configuration flows through `.env.schema` (varlock), which also generates `server/src/server/env.py`. Error and diagnostic messages are English-only (`server/src/server/messages.py`). See `proposal.md` — Why for motivation.

## Goals / Non-Goals

**Goals:**

- One server binary serves both `single` and `multi` via configuration, with a single authorization code path (data is always user-scoped internally).
- `single` mode is byte-for-byte the current behaviour for existing private self-hosters.
- In `multi` mode, users can register (email + magic link), sign in with passkeys, and every data read/write is scoped to their account.
- No data loss when an existing `single` instance switches to `multi`.

**Non-Goals:**

- OAuth, passwords, or a self-hosted IdP — deliberately out of scope.
- An admin role, invite flow, or user-management UI — open self-registration only.
- Multiple accounts/profiles per device — one account at a time; signing out clears local data (re-pullable once `pull-restore-sync` lands).
- Pull/restore (download to a second device) — that is the separate `pull-restore-sync` change. This change only makes the existing push + export scoped.

## Decisions

### 1. Auth mode is a config switch, not a second code path

`WEDGE_AUTH_MODE` (`single` default, `multi`). A single dependency `require_user` resolves the current user for every data endpoint:

- `single`: the bearer token must match `WEDGE_SYNC_SECRET` (constant-time, as today); it resolves to the one implicit user. No `users`/`sessions` tables are exercised beyond the legacy row.
- `multi`: the bearer token is an opaque session token; its SHA-256 hash is looked up in `sessions` (unexpired, not revoked) to resolve the user.

This keeps the authorization check in exactly one place, so the user-scoping guarantee holds in both modes. *Alternative considered*: keep `require_sync_secret` and bolt a separate token path on top — rejected because it leaves two auth paths that can drift and makes "single" data leak into "multi" harder to prevent.

### 2. Opaque session tokens, not JWT

A 256-bit random token is returned at sign-in and sent as `Authorization: Bearer <token>`. The server stores only `SHA-256(token)` plus `user_id`, `created_at`, `expires_at`. Revocation is a row delete (sign-out or account disable); no refresh tokens. *Alternative*: JWT — rejected because revocation requires a denylist and the app has no need for stateless claims; the existing bearer pattern is reused unchanged.

### 3. Email magic link as the single recovery path

Registration captures the email first (required). The server generates a single-use random code, emails a link (`<WEDGE_AUTH_MAGIC_LINK_URL>#verify=<code>`), and on verification creates the account (if new) and a session. Because email is required, magic link doubles as recovery for a lost passkey device, so no separate recovery codes are needed. SMTP is a **requirement** of `multi` mode, not an optional extra: without a working SMTP configuration there is no magic-link delivery and therefore no recovery, so a `multi` instance refuses to issue links.

### 4. Passkeys via WebAuthn (server-side `webauthn` library)

Registration and sign-in use the standard `navigator.credentials.create` / `.get` flows against `register`/`assert` endpoints; public keys and credential IDs live in a `credentials` table keyed to `user_id`. `WEDGE_AUTH_RP_ID` (domain) and `WEDGE_AUTH_ORIGIN` (scheme+host) configure the relying party so a self-hoster just sets their domain. Registration is optional at first sign-in (magic link alone also signs in), and can be (re-)registered later.

### 5. Scoping by `user_id` with a default value for existing rows

`clubs`, `sessions`, `shots` get a `user_id` column. Existing databases are migrated by adding the column with a sentinel `legacy` value; the operator names the account that inherits this data via `WEDGE_AUTH_LEGACY_USER_EMAIL`, and the assignment happens idempotently (once) when that account is created or signs in. All queries (`store_batch`, `export_shots`, `get_session`) filter by the resolved user. `INSERT OR IGNORE` idempotency now keys on the existing client UUID — UUIDs remain globally unique, so a user cannot collide with another's row even before the `WHERE user_id` filter.

### 6. App discovers the mode from the server

A public endpoint (`GET /api/auth/mode`) returns `{ "authMode": "single" | "multi" }`. After the user enters a server URL (connection test), the app reads this and renders either the shared-secret field (single, unchanged) or the sign-in flow (multi, no secret field). This avoids a separate "choose mode" control in the app and keeps the server as the single source of truth.

## Risks / Trade-offs

- **[Open registration on a public instance can be abused]** → `WEDGE_AUTH_ALLOW_REGISTRATION` (default true) lets an operator close sign-up once their users exist; each account only ever sees its own empty data, so exposure is bounded.
- **[SMTP is a required self-host dependency for `multi` mode]** → a `multi` instance cannot deliver magic links (and therefore cannot recover a lost passkey device) without SMTP; this is accepted as a hard requirement. SMTP credentials are `@sensitive` and redacted. `single` mode is unaffected.
- **[Legacy data assignment depends on a correctly-set email]** → if `WEDGE_AUTH_LEGACY_USER_EMAIL` is unset, the pre-existing rows stay unclaimed (never exposed to anyone); if it is mis-typed, the legacy data attaches to the wrong account on sign-in. Mitigated by making the assignment one-time and idempotent and by keeping the rows inert until the designated account appears.
- **[WebAuthn requires a secure context]** → passkeys need HTTPS and a domain (`RP_ID`/`ORIGIN`); the existing HTTPS preview and Cloudflare tunnel already provide this. Single-user self-hosts behind plain HTTP are unaffected because they stay in `single` mode.
- **[Lost device without passkey still needs email]** → email is required, so magic link always recovers the account; no other fallback exists.

## Migration Plan

1. Deploy with `WEDGE_AUTH_MODE=single` (default): behaviour unchanged; the schema gains the `user_id` column populated with `legacy`.
2. To go multi, set `WEDGE_AUTH_MODE=multi`, `WEDGE_AUTH_RP_ID`/`ORIGIN`, SMTP, registration toggle and `WEDGE_AUTH_LEGACY_USER_EMAIL` (the operator's email).
3. The one-time migration attaches the `legacy` rows to the account with that email when it is created or signs in.
4. Rollback is `WEDGE_AUTH_MODE=single` (the legacy rows remain intact); new multi-created accounts' data stays isolated and untouched.

## Open Questions

None — the scope boundaries (no OAuth/passwords, no admin/invite, one account per device, no pull here) are resolved in the proposal and this design.
