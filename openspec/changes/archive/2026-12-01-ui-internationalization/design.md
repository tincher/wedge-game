# Design

## Context

Strings currently sit inline in `app/src/ui/*.js` (views, app shell, error surfaces), in `app/src/main.js` (boot errors) and in the classic script `app/public/boot.js` (watchdog; no imports because of CSP). Formats are fixed: `Intl.NumberFormat('de-DE', …)` in `logic/units.js` and `ui/setupView.js`, `toLocaleString('de-DE', …)` in `sessionsView.js`/`configView.js`, `localeCompare(…, 'de')` in `configView.js`. The settings (`repos/settingsRepo.js`) do not know a language field yet. The project convention is vanilla JS without a framework; the use of an i18n library was explicitly decided by the user ("as long as offline still works"). See also proposal.md – Why.

## Goals / Non-Goals

**Goals:**

- German and English as complete UI languages, offline from the bundle.
- A single mechanism for text and format localization, so that future languages only need a catalog.
- Error and diagnostic messages identically English in every UI language, from exactly one source.
- Language switching without a reload, `lang` attribute consistent.
- Existing tests/E2E stay stable (suite runs fixed in German, error assertions in English).

**Non-Goals:**

- Translating CSV exports (stay English), server messages (change `server-message-localization`, also English-only) and voice grammar/TTS (change `voice-multilingual-models`); voice error texts only become English here, they are not rebuilt.
- Translating error and diagnostic texts into any language other than English.
- Languages beyond de/en; RTL support; manifest localization (the brand name "Wedge Game" is language-neutral).
- Orthographic/regiolect variants (only `de`, not `de-AT` …).

## Decisions

1. **Library: `i18next` (core, without plugins).** Resources are registered inline as JS objects (`resources: { de: { translation: … }, en: … }`); `HttpBackend`/`LanguageDetector` plugins are dropped because everything must come offline from the bundle and detection is a one-line fallback rule. The alternative (a custom 40-line module) was rejected by the user in favour of the library; the framework convention stays untouched for UI rendering.
2. **Catalog layout: `app/src/i18n/locales/{de,en}.json`, one namespace, hierarchical keys by screen** (`setup.title`, `session.end`, `common.saved`, …). A unit test enforces key parity of both catalogs (recursive diff) – that is the guard against "half" translations; at runtime the `en` fallback applies.
3. **Error catalog as the single English source:** `app/src/i18n/locales/errors.json` contains exclusively the `errors` namespace with English texts and is merged under the same key into both language catalogs at init (`resources.de.translation = { ...de, errors }`, likewise `en`). This avoids de/en duplicates, and `t('errors.…')` returns the same text in every language. The namespace covers: boot/watchdog diagnostics (`errors.boot.*`), sync failures (`errors.sync.*`), server export (`errors.export.*`), form/input validation (`errors.form.*`), start errors (`errors.start.*`), voice status errors (`errors.voice.*`) and offline setup (`errors.offline.*`). Buttons and labels of the error surfaces (`common.reload`, `common.technicalDetails`) stay localized. A structure test checks: no `errors` key in `de.json`/`en.json`, every `errors` key resolves identically in both languages, and no value contains German markers (umlauts/typical German words).
4. **Language resolution** in `app/src/i18n/index.js`: `settings.language` (only `'de'|'en'`, explicitly set) wins over the browser language (`navigator.language`, `de*→de`, otherwise `en`), which wins over the default `en`. `language === undefined` in the settings repo means "never chosen" → detection runs (for an existing installation therefore exactly once, because saving the app persists the detected language). The detected/fixed language is stored as a settings value; sync sends the field in the settings payload, no pull takes place (settings sync is push-only).
5. **Switching:** `i18next.on('languageChanged')` → `render()` of the current router (the views are purely declarative, a re-render is the established mechanism); additionally `document.documentElement.lang`. No reload, no state loss (the session machine stays untouched).
6. **Formats:** New helpers `formatDate(d)`, `formatNumber(n)` in `app/src/i18n/format.js`, internally `Intl` with `i18n.language` (date: `dateStyle: 'medium', timeStyle: 'short'`; number: `maximumFractionDigits: 1` as today). All fixed `'de-DE'`/`'de'` literals in formatting/sorting calls are replaced; timestamp sorting (`localeCompare` on ISO strings) stays language-independent.
7. **Boot shell:** `boot.js` gets an embedded dictionary `{ de: {...}, en: {...} }` (same strings as the catalog, duplicated because the script must not import a module because of CSP) and sets `document.documentElement.lang` before the timeout. Loading line and action label follow the browser language; the error surface (title, cause, escalation, detail line) uses the same English text from `errors.boot.*` in both language branches. The `noscript` block names both languages in one line. After a successful boot the catalog is authoritative; the duplicate is guarded against drift by a test (a unit test compares the watchdog strings against `de.json`/`en.json` and `errors.json`).
8. **Naming in the picker:** Options are always called "Deutsch"/"English" (endonym convention), otherwise the line follows the active language.

## Risks / Trade-offs

- **String extraction is a broad change** across all views: errors are silent (wrong key). Countermeasure: parity test, view tests that render both languages (existing tests are switched to `t()` calls), and a test that no German-looking literal (> 2 words) remains in `src/ui` (graylist comments excepted).
- **English errors in the German interface** are intended, but may initially feel like a break. Countermeasure: the spec draws the boundary (heading/error English, surrounding labels/success/status localized), tests pin both UI languages, and the error catalog sits visibly in one place.
- **Duplicate of the boot strings** (Decision 7) can drift; covered by the drift test.
- **The update changes the existing user's language** if their browser is English – deliberately decided by the user ("Everyone gets browser detection once").
- **Bundle growth** by i18next (~40 KB min) plus catalogs (two-digit KB) – uncritical compared with the Vosk model; the precache manifest only changes by the new chunks.
- **E2E breakage on renaming**: German literal assertions for labels stay valid because the suite is pinned to German; assertions on error texts are switched to English (e2e delta).
