# Proposal

## Why

Once accounts exist (`multi-user-identity`), a user who signs in on a fresh device — or whose local data was cleared by signing out — has no way to get their history back: sync today is push-only. Restore-on-new-device needs a read path that returns the authenticated user's data and a client that merges it locally, without weakening the push-only offline-first model.

## What Changes

- **Full-snapshot pull endpoint**: `GET /api/data` returns the authenticated user's complete data set (clubs, sessions, shots) as one snapshot, scoped to their account; in `single` mode the same endpoint returns the one implicit user's data.
- **Merge by ID on the client**: the app pulls the snapshot on sign-in (and via a manual refresh), upserts each record by its client-generated UUID and marks pulled records as `synced`, so push and pull compose without duplicates or data loss.
- **Restore across modes**: a fresh device restores its data both in `multi` mode (after sign-in) and in `single` mode (after entering the server URL + shared secret).
- **Push stays push-only**: the existing upload path is unchanged; pull is a separate read that only ever merges the server's snapshot into local storage.

## Capabilities

### New Capabilities

- `data-restore`: A user-scoped full-snapshot read (`GET /api/data`) plus client-side merge by ID, so a signed-in user can restore their history on a new or cleared device.

### Modified Capabilities

- `e2e-tests`: Playwright coverage of the app-side restore flow (pull + merge on sign-in, against a mocked server).

## Impact

- **`server/`**: new `GET /api/data` endpoint in the FastAPI app, reusing the existing `require_user` scoping from `multi-user-identity` and the `Storage` queries; pytest covers scoping and snapshot shape.
- **`app/`**: `syncService.js` (or a sibling) gains a pull step that fetches `/api/data`, merges clubs/sessions/shots by UUID and marks them synced; the sign-in flow triggers a pull before the first push.
- **Builds on** `multi-user-identity` (accounts, session token, user scoping) and `shot-sync` (push, idempotent UUID writes). No `.env.schema` change.
