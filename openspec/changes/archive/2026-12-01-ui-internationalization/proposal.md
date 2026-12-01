# Proposal

## Why

The app is fully hard-coded in German: UI strings sit inline in the views under `app/src/ui` (around 11,000 lines), date and number formats are fixed to `de-DE`, and the static boot shell (`index.html`, `boot.js`, `noscript`) is German too. Users with an English system language should be able to use the app fully in their language – offline and without a reload, with a language switch in the settings. At the same time the user decided: error and diagnostic messages stay English at all times, including in the German interface – only the surrounding screen copy is localized. The previous assumption "everything visible is translated" therefore does not hold for error texts.

## What Changes

- **i18n foundation:** Introduction of an i18n module based on `i18next` (explicitly chosen by the user as the library; the no-framework convention still applies to the views themselves). The language catalogs (German, English) are fully included in the bundle – no network fetch of texts, the app's offline behaviour stays unchanged. Missing keys fall back to English.
- **Localized UI copy:** Screens, buttons, hints, status messages, success confirmations, dialogs, aria labels and `noscript` render from the catalogs. User data (club names, session names, recorded values) is never translated.
- **Error and diagnostic messages are always English:** Failures, warnings, timeouts, offline/unreachable notices, form validation, unsupported states, boot/watchdog diagnostics and voice runtime errors come from a separate English source (`app/src/i18n/locales/errors.json`, `errors` namespace) that is merged into both language catalogs. This way the German interface shows German labels and English error texts; a structure test enforces the same English text in `de` and `en` and rejects German text in the error catalog.
- **Language selection:** First start follows the browser language (`de*` → German, otherwise English); the settings gain a language switch ("Deutsch / English") that is persisted and overrides detection. Existing installations get browser detection exactly once. The language is sent to the server with the settings payload like the other settings (push sync never overrides the device choice).
- **Formats:** Date, number and sorting format follow the active language (Intl instead of fixed `de-DE`); units (yd/m) and stored values stay unchanged.
- **Immediate switching:** A language change applies without a reload to the current and all following screens; the document's `lang` attribute follows along.
- **Boot shell:** `boot.js` gets a small embedded dictionary (still a classic, dependency-free script because of CSP): loading line and actions follow the browser language, the watchdog's error surface is always English. Static boot text, the `noscript` explanation and the `lang` attribute follow the browser language.

Explicitly **not** part of this change: CSV export (stays English), speech function/Vosk models (change `voice-multilingual-models`), server-side error messages (change `server-message-localization`, also English-only), the manifest/brand name ("Wedge Game", stays).

## Capabilities

### New Capabilities

- `internationalization`: Language catalogs, language detection/switching, localized formats, the principle "all visible texts are translated" and the exception "errors and diagnostics are always English".

### Modified Capabilities

- `settings-screen`: The settings gain a language switch with autosave; the index summary names the active language.
- `app-startup`: Static boot texts and `noscript` appear in German or English depending on the browser language; the watchdog error surface is always English.
- `e2e-tests`: A new i18n spec (switching, formats, language pinning of the existing suite to German) and proof that the German interface shows English errors.

## Impact

- **`app/`**: New file group `src/i18n/` (i18next init, `locales/de.json`, `locales/en.json`, `locales/errors.json`), extraction of the strings from `src/ui/*.js`, `src/main.js`, `src/export/*` and `src/voice/*` (error texts only, no voice logic) as well as the format spots in `src/logic/units.js`; `src/repos/settingsRepo.js` gains `language`; `public/boot.js` and `index.html` become bilingual with an English error surface; `package.json` gains `i18next`.
- **Tests**: Vitest tests of the views extended for key parity, error catalog structure and switching; Playwright suite extended with `app/e2e/i18n.spec.js`, English error assertions in the German interface and deterministic language pinning.
- **Not affected**: Sync payload structure (only an additional settings field), server code, `.env.schema`, Docker stack, CSV export, voice pipeline (only error texts become English, no functional change).
- **Order**: This change is the basis for `voice-multilingual-models` (catalogs, switching mechanism) and for `server-message-localization` (English error rule).
