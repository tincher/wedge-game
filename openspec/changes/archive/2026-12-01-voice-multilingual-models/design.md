# Design

## Context

Today exactly one model is hard-wired: `voice/voiceStates.js` names `vosk-model-small-de-0.15`, `voice/asr.js` loads from `/models/<zip>` (urlPattern-based runtime cache `vosk-models`), and `vite.config.js` additionally precaches `public/models/*.zip`. `numberParser.js`/`numberWords.js` understand exclusively German number words 1–250; `app.js` speaks TTS with `settings.ttsLang` (default `de-DE`, not changeable anywhere in the UI). The existing spec `voice-shot-entry › Model management` already describes the download from the app host on explicit user request – this change generalizes it to a model list and removes the zip from the precache. See proposal.md – Why.

## Goals / Non-Goals

**Goals:**

- Model list (de, en) as the single source of truth: registry data, status, download, deletion.
- Recognition/parsing/announcement language follow the rule UI language → model deterministically.
- Offline rule clear and documented: engine from the precache, model from the user download; the AGENTS.md rule is replaced.
- English number grammar and parsing over the plausibility range 1–250.

**Non-Goals:**

- Further models (other Vosk variants, dialects), streaming of model parts, model compression.
- Changes to the session flow, the push-to-talk removal or the confirmation countdown.
- The i18n mechanism itself (in `ui-internationalization`), server messages (`server-message-localization`).

## Decisions

1. **Registry as a data structure** (`voiceModels` in `voice/voiceStates.js`): entries `{ key, lang, url: '/models/<file>.zip', approxSize }`. The UI list, the selection rule and the download code read only the registry; new languages = one registry entry + zip file + catalog texts (grammar see 4). Alternative (hard-coding per language) rejected because the user wants a list as the selection surface.
2. **Status/permalink in the settings repo**: `settings.voiceModels: string[]` (loaded keys, order = order of downloads; "most recently loaded" is the last element), which makes `settings.voiceModelOrder` unnecessary. The old `ttsLang` field is dropped as a control (but stays tolerable as an ignored legacy field in old data); the TTS language is mapped from the UI language (`de → 'de-DE'`, `en → 'en-US'`).
3. **Selection rule** (in `voiceRuntime`): `candidate = registry.find(lang == i18n.language && loaded) ?? settings.voiceModels.at(-1)`; parsing language = `lang` of the candidate. No model → the existing error chain of the voice states is widened to "model missing, link to settings" (no auto-download, no silent success). The error text is always English and lives in `locales/errors.json`; only the link/button to the settings is localized (binding user decision on error language).
4. **Grammar & parsing**: The Vosk grammar per model language is generated from a word list: German = the existing 1–250 words; English = card number words including compound spellings ("seventy three", "one hundred five") and the idiomatic short hundred form ("two thirty" = 230; decided: only the usual idiom multiple of 100 + 10–99, range stays 1–250). Parsing in `numberParser.js` made language-agnostic: `parseTranscript(text, lang)`; `numberWords.js` extended by the `en` table.
5. **Download/deletion** via the existing mechanisms: fetch `/models/<zip>` with `Content-Length` progress (streams via `response.body`), storage in the cache `vosk-models`; deletion = `caches.delete` entry + status refresh. IndexedDB keeps only the key list. The precache glob in `vite.config.js` is restricted so that `public/models/*.zip` is no longer precached; the runtime cache rule for `/models/` stays (NetworkFirst with cache-after-download) and serves as the offline path after the first download.
6. **AGENTS.md/README**: The PWA rule is reworded to "engine code is precached; speech models are user-initiated downloads (list in the settings)" – as part of this change, so that docs and spec do not diverge.

## Risks / Trade-offs

- **Fresh installations have no voice offline** – deliberately decided rule change (user assessment during planning); countermeasure: visible link to the download on the error message and in the settings.
- **Storage size**: two models at ~35–45 MB each; deletion function and size display are a mandatory part of the list.
- **English hundred parsing** ("two thirty") is ambiguous (230 vs. 2+30); decision: fixed idiom 1–250, numbers > 250 deliberately rejected; unit-tested against the 250 boundary.
- **EN model in the repo** enlarges checkout/image – the alternative (download only from the server) was not chosen because the app host delivers the models per spec and the web container serves `public/` anyway.
- **Threefold language states** (UI, model, parsing) can confuse; the spec reduces it to one deterministic rule (Decision 3) and the settings show the actual state per model.
