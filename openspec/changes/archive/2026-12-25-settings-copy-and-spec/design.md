# Design

## Context

See `proposal.md` for the motivation. The critique (`.impeccable/critique/2026-12-21T09-36-03Z__app-src-ui-configview-js.md`, Heuristics 2 and 10) and the evidence (`12-unit-error.png`, `22-sync-default-unknown.png`, `37-voice-loaded.png`, `B/browser-evidence.json`, `A/data/run2.json`) show:

- The threshold validation already displays English errors from `app/src/i18n/locales/errors.json` (`configUnitView.js` uses `errors.form.thresholdPositive` / `thresholdInteger` / `thresholdAbsolute`), and `app/src/i18n/index.test.js` enforces the single English error catalog. `openspec/specs/settings-screen/spec.md` and one scenario in `openspec/specs/e2e-tests/spec.md` still demand a German inline error.
- The settings area uses three names for the same idea: screen title/group „Einheit und Schwelle“ (and route label in `screen-routing`), mode „Schwellen-Modus“ and field label „Toleranz (…)“. Outside the settings, the setup and tolerance line already use „Toleranz“; the session evaluation copy in stats/history uses „Schwelle“ and is owned by other capabilities.
- The sync form exposes jargon: „Shared Secret“, placeholder „Bearer-Secret des Servers“, „Minimal lokal (alte synced Sessions entfernen)“ and the status word „Anmeldeart“ (same in English: "shared secret", "Server bearer secret", "old synced sessions", "sign-in method").
- The voice model rows render the endonym plus the raw locale code in uppercase (`Deutsch DE`, `English EN`, from `configVoiceView.js` and `.voice-model-code`).
- The build stamp is the last line of the index footer and is covered by a build/diagnostic contract and `app/e2e/settings-build-stamp.spec.js`.

## Goals / Non-Goals

**Goals:**

- Make the specs match the AGENTS/`internationalization` convention: English inline threshold errors from `errors.json` in both UI languages, localized labels/buttons, no German error duplicates.
- Define and apply one user-facing term in the settings: **Toleranz** / **Tolerance** for the configurable value.
- Replace the listed sync jargon with plain German and English copy without changing auth or storage semantics.
- Remove locale codes from the speech-model rows while keeping the native endonyms.
- Keep German/English catalog parity and all existing tests green; add a dedicated Playwright spec for the copy.

**Non-Goals:**

- No layout, spacing, responsive or 200 % text changes (Change 1: `settings-responsive-reflow`).
- No control styling, switch, font, contrast or progress-bar changes (Change 2: `settings-system-controls`).
- No sync progressive disclosure, sticky-bar or focus/error-banner changes (Change 3: `settings-sync-disclosure`).
- No data model, settings key, auth-mode, storage-mode, retention or `session-tolerance` semantic changes. No change to `DESIGN.md`.
- No changes to error texts in `app/src/i18n/locales/errors.json` (they are already English) and no new German error keys in `de.json`/`en.json`.
- No build-stamp format or visibility change in this change (see Open Questions).
- Session evaluation copy in stats/history („Schwelle“, „ohne Schwelle“) is not changed; those capabilities are outside this change.

## Decisions

### 1. Error language: AGENTS convention wins

The project convention (`AGENTS.md`, `internationalization` spec) is binding: error and diagnostic messages are English in every UI language and live exclusively in `app/src/i18n/locales/errors.json`. The threshold validation already behaves this way. We therefore update the `settings-screen` requirement "Threshold validation before saving" and the `e2e-tests` requirement "E2E suite covers the settings index" to require English inline errors from the shared error catalog, with German labels/buttons in the German UI. The `internationalization` spec needs no requirement change because it already states this rule.

*Alternative rejected:* translate the threshold errors into German and duplicate them in `de.json`/`en.json`. That would break the single-source English error contract, fail `app/src/i18n/index.test.js` (no `errors` tree in locale catalogs, no German markers), and contradict the existing implementation and E2E expectation.

### 2. Consistent user terminology in the settings: Toleranz / Tolerance

The configurable value is called **„Toleranz“** in German and **"Tolerance"** in English across the settings area. This aligns with the existing field label, the setup card, the stats tolerance line and the `session-tolerance` behavior, none of which change. The settings group label, subpage title and mode label follow:

