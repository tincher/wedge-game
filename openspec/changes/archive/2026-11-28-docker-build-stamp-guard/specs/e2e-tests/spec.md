# Delta: e2e-tests

## MODIFIED Requirements

### Requirement: Build smoke checks the stamp in the built bundle

Since `docker-build-stamp-guard` only changes build configuration (no new browser-visible behaviour), coverage happens as a CI/smoke step instead of a new Playwright spec.

The documented smoke check SHALL prove that `WEDGE_BUILD_STAMP` arrives in the built bundle: build with a set stamp, then grep for the stamp in `app/dist/assets/*.js`; additionally a build without an env value whose stamp matches the short git HEAD. In addition, the same smoke check SHALL check the build rejection without a stamp by running `scripts/check-build-stamp.sh` (the guard logic called by the Dockerfile, not a duplicate of the message) directly with POSIX `sh`: without a stamp exit 1 with the message, with a stamp exit 0, with an empty stamp and `WEDGE_ALLOW_UNSTAMPED=1` exit 0 with warning. Where Docker is available, a `docker compose build` without `WEDGE_BUILD_STAMP` MUST also fail; in environments without Docker the direct guard run replaces this proof.

The existing Playwright spec `app/e2e/settings-build-stamp.spec.js` (uses `app/e2e/helpers/settings.js`, viewport 390×844) covers the display in the footer and the one-time console line unchanged; the voice mocks from `app/e2e/helpers/voiceMocks.js` remain untouched. No new Playwright spec is needed, because no browser behaviour is added.

#### Scenario: Build stamp lands in the bundle

- **WHEN** `WEDGE_BUILD_STAMP="deadbeef 2026-11-28T00:00:00Z" npm run build` is executed and `app/dist/assets/*.js` is searched for `deadbeef`
- **THEN** the stamp is present in the bundle

#### Scenario: Build without env value stamps the checkout

- **WHEN** `npm run build` is executed without `WEDGE_BUILD_STAMP`
- **THEN** the bundle contains the short HEAD of the current checkout (`git rev-parse --short HEAD`)

#### Scenario: Guard rejects a build without a stamp

- **WHEN** `sh scripts/check-build-stamp.sh` is executed without `WEDGE_BUILD_STAMP` and without `WEDGE_ALLOW_UNSTAMPED=1`
- **THEN** the run ends with exit 1, and the message names `sh scripts/docker-build.sh`, `WEDGE_ALLOW_UNSTAMPED=1` as well as „Build: unknown“ and the stale precaches that can no longer be distinguished

#### Scenario: Guard accepts a stamped build

- **WHEN** `WEDGE_BUILD_STAMP="e1c4be2 2026-11-28T00:00:00Z" sh scripts/check-build-stamp.sh` is executed
- **THEN** the run ends with exit 0 without warning

#### Scenario: Guard allows the deliberately unstamped build

- **WHEN** `WEDGE_BUILD_STAMP="" WEDGE_ALLOW_UNSTAMPED=1 sh scripts/check-build-stamp.sh` is executed
- **THEN** the run ends with exit 0 and a warning that the footer shows „Build: unknown“

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures, 79 passed/3 skipped), including `settings-build-stamp.spec.js`, without any spec having needed adjustment
