# Tasks

## 1. i18n foundation

- [x] 1.1 Add `i18next` as a dependency in `app/package.json`; initialization in `app/src/i18n/index.js` with inline registered resources `{ de, en }`, `fallbackLng: 'en'`, without plugins. Verify: `cd app && npm run build` produces the bundle without new warnings; a unit test checks `t()` for both languages
- [x] 1.2 Implement language resolution: `settings.language` wins over browser detection (`de* → de`, otherwise `en`), which wins over the default `en`; the detected language is persisted. Verify: unit tests for all four cases (set de, set en, never set + browser de, never set + browser fr)
- [x] 1.3 Create the catalog skeleton `app/src/i18n/locales/de.json` and `en.json` with hierarchical screen keys; parity test (recursive key diff of both catalogs, failure on a gap). Verify: `cd app && npm test` turns red with a deliberately removed key, green normally

## 2. Settings field and sync

- [x] 2.1 `settingsRepo.js`: add the field `language` (`'de' | 'en' | undefined`) to DefaultSettings and to the comment of the DB store structure (no schema migration needed – IndexedDB value objects are schema-free). Verify: a unit test saves/loads the language; existing settings without the field stay unchanged
- [x] 2.2 Ensure that `language` is sent in the settings payload of the sync and that incoming server data does not override the device choice (settings sync stays push-only). Verify: a test in `syncService.test.js` shows the field in the outgoing payload and ignores a hypothetical incoming field

## 3. String extraction

- [x] 3.1 Move all German literals from `app/src/ui/*.js` (views, `app.js`, `viewHeader.js`, `firstRunHints.js`, dialogs, aria labels) into the catalogs and replace them with `t()` calls. Verify: `grep -rn "[A-ZÄÖÜ][a-zä-öü]+ [a-zä-öü]+" app/src/ui --include=*.js | grep -v test` finds no German sentence literals outside comments any more; all view tests green
- [x] 3.2 Catalog the boot/startup error strings in `main.js`; implement the watchdog strings in `public/boot.js` as an embedded de/en dictionary and set `document.documentElement.lang` according to the browser language; make the `noscript` block bilingual; the `lang` default in `index.html` stays `de`. Verify: drift test compares the watchdog strings against the catalog keys; unit test for the `main.js` error strings in both languages
- [x] 3.3 Write the English catalog texts out in full (including terminology: yards/meters, threshold, session). Verify: parity test from 1.3 green; English texts read through and recorded in a review note in this task
  - Review note: Consistent terms are "yards"/"meters" (unit abbreviations `yd`/`m` stay), "threshold" (not "tolerance limit"), "session", "tolerance" for the failure threshold, "club" for the club, "carry"/"total" unchanged, "hit rate"/"Ø deviation", "voice input". The language options stay endonyms ("Deutsch"/"English").

## 4. Formats

- [x] 4.1 Helpers `formatDate`/`formatNumber` in `app/src/i18n/format.js` (Intl with the active language; date `medium`/`short`, number `maximumFractionDigits: 1`). Verify: unit tests pin de/en and check „30.11.2026" vs. the English format, „1,5" vs. "1.5"
- [x] 4.2 Replace all fixed `de-DE`/`de` literals in `logic/units.js`, `ui/setupView.js`, `ui/sessionsView.js`, `ui/configView.js` with the helpers or `localeCompare(…, i18n.language)`; leave ISO timestamp sorts unchanged. Verify: `grep -rn "'de-DE'\|, 'de'" app/src --include=*.js` returns hits only in catalog/test files

## 5. Language switching and settings UI

- [x] 5.1 Couple the `languageChanged` listener to the router render and update `document.documentElement.lang`. Verify: a unit test switches the language and expects exactly one re-render of the current screen
- [x] 5.2 Settings page: add the row „Anzeigesprache" (or "Interface language") with the endonym options "Deutsch"/"English" to the display group, autosave debounce as for unit/threshold, the index summary names the active language. Verify: a `configView.test.js` addition checks selection, stored value and summary

## 6. Tests

- [x] 6.1 Parameterize existing Vitest tests that assert German literal strings over both languages (at least: one representative screen test per view in `en`). Verify: `cd app && npm test` green
- [x] 6.2 Playwright helper `app/e2e/helpers/lang.js` (sets the language deterministically to German, structured like `helpers/voiceMocks.js`) and include it as setup in all existing specs. Verify: existing specs green without changing their German assertions
- [x] 6.3 Write the spec `app/e2e/i18n.spec.js`: switching to English without a reload, `lang` attribute, native option names, English date/number format in the history. Verify: `cd app && npm run test:e2e` green (0 failures), including the new spec

## 7. Documentation

- [x] 7.1 Extend README (app section) and `AGENTS.md` (conventions) with i18n: catalog files, parity test, how to add a new string/language, a note that CSV export and server messages are not translated here, and the rule "errors/diagnostics English, labels/success/status localized". Verify: a reader finds the catalog paths, the error catalog and the command for the parity check

## 8. Error and diagnostic messages in English

- [x] 8.1 Create `app/src/i18n/locales/errors.json` as the only English source and merge it under `errors` into both language resources in `app/src/i18n/index.js`; move or rename the previous error keys (`errors.start.*`, boot diagnostics, sync, export, form, voice and offline errors) there, keep buttons (`common.reload`, `common.technicalDetails`) localized. Verify: `cd app && npm test` green
- [x] 8.2 Switch the call sites: `app/src/sync/syncService.js`, `app/src/export/serverCsvExportService.js` (seven hard-coded German messages), `app/src/ui/{app,configView,setupView,sessionView}.js`, `app/src/main.js`. Verify: `cd app && npm run build` green; the views render both languages
- [x] 8.3 Switch voice runtime errors in `app/src/voice/{asr,recorder,voiceInput}.js` to English, without changing voice logic or grammar. Verify: `cd app && npm test` green, no German error literals left
- [x] 8.4 Boot watchdog: error title, causes, escalation and detail line in `app/public/boot.js` English in both language branches (from `errors.boot`), loading line/actions still according to the browser language; extend the drift test accordingly. Verify: `cd app && npm test` green
- [x] 8.5 Structure test in `app/src/i18n/index.test.js`: every `errors` key resolves to the same English text in `de` and `en`, `de.json`/`en.json` define no `errors` tree, and no error value contains German markers (umlauts/typical German words). Verify: `cd app && npm test` green; a deliberately German error text turns the test red
- [x] 8.6 Switch view/service tests and German E2E assertions for error texts to English (labels stay German). Verify: `cd app && npm test` and `cd app && npm run test:e2e` green

## 9. Acceptance

- [x] 9.1 Manual walkthrough: open the app fresh in the browser with an `en` system language (German), switch the language, look at every screen once in both languages, check formats, trigger a sync and a server export error. Verify: no German/English mixed screens for labels, error texts English in both languages, no raw keys, `npm run build` + `npm run test:e2e` green