| Catalog key | German (new) | English (new) | Previous |
| --- | --- | --- | --- |
| `config.index.unit` | `Einheit und Toleranz` | `Unit and tolerance` | `Einheit und Schwelle` / `Unit and threshold` |
| `config.unit.title` | `Einheit und Toleranz` | `Unit and tolerance` | `Einheit und Schwelle` / `Unit and threshold` |
| `config.unit.thresholdMode` | `Toleranz-Modus` | `Tolerance mode` | `Schwellen-Modus` / `Threshold mode` |
| `config.unit.thresholdLabel` | `Toleranz ({{unit}})` (unchanged) | `Tolerance ({{unit}})` (unchanged) | — |
| `config.unit.thresholdSummary*` | `Toleranz …` (unchanged) | `Tolerance …` (unchanged) | — |

The route `#/einstellungen/einheit` and all stored field names stay unchanged. Because `screen-routing` and `e2e-tests` name the German group label in scenarios, their delta specs update those scenario labels.

*Alternative rejected:* keep „Einheit und Schwelle“ as screen title. It leaves two names for the same setting in one screen and does not fix the critique finding. *Alternative rejected:* rename the value label to „Schwelle“. It conflicts with the setup/stats tolerance line and the unchanged `session-tolerance` contract. *Trade-off:* stats/history keep their established „Schwelle“ wording; harmonizing those screens would touch `session-stats` and `session-history` and is intentionally left for a separate change.

### 3. Sync jargon target copy

Exact catalog targets (both catalogs, parity preserved):

| Catalog key | German (new) | English (new) |
| --- | --- | --- |
| `config.sync.sharedSecret` | `Server-Geheimnis (Shared Secret)` | `Server secret (shared secret)` |
| `config.sync.secretPlaceholder` | `Geheimnis aus der Server-Konfiguration` | `Secret from the server configuration` |
| `config.sync.minimalLocal` | `Minimal lokal (alte synchronisierte Sessions entfernen)` | `Minimal local (remove old synchronized sessions)` |
| `config.sync.auth.unknown` | `Noch unbekannt, ob dieser Server Konten nutzt – das wird beim Verbinden geprüft.` | `Not known yet whether this server uses accounts – it is checked on connect.` |
| `config.sync.auth.unavailable` | `Server nicht erreichbar – ob er Konten nutzt, wird beim nächsten Versuch geprüft.` | `Server not reachable – whether it uses accounts is checked on the next attempt.` |
| `config.sync.auth.offline` | `Offline – ob der Server Konten nutzt, wird beim nächsten Verbindungsversuch geprüft.` | `Offline – whether the server uses accounts is checked on the next connection attempt.` |
| `config.sync.account.signInHint` | `Dieser Server nutzt Konten. Melde dich bevorzugt mit einem Passkey an. Ohne Passkey sende dir einen Anmeldecode per E-Mail – ein Server-Geheimnis brauchst du nicht.` | `This server uses accounts. Sign in with a passkey first. Without a passkey, request a sign-in code by email – no server secret is needed.` |

Unchanged keys: `config.sync.auth.checking`, `config.sync.auth.retry`, `config.sync.storageMode`, `config.sync.localFirst`, `config.sync.retention`, all account action labels, all error texts in `errors.json`. The parenthetical „(Shared Secret)“ keeps the link to the self-hoster term in `README.md`; the placeholder says where the value comes from without naming an environment variable. The auth status lines describe the observable choice (accounts or not) instead of the internal term „Anmeldeart“; no new auth fact is introduced (the multi-mode hint already says the server uses accounts).

### 4. Speech-model rows: endonym only

In `app/src/ui/configVoiceView.js`, the model row renders only `${t(\`languages.${model.lang}\`)}` inside `.voice-model-name`; the nested `<span class="voice-model-code">${model.lang}</span>` is removed. The endonyms already exist in both catalogs (`languages.de` = „Deutsch“, `languages.en` = "English") and need no new key. The unused `.voice-model-code` CSS rule in `app/src/style.css` is left untouched to keep styling changes out of this change. No locale codes (`DE`, `EN`, `de`, `en`) are visible in the row.

### 5. E2E strategy

