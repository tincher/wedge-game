# Settings Screen Specification

## ADDED Requirements

### Requirement: Build stamp follows the built commit also without git metadata

The build stamp (`__WEDGE_BUILD__`, shown as `#build-stamp`) SHALL arise from the following precedence: (1) `WEDGE_BUILD_STAMP` from the build environment, trimmed and taken over unchanged as the stamp; (2) otherwise `<short git HEAD> <UTC build time>` from the checkout; (3) otherwise `unknown`. An empty `WEDGE_BUILD_STAMP` or one consisting only of whitespace MUST be treated as „not set“. This way the footer names the commit the image was built from also in a container build whose context contains no `.git`. The stamp format and the display in the footer („Build: <stamp>“, ≥12 px, muted, additionally once in the console) remain unchanged.

#### Scenario: Build env wins against the git fallback

- **WHEN** the build is executed with `WEDGE_BUILD_STAMP="deadbeef 2026-11-28T00:00:00Z"`
- **THEN** the built bundle contains exactly this stamp, and the footer shows „Build: deadbeef 2026-11-28T00:00:00Z“ – even if the build context has a different HEAD or no `.git` at all

#### Scenario: Without env value the local git fallback remains

- **WHEN** `npm run build` is executed without `WEDGE_BUILD_STAMP`
- **THEN** the stamp consists of the short HEAD of the checkout and the UTC build time

#### Scenario: Container without stamp and without git stays „unknown“

- **WHEN** a Docker build runs without `WEDGE_BUILD_STAMP` (context without `.git`)
- **THEN** the build does not abort, and the footer shows „Build: unknown <UTC build time>“
