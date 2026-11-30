## Context

See proposal.md – Why. The `.env.schema` comments (lines ~10–11 and the `WEDGE_SYNC_SECRET` block) phrase encryption in blanket terms; `server/src/server/env.py` takes them over as doc strings, because it is generated from the schema via `@generatePythonEnv`. `docker-compose.varlock.yml` already mounts `.env.local` read-only, `.gitignore` ignores it, and the pre-commit hook scans unchanged.

## Goals / Non-Goals

**Goals:**

- Spec and documentation describe the same rule: host = encrypted, container = plaintext allowed, repo = never plaintext.
- The generated env module remains derivable exactly from the schema (only comments change).
- Security intent unchanged: gitignored, read-only mount, pre-commit scan, no secrets in the repo.

**Non-Goals:**

- No change to hook logic, `.gitignore`, compose files, README/AGENTS.md.
- No new Playwright spec and no app/server logic change.

## Decisions

1. **MODIFIED instead of ADDED for "No plaintext secrets in the repo".** The existing requirement is replaced in full, so that no second, contradictory rule arises. *Alternative:* an additional exception requirement – rejected, because two requirements with opposing wording would survive the archiving.

2. **Host/container as two named workflows in the same requirement.** The encryption obligation remains for the developer machine; the container case is formulated as a permitted exception with the same protective conditions (gitignored, read-only, never committed). *Alternative:* drop encryption entirely – rejected, because host protection and agent safety must be preserved.

3. **Schema comments as the only source of the generated documentation.** The comments are phrased separately for host and container workflow; `env.py` is regenerated via `varlock load` and committed along, so that code comments and schema never diverge. *Alternative:* adjust `env.py` manually – rejected, the file header forbids it and regeneration would overwrite the change.

4. **E2E as CI/smoke steps.** Because no browser-visible behaviour is affected, the e2e-tests delta spec covers schema validation, pytest, hook blocking and the unchanged app suite instead of demanding a new spec file.

## Risks / Trade-offs

- [Misunderstanding "plaintext is now fine everywhere"] → The spec names the container case expressly as an exception and repeats gitignored/read-only/never committed; the host paragraph remains normative.
- [Drift between schema comment and generated module] → `env.py` is regenerated in the same commit; `varlock load` is the verification step.
- [Hook does not cover the container case] → Deliberate: the hook protects the repo, not the host filesystem; the container mount is read-only and outside git.

## Migration Plan

1. Write delta specs and tasks, `openspec validate --strict` green.
2. Adjust `.env.schema` comments, regenerate `env.py`, run pytest.
3. Run `openspec archive`; rollback is a revert of the two files plus the spec change – no data involvement.