- New `app/e2e/settings-copy.spec.js` verifies the new copy in the built bundle: consistent terminology in German and English, exact English threshold errors in the German UI with German labels retained, German/English sync copy (unknown and mocked `single` mode, with the sync disclosure expanded via `expandSyncAdvanced` from Change 3 and sync enabled to reach the credential/status step), and speech-model rows without locale codes. It uses `app/e2e/helpers/lang.js`, `app/e2e/helpers/settings.js`, `app/e2e/helpers/accountMocks.js` (`mockAuthMode`) and `app/e2e/helpers/voiceMocks.js` (`VOICE_MODEL_KEYS`).
- Existing specs are updated only where they assert changed copy: `app/e2e/settings-index.spec.js` (group label/title/focus heading), `app/e2e/i18n.spec.js` (German/English title), `app/e2e/account.spec.js` (neutral auth-mode status), `app/e2e/voice-settings.spec.js` (endonym rows remain green). Unit tests `app/src/ui/configView.test.js` and `app/src/ui/configSyncAccountView.test.js` get the matching assertions.
- Migration of the specs introduced by Changes 1–3: `app/e2e/settings-responsive.spec.js` (Change 1 asserts the unit heading „Einheit und Schwelle“), `app/e2e/settings-controls.spec.js` (Change 2; check any label/text assertions) and `app/e2e/settings-sync-disclosure.spec.js` (Change 3; check any assertions on the rewritten sync copy while keeping „Erweitert“ and step labels). The migration step runs a `rg` sweep over all four new/changed settings specs and updates only assertions/text that name the renamed group/mode or rewritten sync copy — no assertion may be weakened or removed.
- `app/src/i18n/index.test.js` remains the catalog parity/error-source gate and runs in `npm test`.

### 6. Spec deltas

