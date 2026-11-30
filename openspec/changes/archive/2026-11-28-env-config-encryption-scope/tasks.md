# Tasks

## 1. Schema comments and generated module

- [x] 1.1 Make `.env.schema` precise: separate header rules for host workflow (encrypted via `varlock encrypt`) and container deployment (plaintext, gitignored, read-only); phrase the `WEDGE_SYNC_SECRET` comment accordingly. Verify: `grep -n "plaintext\|verschlüssel" .env.schema` shows both workflows, and `varlock load` still validates the schema without errors
- [x] 1.2 Regenerate `server/src/server/env.py` with `varlock load` from the repo root and commit it. Verify: `git diff` shows exclusively changed doc strings (no logic change), and `varlock run -- uv run --project server pytest -q` stays green

## 2. Verification

- [x] 2.1 Validate the change strictly. Verify: `openspec validate env-config-encryption-scope --strict` reports 0 errors
- [x] 2.2 Check the server suite under the resolved configuration. Verify: `varlock run -- uv run --project server pytest -q` green; the generated env module loads without errors
- [x] 2.3 Check the app suite unchanged. Verify: `cd app && npm test` green (tail shows 0 failures)
- [x] 2.4 E2E/CI smoke according to the e2e-tests delta: no new Playwright spec needed, `app/e2e/env-config.spec.js` and the helpers `app/e2e/helpers/voiceMocks.js` remain unchanged. Verify: `cd app && npm run test:e2e` green; `git diff --exit-code scripts/git-hooks/pre-commit` confirms the unchanged pre-commit scan, and the final commit passes through the hook

## 3. Archiving

- [x] 3.1 Archive the change (`openspec archive env-config-encryption-scope`) and check the overall state. Verify: `openspec validate --all --strict` reports 0 failed, the change lies under `openspec/changes/archive/2026-11-28-env-config-encryption-scope`, and `git status --short` is clean
