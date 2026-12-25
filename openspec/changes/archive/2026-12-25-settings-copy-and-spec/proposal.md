# Proposal

## Why

The settings critique (Heuristics 2 and 10, evidence `12-unit-error.png`, `22-sync-default-unknown.png`, `37-voice-loaded.png`) found jargon in the sync area, two names for the same tolerance concept in the settings, locale codes in the model rows and a specification contradiction: `openspec/specs/settings-screen/spec.md` requires a German inline threshold error, while `AGENTS.md` and the `internationalization` spec require error messages to be English in every UI language. The implementation already follows the English-error rule; the specification and the visible copy need to catch up.

## What Changes

- Align the threshold validation spec with the project convention: inline threshold errors stay English from `app/src/i18n/locales/errors.json` in both UI languages; labels and buttons stay localized. No German error duplicates in `de.json`/`en.json`.
- Use one user-facing term for the configurable value in the settings: **Toleranz** (English **Tolerance**). The settings index row and subpage title become „Einheit und Toleranz“ / "Unit and tolerance", the mode label becomes „Toleranz-Modus“ / "Tolerance mode"; the field label keeps „Toleranz (<unit>)“ / "Tolerance (<unit>)". Stored fields, modes and `session-tolerance` semantics are unchanged.
- Replace unexplained sync jargon in the German and English catalogs with clearer copy: „Server-Geheimnis (Shared Secret)“ / "Server secret (shared secret)", a plain-language placeholder, „Minimal lokal (alte synchronisierte Sessions entfernen)“ / "Minimal local (remove old synchronized sessions)" and auth-mode status lines that ask whether the server uses accounts instead of saying „Anmeldeart“ / "sign-in method". Auth and storage semantics are unchanged.
- Remove the locale code (`DE`/`EN`) from the speech-model rows; each row names the language only by its endonym („Deutsch“, „English“).
- Keep the build stamp format and visibility unchanged in this change; the open decision (diagnostic contract and `settings-build-stamp.spec.js`) is documented in `design.md`.
- Migrate the specs and assertions introduced by the earlier settings changes (1–3): `app/e2e/settings-responsive.spec.js`, `app/e2e/settings-controls.spec.js` and `app/e2e/settings-sync-disclosure.spec.js` use the new group/mode names where they assert them; the new sync disclosure and step labels from Change 3 (`config.sync.advanced` „Erweitert“, step labels) stay untouched and are not renamed.
- Add `app/e2e/settings-copy.spec.js` and update existing text assertions for the new labels and copy.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `settings-screen`: threshold validation requires English inline errors from the shared error catalog; consistent tolerance terminology (including the Change 1 responsive-reflow requirement updated to „Einheit und Toleranz“); clear sync copy without touching Change 3's disclosure/step labels; speech-model rows without locale codes while keeping Change 2's secondary peer downloads.
- `screen-routing`: the settings group label in URL and history scenarios follows the renamed subpage „Einheit und Toleranz“ (route `#/einstellungen/einheit` unchanged).
- `e2e-tests`: existing settings-index requirement changes from German to English inline threshold errors; new requirement for `app/e2e/settings-copy.spec.js`; responsive-reflow requirement (from Change 1) and browser-history scenarios use the renamed group label; new specs from Changes 1–3 are migrated without weakening assertions.

## Impact

- Affected app files: `app/src/i18n/locales/de.json`, `app/src/i18n/locales/en.json`, `app/src/ui/configVoiceView.js` (markup only), comments in `app/src/ui/configUnitView.js` / `app/e2e/helpers/settings.js`.
- Affected tests: `app/src/ui/configView.test.js`, `app/src/ui/configSyncAccountView.test.js`, `app/e2e/settings-index.spec.js`, `app/e2e/i18n.spec.js`, `app/e2e/account.spec.js`, `app/e2e/voice-settings.spec.js`; migration of the specs introduced by Changes 1–3 (`app/e2e/settings-responsive.spec.js`, `app/e2e/settings-controls.spec.js`, `app/e2e/settings-sync-disclosure.spec.js`) where they assert renamed labels; new `app/e2e/settings-copy.spec.js`.
- Unchanged: `app/src/i18n/locales/errors.json`, data model, settings/auth/sync semantics, `DESIGN.md`, layout/responsive behavior (Change 1), control styling (Change 2), sync disclosure/sticky bar (Change 3), build stamp.
- No main specs are edited directly; the behavior changes are described in this change's delta specs and take effect on archive.