- `settings-screen`: MODIFIED "Threshold validation before saving", "Responsive settings reflow at 320 px and 200 % text" (from Change 1, updated to „Einheit und Toleranz“), "Focus after navigation and saving", "Threshold unit in label and hint", "Speech models section in the settings" (merged with Change 2's secondary peer downloads, removing the language tag); ADDED "Consistent tolerance terminology in the settings" and "Sync settings copy explains credentials without jargon".
- `screen-routing`: MODIFIED "Every screen is addressable via a readable URL" and "Browser back and forward restore screens" for the renamed group label (route unchanged).
- `e2e-tests`: MODIFIED "E2E suite covers the settings index" (English inline error, renamed group), "E2E suite covers responsive settings reflow" (from Change 1, updated to „Einheit und Toleranz“) and "E2E suite covers browser history, deep links and in-app back" (renamed label); ADDED "E2E suite covers settings copy and terminology".
- `internationalization`: no delta; its existing requirements already mandate English errors from the single error catalog and localized surroundings.

### 7. Abgrenzung zu Changes 1–3 (Rename-Ripple und neue Labels)

Change 4 runs last and must not undo or contradict the earlier settings changes:

- **Change 1 (`settings-responsive-reflow`)** adds `settings-screen` requirement "Responsive settings reflow at 320 px and 200 % text" and `e2e-tests` requirement "E2E suite covers responsive settings reflow"; both name the old title „Einheit und Schwelle“ in the "Unit title ... stay unclipped" scenarios, and its new `app/e2e/settings-responsive.spec.js` asserts that title. This change's deltas MODIFY both requirements to „Einheit und Toleranz“, and `tasks.md` migrates the spec's title/text expectations. Change 1's header-reflow behavior (wrapping, header growth, em-based sizing) is untouched; the longer title „Einheit und Toleranz“ uses that same reflow.
- **Change 2 (`settings-system-controls`)** modifies "Speech models section in the settings" (native name plus language tag, downloads secondary and peer, no green primary) and adds `app/e2e/settings-controls.spec.js`. This change's MODIFIED block for that requirement merges Change 2's behavior (secondary peer downloads) with the removal of the locale code/language tag, so archiving Change 4 keeps Change 2's behavior. Change 2's field wrappers (`.field`) and control styling do not change label texts; the terminology keys remain `config.index.unit`, `config.unit.title`, `config.unit.thresholdMode` plus the unchanged `config.unit.thresholdLabel`/`config.unit.thresholdSummary*`. Its new spec is included in the `rg` migration sweep; Change 2's prose mentions "Einheit/Schwelle" conceptually, not as a new visible label to rename.
- **Change 3 (`settings-sync-disclosure`)** adds new bilingual labels (`config.sync.advanced` with German „Erweitert“ and step labels) and the spec `app/e2e/settings-sync-disclosure.spec.js`. **This change does not touch, rename or overwrite those keys or labels.** The sync copy table only changes existing keys (`config.sync.sharedSecret`, `config.sync.secretPlaceholder`, `config.sync.minimalLocal`, `config.sync.auth.unknown/unavailable/offline`, `config.sync.account.signInHint`); the new disclosure/step keys are left untouched. Change 3's compact/guided flow means the neutral auth-mode status is visible only after sync is enabled, and the minimal-storage option lives inside the closed „Erweitert“ panel: the copy spec opens the disclosure (`expandSyncAdvanced`) and enables sync before asserting those texts. Change 3's task note to keep the neutral/offline/unavailable wording applies to its implementation phase; Change 4 runs afterwards and updates only those catalog values, keeping the status block, inline retry and focus behavior intact.
- **No new product facts or semantics**: the renamed and rewritten copy leaves stored keys, routes (`#/einstellungen/einheit`), field IDs, auth discovery, retention and session tolerance semantics unchanged. `DESIGN.md` changes from Changes 1–3 stay untouched by this change.

## Risks / Trade-offs

- **Longer German labels** („Einheit und Toleranz“, „Minimal lokal (alte synchronisierte Sessions entfernen)“) could wrap more at 390 px or 200 % text. Mitigation: the copy changes stay within existing controls/selects; responsive reflow is owned by Change 1, and the existing settings index header test plus the new copy spec check the 390 px render. No layout change is introduced here.
- **Cross-spec label ripple** from renaming the group title (`screen-routing`, `e2e-tests`, `settings-index.spec.js`, `i18n.spec.js`, plus the new specs from Changes 1–3). Mitigation: the delta specs and tasks name every affected file/scenario explicitly; the route and element IDs do not change, and the `rg` sweep catches stray old-label assertions in `settings-responsive.spec.js`, `settings-controls.spec.js` and `settings-sync-disclosure.spec.js` without weakening them.
- **Archive order with Changes 1–3**: Changes 1–3 archive first; their new requirements/specs enter the main spec with the old title or their new sync labels. Mitigation: Change 4's MODIFIED blocks are based on the post-Change-1/2/3 state (responsive reflow title updated; speech models keep Change 2's secondary peer downloads; sync copy only rewrites existing keys and leaves `config.sync.advanced`/step labels untouched), so archiving Change 4 last does not revert earlier behavior.
- **Stats/history still say „Schwelle“** in session evaluation copy. Mitigation: documented non-goal; settings, setup and tolerance line consistently use „Toleranz“, and the other capabilities stay untouched.
- **Sync copy change vs. auth flow tests**: existing tests assert German status text. Mitigation: update the two known assertions (`configSyncAccountView.test.js`, `account.spec.js`) and cover both languages in the new spec; auth logic is not touched.
- **Jargon removal could obscure the README term**: mitigated by keeping „(Shared Secret)“ in the label and explaining the origin in the placeholder.

## Migration Plan

No data or configuration migration is required. The change is pure copy, markup and test/spec alignment; rollback is a revert of the catalog values, the `configVoiceView.js` markup and the test/spec updates. Existing stored settings, drafts, sessions and auth state are unaffected.

## Open Questions

- **Build stamp (`#build-stamp`)**: the critique flags the millisecond timestamp as diagnostic text in the main footer. *Recommendation for this change:* keep the format and visibility unchanged because the stamp is a build/diagnostic contract (short Git HEAD + UTC build time, also logged once at startup, covered by `app/e2e/settings-build-stamp.spec.js` and the `settings-screen` requirement "Build stamp follows the built commit even without Git metadata"). *Alternative:* shorten the format or move it behind a diagnostic gesture (e.g. long-press on the privacy link). That changes the build contract, `buildInfo.js`, `vite.config.js`, the Docker stamp guard and existing E2E tests, so it belongs in a separate change. No task in this change alters the build stamp.
