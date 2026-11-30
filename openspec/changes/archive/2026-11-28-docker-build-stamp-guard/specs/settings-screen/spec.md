# Delta: settings-screen

## MODIFIED Requirements

### Requirement: Build stamp follows the built commit also without git metadata

The build stamp (`__WEDGE_BUILD__`, shown as `#build-stamp`) SHALL arise from the following precedence: (1) `WEDGE_BUILD_STAMP` from the build environment, trimmed and taken over unchanged as the stamp; (2) otherwise `<short git HEAD> <UTC build time>` from the checkout; (3) otherwise `unknown`. An empty `WEDGE_BUILD_STAMP` or one consisting only of whitespace MUST be treated as „not set“. This way the footer names the commit the image was built from also in a container build whose context contains no `.git`.

A web image build without a stamp MUST abort before `npm run build` runs, unless `WEDGE_ALLOW_UNSTAMPED=1` expressly allows the unstamped build. The abort message MUST name `scripts/docker-build.sh`, `WEDGE_ALLOW_UNSTAMPED` and the consequence: the footer shows „Build: unknown“, the image cannot be assigned to any commit, and stale precaches can no longer be distinguished from the current build. `scripts/docker-build.sh` MUST explicitly export `WEDGE_ALLOW_UNSTAMPED=0`, warn without a git checkout and likewise abort, unless `WEDGE_ALLOW_UNSTAMPED=1` deliberately allows the build. The stamp format and the display in the footer („Build: <stamp>“, ≥12 px, muted, additionally once in the console) remain unchanged.

#### Scenario: Build env wins against the git fallback

- **WHEN** the build is executed with `WEDGE_BUILD_STAMP="deadbeef 2026-11-28T00:00:00Z"`
- **THEN** the built bundle contains exactly this stamp, and the footer shows „Build: deadbeef 2026-11-28T00:00:00Z“ – even if the build context has a different HEAD or no `.git` at all

#### Scenario: Without env value the local git fallback remains

- **WHEN** `npm run build` is executed without `WEDGE_BUILD_STAMP`
- **THEN** the stamp consists of the short HEAD of the checkout and the UTC build time

#### Scenario: Container build without a stamp is rejected

- **WHEN** a Docker build runs without `WEDGE_BUILD_STAMP` and without `WEDGE_ALLOW_UNSTAMPED=1` (context without `.git`)
- **THEN** the build aborts with exit 1 before `npm run build` produces the bundle, and the message names `sh scripts/docker-build.sh`, `WEDGE_ALLOW_UNSTAMPED=1` as well as „Build: unknown“ and the stale precaches that can no longer be distinguished

#### Scenario: Container without stamp and without git stays „unknown“

- **WHEN** a Docker build runs without `WEDGE_BUILD_STAMP` but with `WEDGE_ALLOW_UNSTAMPED=1` (context without `.git`)
- **THEN** the build does not abort, warns about the deliberately unstamped image, and the footer shows „Build: unknown <UTC build time>“

#### Scenario: Wrapper without git aborts without opt-in

- **WHEN** `sh scripts/docker-build.sh` runs in a checkout without git metadata and `WEDGE_ALLOW_UNSTAMPED` is not 1
- **THEN** the script warns that it cannot stamp and aborts without calling `docker compose build`
