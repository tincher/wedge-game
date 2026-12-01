# Proposal

## Why

After `ui-internationalization` the interface is bilingual, but the speech function is not: exactly one hard-wired Vosk model exists (`vosk-model-small-de-0.15`), the number parser understands only German number words, and the model is included in the service worker precache in `vite.config.js`. Users should decide themselves which speech models belong on the device (none, one, several), and should be able to speak what the active UI language is.

## What Changes

- **Model list instead of a single case:** A data-driven list of available voice models (initially German `vosk-model-small-de-0.15`, English `vosk-model-small-en-us-0.15`) with status, size and download/deletion in the settings. Downloads happen exclusively on an explicit click, with progress, from the app's own host (`/models/`) and are persistently cached (cache `vosk-models`).
- **No model in the precache any more** (**BREAKING**): The model zips are removed from the precache glob. A freshly installed app therefore has **no** loaded model; speech recognition works offline only after a download. The AGENTS.md rule "the Vosk model is precached" is explicitly replaced by this change (confirmed by the user). The `vosk-browser` code (WASM) stays in the precache as before.
- **Model choice follows the UI language:** If the model matching the UI language is loaded, it is used; otherwise any loaded model is used (preference: most recently loaded), and number parsing follows the language of the model actually used. If no model is loaded at all, the microphone stays active; the first use shows an error message (text always English from `errors.json`) with a localized link/button to the settings.
- **English number parsing:** The recognition grammar (number words 1–250 + `[unk]`) and the parser gain the English number words ("seventy three", "one hundred five", "two thirty" as 230, digits as before).
- **TTS follows the UI language:** Announcement texts (number + unit) are localized via the i18n catalogs and spoken with the matching voice (`de` → `de-DE`, `en` → `en-US`); the internal `ttsLang` field is dropped as a separate, never visible setting.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `voice-shot-entry`: Model management becomes a model list (no precache, selection none/one/multiple, deletion); recognition grammar and number parsing become language-dependent; the language choice rule (UI language → model, otherwise any loaded model, otherwise error with link) and the TTS language are specified.
- `settings-screen`: New section "Sprachmodelle" in the settings with status, size, download (progress) and deletion per model.
- `e2e-tests`: The voice mocks simulate the model status deterministically without a network; new scenarios for language switching with a model (EN UI + EN transcript) and for the error without a model.

## Impact

- **`app/`**: `vite.config.js` (precache glob without `public/models/*.zip`), `src/voice/voiceStates.js`/`asr.js`/`voiceRuntime.js` (model registry, download/deletion, selection rule), `src/voice/numberWords.js`/`numberParser.js` (EN), `src/ui/configView.js` or the settings page (model list), `src/ui/app.js` (`speak()` language, error message without a model), `src/repos/settingsRepo.js` (`voiceModels` list instead of `ttsLang`).
- **Assets**: `app/public/models/vosk-model-small-en-us-0.15.zip` (~35–45 MB) is newly added to the repo/image offering; download sizes and disk release (deletion) affect the deployment image of the `web` container.
- **Docs**: `AGENTS.md` (PWA rule), README voice section.
- **Order**: Builds on `ui-internationalization` (catalogs, switching mechanism, `language` settings field).
