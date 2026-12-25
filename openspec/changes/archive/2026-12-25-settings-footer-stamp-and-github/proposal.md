# Proposal

## Why

The settings footer currently prints the build time with milliseconds (`2026-12-25T12:34:56.789Z` from the local git fallback, or whole seconds `2026-12-25T12:34:56Z` from `scripts/docker-build.sh`). The footer is a one-glance stale-precache diagnostic; minute precision is enough to compare the running shell with the deployed commit and keeps the quiet footer line compact on narrow phone screens.

In addition, the footer only links to the privacy notice although the app is developed publicly on GitHub. A direct footer link to the source repository lets testers and self-hosters reach the project without digging through the docs.

## What Changes

- **Build stamp to minute precision:** the git fallback in `app/vite.config.js` and the stamp in `scripts/docker-build.sh` emit `YYYY-MM-DDTHH:MMZ` (e.g. `4f18784 2026-12-25T12:34Z`) instead of seconds/milliseconds. `WEDGE_BUILD_STAMP` remains taken over verbatim; CSV export and user-data timestamps stay untouched.
- **GitHub link in the settings footer:** next to the privacy link (`#open-privacy`), the footer gains a localized link (`#open-github`) to `https://github.com/tincher/wedge-game` that opens in a new tab (`target="_blank"`, `rel="noopener noreferrer"`). Visible label and aria-label come from both `de.json` and `en.json`; the link shares the privacy link's quiet styling and 44 px hit area and wraps cleanly with the footer on mobile and at 200 % text.
- **Tests and docs:** update `app/e2e/settings-build-stamp.spec.js` to the minute stamp pattern (footer and console line), add the new Playwright spec `app/e2e/settings-footer.spec.js` for the GitHub link, localization and responsive footer containment, extend `app/src/ui/configView.test.js`, and document the minute format and source link in `README.md`.
- **E2E requirement:** declare the `e2e-tests` capability with the concrete new spec file and the green full-suite scenario.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `settings-screen`: the build stamp format narrows to minute precision (`YYYY-MM-DDTHH:MMZ`) in the footer and console; the settings footer additionally contains a localized GitHub source link (`#open-github`) next to the privacy link, opening in a new tab without a reference to the opener.
- `e2e-tests`: `app/e2e/settings-build-stamp.spec.js` asserts the minute stamp format in the footer and console; new `app/e2e/settings-footer.spec.js` proves the GitHub link attributes, German/English labels and footer visibility at 320×568 and 390×844 with root font size 32 px; all E2E tests run green via `npm run test:e2e`.

## Impact

- **App code/styles:** `app/vite.config.js`, `scripts/docker-build.sh`, `app/src/buildInfo.js`, `app/src/ui/configIndexView.js`, `app/src/style.css`, `app/src/i18n/locales/{de,en}.json`.
- **Tests:** `app/src/ui/configView.test.js`, `app/e2e/settings-build-stamp.spec.js`, new `app/e2e/settings-footer.spec.js`.
- **Docs:** `README.md` (build stamp minute format and footer source link).
- **Unchanged:** `WEDGE_BUILD_STAMP` precedence and Docker guard logic, user-data/CSV timestamps, privacy notice content, settings navigation, i18n parity rules.
- **OpenSpec:** delta specs for `settings-screen` and `e2e-tests`; main specs under `openspec/specs/` are not edited directly.
