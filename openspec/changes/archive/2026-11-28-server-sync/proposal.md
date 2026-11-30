# Proposal

## Why

The recorded shots should be stored permanently on a server – in future publicly reachable via Cloudflare, no longer only in the home network. The sync should run automatically (app open, session end), be off by default and be usable by every self-hoster with their own server URL. Data loss is excluded in every path; the local history remains offline-first.

**Revision of the original proposal:** the home-network assumption ("no auth", `wedge.internal`) and the manual upload with delete-after-ACK are outdated. Decisions: public operation with shared secret (user management comes later), auto-sync, keep-and-mark instead of deletion, configurable retention, server URL always explicit (default prefilled with the Cloudflare production URL, no empty/empty default, no same-origin fallback).

## What Changes

- **Server: sync endpoint** `POST /api/sync` – batch of clubs, sessions (incl. tolerance fields from `session-tolerance`) and shots; transactional, idempotent via client-generated IDs, ACK lists
- **Server: shared secret auth** – `Authorization: Bearer <secret>` against `WEDGE_SYNC_SECRET` (environment variable, `@sensitive` in `.env.schema`); fail closed: without a configured secret every sync is rejected; `GET /api/health` remains open. Dev and prod use different secrets
- **Server: SQLite schema** – `clubs`, `sessions` (incl. `tolerance_mode`, `tolerance`, `tolerance_unit`), `shots`; access via a thin storage layer (replaceable, e.g. Postgres later)
- **App: sync configuration** – sync **off** by default; enable with server URL (default: prefilled with the public Cloudflare URL; development: `tincher.de`; always explicit, never empty) + secret; connection test; storage mode and retention period configurable
- **App: auto-sync** – on app open (online + configured) and at session end (online + configured); manual button remains as an alternative
- **App: keep-and-mark instead of delete** – after ACK, records are marked locally as `synced`, never deleted by the sync
- **App: retention** – storage mode "local first" (default: everything stays local) or "minimal local" (synced sessions older than the period are removed locally); period default 30 days, configurable; removal only after successful server contact and only for synced sessions; with sync off nothing is removed
- **App: safe error paths** – on every error (network, 401, server error, incomplete response) everything stays locally unchanged

## Capabilities

### New Capabilities

- `e2e-tests`: Playwright E2E coverage of the change (see `specs/e2e-tests/spec.md`)

- `shot-store`: server-side acceptance, validation and permanent storage of the practice data in SQLite, secret-protected and publicly operable
- `shot-sync`: app-side, lossless sync (auto + manual) with keep-and-mark, configurable storage mode/retention and shared secret configuration

### Modified Capabilities

- `session-history`: the sessions overview shows all **locally stored** sessions; with "minimal local", synced sessions beyond the retention period can drop out locally after successful server contact (with sync off / "local first" unchanged and complete)
- `local-shot-log`: the sync status lifecycle is changed from "delete after ACK" to "mark after ACK + optional retention removal"; `local-shot-log` still never deletes data on its own

## Impact

- **`server/`:** endpoints, DB schema/storage layer, secret check, tests (FastAPI TestClient)
- **`app/`:** sync service (snapshot, upload, ACK marking, cleanup), sync settings (toggle, URL, secret, storage mode, period, connection test), auto triggers in `app.js`/`sessionMachine`, status display
- **Dependencies:** `session-tolerance` (tolerance fields in the session payload); coordination with `docker-deployment` (public stack, same-origin `/api`) and `varlock-env-config` (`WEDGE_SYNC_SECRET` `@sensitive`); `server-csv-export` builds on this change
- **Later:** user management replaces the shared secret with real per-user auth; multi-user/download sync are non-goals of this revision
