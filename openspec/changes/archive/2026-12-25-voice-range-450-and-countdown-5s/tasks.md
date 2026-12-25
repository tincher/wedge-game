# Tasks: voice-range-450-and-countdown-5s

## 1. Voice range 450 implementation

- [x] 1.1 Raise the number grammar and parser bounds: `MAX_VALUE` in `app/src/voice/numberLexicon.js` and `MAX_NUMBER_WORD` in `app/src/voice/numberWords.js` from 250 to 450; update comments in `numberWords.js`, `numberParser.js` and `asr.js` to 1–450. Verify: German and English word generation works for hundreds up to 450 (`vierhundertfünfzig`, `four hundred fifty`, English short form `four fifty`) and the grammar contains 451 entries (450 numbers + `[unk]`).
- [x] 1.2 Raise the setup voice range limit: `VOICE_RANGE_MAX` in `app/src/ui/setupModel.js` from 250 to 450 (manual limit stays 999). Verify: `validateSetupValues` with `voiceEnabled: true` accepts max 450 and rejects 500 naming 450; the hint and error templates in `app/src/i18n/locales/{de,en}.json` and `errors.json` receive `{{max}}` = 450 in both languages.
- [x] 1.3 Remove remaining hard-coded 250/1–250 voice-limit comments and docs (`app/src`, `app/e2e`, `README.md`). Verify: `rg -n "1–250|1-250|MAX_VALUE = 250|MAX_NUMBER_WORD = 250|VOICE_RANGE_MAX = 250" app/src app/e2e` returns no hits.

## 2. Voice range unit tests

- [x] 2.1 Update `app/src/voice/numberWords.test.js` and `numberParser.test.js`: boundary 450 accepted, 451 and out-of-range rejected, German and English round forms (300, 350, 400, 450), English short form (`four fifty`), grammar length exactly 451 with `[unk]` last, and `asr.test.js` grammar length/450 phrase. Verify: `cd app && npm test` green.
- [x] 2.2 Update fixtures in `voiceInput.test.js`/`voiceRuntime.test.js` from `rangeMax: 250` to 450 and add a voiceInput boundary case (450 accepted, 500/451 rejected). Verify: `cd app && npm test` green.
- [x] 2.3 Update `app/src/ui/setupView.test.js`: max-range validation test rejects 500 with 450 and accepts exactly 450; rendered hint/error mention 450 for voice-enabled setup. Verify: `cd app && npm test` green.

## 3. Countdown 5 s implementation and unit tests

- [x] 3.1 Change `CONFIRM_DELAY_MS` in `app/src/ui/appCountdown.js` from 3000 to 5000 and update its doc comment; keep the undo window at 5 s and the 250 ms render tick unchanged. Verify: `rg -n "CONFIRM_DELAY_MS" app/src/ui/appCountdown.js` shows 5000.
- [x] 3.2 Adapt `app/src/ui/app.test.js` fake-timer advances and comments from a 3 s to a 5 s countdown (full countdown waits 3100 → 5100, watchdog+countdown 6600 → 8600, split manual-override timing 3000+2500+2600, test title "auto-confirms after 5 seconds", plus explicit assertion that nothing is saved after 3 s). Update `sessionView.test.js` countdown fixture/format check for 5 s. Verify: `cd app && npm test` green (794 passed).

## 4. E2E specs and full verification

- [x] 4.1 Update `app/e2e/setup-card.spec.js`: test accepts a max range of 450 and starts a session storing `rangeMax: 450`; second test rejects 500 with an error containing 450 and keeps the start blocked. Uses `installVoiceMocks`/`enableVoice` from `app/e2e/helpers/voiceMocks.js`.
- [x] 4.2 Update `app/e2e/voice-input.spec.js`: countdown test checks `Wird in 5 Sekunden gespeichert …`, still 0 shots after 3.5 s, then auto-saves to 1 shot within a generous timeout; adjust comments/timeouts for the 5 s phase.
- [x] 4.3 Stabilize `app/e2e/security.spec.js` for the boot-time `GET /api/legal-config` request (fulfill in `beforeEach`); keep all escaping and empty-console-error assertions intact.
- [x] 4.4 Run `cd app && npm run build && npm run test:e2e`. Result in this sandbox: 258 passed, 15 skipped, 2 did not run; only `app/e2e/env-config.spec.js` fails for environment reasons (`varlock`/`uv` not on the sandbox PATH and uv cannot create `~/.local/share/uv/python`: Permission denied). All voice/setup/security specs pass. Documented in the handover summary.

## 5. OpenSpec artifacts

- [x] 5.1 Create `proposal.md`, `tasks.md`, `.openspec.yaml` and delta specs under `openspec/changes/voice-range-450-and-countdown-5s/specs/{voice-shot-entry,practice-session,e2e-tests}/spec.md`. Main specs under `openspec/specs/` are untouched; sync happens on archive.
- [x] 5.2 Validate the change with `openspec validate voice-range-450-and-countdown-5s --strict` (green) and commit the changes on the session branch (no push).

## 6. User verification

- [x] 6.1 User tested the deployed-like stack end-to-end via the Cloudflare dev tunnel (`https://arlington-budget-violation-paso.trycloudflare.com`, build `1cff249`) and confirmed all changes work (2026-12-25).
- [x] 6.2 Record automated test results: unit `cd app && npm test` → 796 passed (49 files). E2E `cd app && npm run test:e2e` → 258 passed, 15 skipped, 2 did not run; only the known environment-only `app/e2e/env-config.spec.js` fails (`varlock`/`uv` unavailable in the sandbox). All voice/setup/security specs pass.
