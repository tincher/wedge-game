## MODIFIED Requirements

### Requirement: No plaintext secrets in the repo

Values of local overrides SHALL be stored encrypted in the gitignored `.env.local` in the host workflow (developer machine) (`varlock encrypt --file .env.local`). For container deployment a **plaintext** `.env.local` SHALL be expressly allowed, because containers have no varlock encryption backend; this file MUST remain gitignored and be mounted read-only into the container. In both workflows no plaintext secret file MUST exist in the repo, `.env.local` MUST never be committed, and a commit containing a resolved secret value MUST be blocked by the unchanged pre-commit scan (`varlock scan --staged`).

#### Scenario: Host override encrypted

- **WHEN** a developer stores a local secret in `.env.local` on their machine
- **THEN** the value is encrypted with `varlock encrypt --file .env.local`, the file remains gitignored, and an agent or reviewer finds only name, type and description in `.env.schema`

#### Scenario: Plaintext override in the container allowed

- **WHEN** the server container starts in the varlock override with a plaintext `.env.local` as a read-only mount
- **THEN** varlock validates the values against `.env.schema` and the start succeeds without an encryption backend; no decryption is expected and no plaintext secret is placed in the image or repo

#### Scenario: `.env.local` stays unversioned in both workflows

- **WHEN** `git check-ignore .env.local` or `git status --short` is executed after creating an encrypted (host) or plaintext (container) `.env.local`
- **THEN** git reports the file as ignored, and no commit contains it or a secret value resolved from it

#### Scenario: Block a secret value in the commit

- **WHEN** a commit contains a value declared as sensitive in the schema in plaintext
- **THEN** the pre-commit hook prevents the commit with a reference to the finding – regardless of whether the value comes from a host or container override
