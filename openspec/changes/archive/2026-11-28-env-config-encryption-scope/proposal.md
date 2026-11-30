## Why

Under "No plaintext secrets in the repo" the env-config spec blanket-demands encrypted values in `.env.local` and that plaintext secret files do not exist. But the varlock Docker override needs exactly one plaintext, gitignored, read-only mounted `.env.local`, because containers have no encryption backend (host-encrypted values crash with „Decryption failed“). The most recently corrected deployment documentation (bdbb670) and the spec thus formally contradict each other – the same imprecision is mirrored in the `.env.schema` comments and in the env module generated from them.

## What Changes

- **env-config spec made precise:** the encryption obligation applies to the host workflow (developer machine, `varlock encrypt`). For container deployment a **plaintext** `.env.local` is expressly allowed, provided it stays gitignored, is mounted read-only and is never committed. The pre-commit scan and the prohibition of plaintext secrets **in the repo** remain unchanged.
- **`.env.schema` comments:** host encryption and container plaintext clearly separated (header rules and the `WEDGE_SYNC_SECRET` comment).
- **`server/src/server/env.py`:** regenerated from the schema (only doc strings change, code identical).
- **e2e-tests delta:** CI/smoke steps (schema validation, pytest, existing hook behaviour) – no browser-visible behaviour changes.

Not in scope: other specs, README/AGENTS.md (already correct), runtime code, hook logic.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `env-config`: the requirement "No plaintext secrets in the repo" is narrowed to the host workflow and explicitly allows a plaintext, gitignored, read-only mounted `.env.local` for container deployment.
- `e2e-tests`: delta spec with CI/smoke coverage for the changed configuration documentation and the unchanged hook/scan effect.

## Impact

- `openspec/specs/env-config/spec.md` (after archiving)
- `.env.schema` (comments), `server/src/server/env.py` (regenerated)
- No app, server logic or deployment change; `.gitignore` and pre-commit hook remain unchanged
