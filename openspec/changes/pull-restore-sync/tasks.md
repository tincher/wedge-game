## 1. Server snapshot endpoint

- [x] 1.1 Add `GET /api/data` returning the authenticated user's clubs, sessions and shots in the shared batch shape, using the existing `require_user` scoping; verify `varlock run -- uv run --project server pytest` covers the snapshot shape, the 401 without a credential, and cross-user isolation

## 2. Client pull and merge

- [x] 2.1 Add a pull step to the sync path that fetches `/api/data`, upserts clubs/sessions/shots by UUID and marks pulled records `synced`; verify unit tests cover refresh-not-duplicate and that pending records survive a pull
- [x] 2.2 Trigger the pull on sign-in (and, in `single` mode, on a successful connection test) before the first push; verify the ordering pull-then-push is covered by a unit test

## 3. E2E

- [x] 3.1 Add the Playwright spec `app/e2e/restore.spec.js` (restore-on-sign-in, refresh-not-duplicate, pending-records-kept) using the shared helpers; verify `cd app && npm run test:e2e` green including the new spec
