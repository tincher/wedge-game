# E2E Tests Specification

## ADDED Requirements

### Requirement: Build smoke checks the stamp in the built bundle

Since `docker-build-stamp` only changes build configuration (no new browser-visible behaviour), coverage happens as a CI/smoke step instead of a new Playwright spec. The documented smoke check SHALL prove that `WEDGE_BUILD_STAMP` arrives in the built bundle: build with a set stamp, then grep for the stamp in `app/dist/assets/*.js`; additionally a build without an env value whose stamp matches the short git HEAD. The existing Playwright spec `app/e2e/settings-build-stamp.spec.js` (uses `app/e2e/helpers/settings.js`, viewport 390×844) covers the display in the footer and the one-time console line unchanged; the voice mocks from `app/e2e/helpers/voiceMocks.js` remain untouched.

#### Scenario: Build stamp lands in the bundle

- **WHEN** `WEDGE_BUILD_STAMP="deadbeef 2026-11-28T00:00:00Z" npm run build` is executed and `app/dist/assets/*.js` is searched for `deadbeef`
- **THEN** the stamp is present in the bundle

#### Scenario: Build without env value stamps the checkout

- **WHEN** `npm run build` is executed without `WEDGE_BUILD_STAMP`
- **THEN** the bundle contains the short HEAD of the current checkout (`git rev-parse --short HEAD`)

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `settings-build-stamp.spec.js`, without any spec having needed adjustment
