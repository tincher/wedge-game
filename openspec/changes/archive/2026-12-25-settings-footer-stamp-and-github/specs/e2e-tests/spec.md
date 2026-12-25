# Delta: e2e-tests

## ADDED Requirements

### Requirement: E2E suite covers the settings footer build stamp minutes and GitHub link

The Playwright specs `app/e2e/settings-build-stamp.spec.js` and `app/e2e/settings-footer.spec.js` SHALL verify the footer on the built bundle: minute build stamp format in footer and console, and the localized GitHub link next to the privacy link with href, new-tab attributes and localized labels. Both use `app/e2e/helpers/settings.js` and the German fixture from `app/e2e/helpers/lang.js`; `app/e2e/helpers/voiceMocks.js` stays untouched.

#### Scenario: All E2E tests run green via `npm run test:e2e`

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/settings-build-stamp.spec.js` and `app/e2e/settings-footer.spec.js`

#### Scenario: Build stamp shows minutes in footer and console

- **WHEN** `app/e2e/settings-build-stamp.spec.js` opens the settings index and collects console output
- **THEN** `#build-stamp` matches `^Build: [0-9a-f]{7,40} \d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$`, stays at least 12 px, and the single `[wedge] build …` console line matches the same minute stamp format

#### Scenario: GitHub link sits next to the privacy notice

- **WHEN** `app/e2e/settings-footer.spec.js` opens the settings in German and in English
- **THEN** `#settings-footer #open-github` is visible with text „GitHub“, href `https://github.com/tincher/wedge-game`, `target="_blank"`, `rel="noopener noreferrer"`, localized German/English aria-label, follows `#open-privacy` in DOM order, and the privacy link keeps its localized label

#### Scenario: Footer links stay contained on mobile and at 200 % text

- **WHEN** `app/e2e/settings-footer.spec.js` opens the settings at 320×568 or at 390×844 with root font size 32 px
- **THEN** both `#open-privacy` and `#open-github` are visible, at least 44 px high, inside the viewport, and `document.documentElement.scrollWidth` equals `clientWidth`
