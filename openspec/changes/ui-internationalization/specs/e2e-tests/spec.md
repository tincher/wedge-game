# Spec Delta

## ADDED Requirements

### Requirement: E2E suite is language-deterministic and covers i18n

The E2E suite SHALL control the display language deterministically: all existing specs run with the language fixed to German (for example through a shared helper function that sets the language before the first render), so that their German string assertions stay stable. In addition, the spec `app/e2e/i18n.spec.js` SHALL verify language switching and the local formats against the built bundle: switching to English in the settings with a visible change without a reload, the document's `lang` attribute, the English date/number format and the bilingual option label ("Deutsch" / "English"). Shared helpers SHALL live in `app/e2e/helpers/` (voice mocks such as `app/e2e/helpers/voiceMocks.js` stay untouched; a language-pinning helper is structured the same way).

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `i18n.spec.js`

#### Scenario: Switching to English is visible

- **WHEN** the i18n test sets the language to "English" in the settings
- **THEN** the settings labels are English without a page reload and the document carries `lang="en"`

#### Scenario: Existing specs stay deterministically German

- **WHEN** an existing spec (e.g. `app/e2e/sync.spec.js`) runs, although its browser language in the runner would be English
- **THEN** the language-pinning helper enforces German, and the spec's German string assertions still hold

#### Scenario: Formats in English

- **WHEN** the i18n test opens a session history with a stored date after switching
- **THEN** the date appears in the English Intl format and a decimal distance uses a period as the separator

### Requirement: E2E proves English errors in the German interface

The Playwright suite SHALL prove in the interface pinned to German that error messages are English: a failed server export in `app/e2e/server-csv-export.spec.js` (or the existing settings spec) shows an English error text and no German error fragment, while the surrounding labels stay German. `app/e2e/sync.spec.js` checks the same principle for a failed sync in the German interface. The existing German assertions for labels, success and status messages stay unchanged; language pinning via `app/e2e/helpers/lang.js` remains.

#### Scenario: Server export fails in the German interface

- **WHEN** the spec pinned to German triggers the server export against an unreachable server
- **THEN** the export message contains the English text (e.g. "Export failed: … unreachable …") and no German error fragment such as „nicht erreichbar", and the surrounding settings texts stay German

#### Scenario: Sync fails in the German interface

- **WHEN** the spec pinned to German triggers a sync against an unreachable server
- **THEN** the error banner text is English, while buttons and status lines of the interface stay German
