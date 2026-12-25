# Tasks: settings-footer-stamp-and-github

## 1. Build stamp minute precision

- [x] 1.1 Change the git fallback stamp in `app/vite.config.js` to minute precision (`YYYY-MM-DDTHH:MMZ`, e.g. `${readGitHead()} ${new Date().toISOString().slice(0, 16)}Z`); keep `WEDGE_BUILD_STAMP` verbatim precedence unchanged.
- [x] 1.2 Change `scripts/docker-build.sh` to `date -u +%Y-%m-%dT%H:%MZ` and update `app/src/buildInfo.js` comment to the minute format.
- [x] 1.3 Update `app/e2e/settings-build-stamp.spec.js`: `STAMP_PATTERN` matches `^Build: [0-9a-f]{7,40} \d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$`; console line matches the same minute format. Verify: build produces a stamp without seconds/milliseconds.

## 2. GitHub link in the settings footer

- [x] 2.1 Add localized footer strings to `app/src/i18n/locales/de.json` and `en.json` (`config.index.githubLink` = GitHub, `config.index.githubAriaLabel` = localized "opens in new tab" label); parity stays green.
- [x] 2.2 Render `<a class="github-link" id="open-github" href="https://github.com/tincher/wedge-game" target="_blank" rel="noopener noreferrer" aria-label="…">` in `#settings-footer` next to `#open-privacy` in `app/src/ui/configIndexView.js`.
- [x] 2.3 Style `.github-link` like `.privacy-link` (quiet, underlined, ≥44 px hit area, focus outline) and ensure the footer wraps cleanly without horizontal overflow on mobile/200 % text.
- [x] 2.4 Extend `app/src/ui/configView.test.js`: GitHub link exists next to privacy, anchor with exact href, `target="_blank"`, `rel="noopener noreferrer"`, localized text/aria-label and DOM order.

## 3. E2E specs, docs and OpenSpec

- [x] 3.1 Add `app/e2e/settings-footer.spec.js` using `app/e2e/helpers/lang.js` and `app/e2e/helpers/settings.js`: German and English GitHub link attributes/text/aria-label, DOM order next to `#open-privacy`, and footer links visible/inside viewport at 320×568 and 390×844 with root font size 32 px. `app/e2e/helpers/voiceMocks.js` stays untouched.
- [x] 3.2 Update `README.md` to state the minute stamp format (`YYYY-MM-DDTHH:MMZ`) and the GitHub footer source link.
- [x] 3.3 Create OpenSpec change artifacts (`proposal.md`, `tasks.md`, `.openspec.yaml`, delta specs `specs/settings-screen/spec.md` and `specs/e2e-tests/spec.md`); main specs remain untouched. Validate with `openspec validate settings-footer-stamp-and-github --strict`.
- [x] 3.4 Verify `cd app && npm test` green and `cd app && npm run test:e2e` green except the known environment-only `app/e2e/env-config.spec.js` failure (`varlock`/`uv` unavailable in the sandbox). Commit on `focal-koala` (no push).

## 4. User verification

- [x] 4.1 User tested the deployed-like stack end-to-end via the Cloudflare dev tunnel (`https://arlington-budget-violation-paso.trycloudflare.com`, build `1cff249`) and confirmed all changes work (2026-12-25).
- [x] 4.2 Record automated test results: unit `cd app && npm test` → 796 passed (49 files). E2E `cd app && npm run test:e2e` → 262 passed, 15 skipped, 2 did not run, 1 failed (`app/e2e/env-config.spec.js`, the known environment-only sandbox failure because `varlock`/`uv` are unavailable). All settings/build-stamp/GitHub specs pass.
