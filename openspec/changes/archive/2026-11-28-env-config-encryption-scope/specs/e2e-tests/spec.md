## ADDED Requirements

### Requirement: CI smoke covers the encryption boundary

Since `env-config-encryption-scope` only changes spec/schema comments and the env module generated from them, the coverage SHALL happen as a CI/smoke step; no new browser-visible Playwright spec is needed and `app/e2e/env-config.spec.js` remains unchanged. Checked are: schema validation and regeneration of the generated module, the server test suite under `varlock run --`, the unchanged blocking of plaintext secrets by the pre-commit hook as well as the unchanged app suite. The existing Playwright helpers (`app/e2e/helpers/voiceMocks.js`) and all remaining specs remain untouched.

#### Scenario: All E2E tests run green
- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `env-config.spec.js`, without any spec having needed adjustment

#### Scenario: Schema and generated module are consistent
- **WHEN** `varlock load` is executed from the repo root after the comment adjustment
- **THEN** `.env.schema` validates without errors, and `server/src/server/env.py` is regenerated deterministically (only doc strings change)

#### Scenario: Server suite stays green
- **WHEN** `varlock run -- uv run --project server pytest -q` is executed
- **THEN** all tests run green, and the generated env module still loads without errors

#### Scenario: Hook blocks plaintext further on
- **WHEN** a value declared as sensitive in the schema is staged in plaintext in a file and is to be committed
- **THEN** the pre-commit hook blocks the commit with a reference to the finding (shell/CI step, not a Playwright spec)

#### Scenario: Container override stays without a repo secret
- **WHEN** `git check-ignore .env.local` and a commit attempt with a plaintext `.env.local` in the working directory are checked
- **THEN** the file is ignored, is not committed, and the container mode needs no code change
