# Tasks

## 1. Model storage & download

- [ ] 1.1 Add IndexedDB store `models` (`{ clubId, payload, fetchedAt }`) to the DB migration. Verify: vitest with fake-indexeddb – saving, replacing, reading per `clubId` green
- [ ] 1.2 Module `modelService.js`: download from `GET /api/model/{club_id}` (timeout, error distinction 404 vs. technical), minimal validation (`club_id`, non-empty `weights`), storage; on errors the inventory remains unchanged. Verify: vitest with mocked fetch – success, 404, network error, invalid JSON green

## 2. Sampling

- [ ] 2.1 Module `weightedSampler.js`: build the CDF from `weights`, draw via the inversion method (injectable random source for tests, default `crypto.getRandomValues`). Verify: vitest – deterministic draw with fixed random sequence; frequency test over ≥ 10,000 draws follows the weights within rough tolerance bands; result always within the model range
- [ ] 2.2 `TargetSelector`: model-guided draw (conversion m → display unit, rounding) or uniform random fallback from the configured range, depending on model presence. Verify: vitest – both paths, conversion 80 m → 87 yd, fallback exactly uniform in the range

## 3. UI integration

- [ ] 3.1 Session setup: button "Modell laden" for the selected club, status display (no model / model active with `generated_at` and `sample_count`), notices on 404, download error and range deviation. Verify: manual test against local server with trained model
- [ ] 3.2 State machine: target announcement uses the `TargetSelector`; badge "Modell aktiv" in the announcement view. Verify: manual test – announcements follow the model, badge visible; after deletion/without model again uniform

## 4. End-to-end verification

- [ ] 4.1 E2E: `app/e2e/model-inference.spec.js` (Playwright, `/api/model/*` via `page.route` mocks) according to the e2e-tests spec DELTA – load model + status display (incl. persistence across reload), 404/network error notices, model-guided announcements with badge, random fallback without model, recording continues. Verify: `npm run test:e2e` green, incl. new spec
- [ ] 4.2 Complete path on the iPhone: training on the server (`uv run train`) → load model in the app → play session with model-guided announcements in airplane mode → record shots → upload. Verify: announcements weighted (note sample), shots land in the server DB after upload, local deletion after ACK as before
