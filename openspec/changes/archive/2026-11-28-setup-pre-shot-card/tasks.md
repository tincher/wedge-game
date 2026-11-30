# Tasks

## 1. Setup state and start values

- [x] 1.1 Introduce a `state.setup` state in `app.js` (`clubId`, `rangeMin`, `rangeMax`, `mode`, `toleranceMode`, `tolerance`, `rangeBase`, `toleranceBase`, `origin`, `rangeOpened`/`toleranceOpened`/`clubOpened`) and determine the last session with `endedAt` from `getAllSessions()` when loading the setup; verification: `app/src/ui/app.test.js` covers the order "last session → last club → first club" and the case of a deleted club (3 new tests, green).
  - `rangeAdjusted` is derived (`setupDiffersFromDefaults`) instead of stored, so that marker and values never drift apart. The open states of the disclosures also live in the model, so that a re-render does not close them.
- [x] 1.2 Implement the pure helpers `resolveSetupDefaults({ clubs, settings, lastSession, lastClubId })` and `setupDiffersFromDefaults(...)` in `app/src/ui/setupView.js` (exported); verification: Vitest in `app/src/ui/setupView.test.js` for all three preselection cases, `rangeAdjusted` detection and tolerance prefill in the session unit (green).
- [x] 1.3 Guard `handleStartSession` against a double start (`state.starting`, early return) and reset the state after success/error; verification: Vitest with two synchronously triggered calls produces exactly one `createSession` interaction (`app.test.js`, green); additionally E2E "a double tap creates exactly one session".

## 2. Render the pre-shot card

- [x] 2.1 Rebuild `renderSetupView` into the card structure: origin, club row with „Schläger ändern“, display block (range + unit), fact line (mode · tolerance), primary action, footer with `#open-sessions`/`#open-config`; verification: Vitest checks the rendered roles/texts and that `#start-session` as well as both footer IDs are present (green).
- [x] 2.2 „Schläger ändern“ as a select in the context of the card: a change resets range, mode and tolerance to the values of the selected club and removes „Wie letzte Session“; verification: Vitest (change updates the display block and `rangeAdjusted`) plus E2E scenario `changing the club re-seeds the card and drops the last-session origin` (green).
- [x] 2.3 Render the first-start variant without a club: `#start-session` with the label „Ersten Schläger anlegen“ and navigation to `#/einstellungen/schlaeger`, no select/range/segment, explanatory sentence visible; verification: Vitest markup test and E2E scenario "the first start without a club leads to the club screen" (green).
  - Deviation from `design.md` (decision 7): the design named `#create-club`; implemented is `#start-session` as in `tasks.md` and in the risks section ("the same ID for both states"). Design note adjusted.

## 3. Disclosure, reset and tolerance grammar

- [x] 3.1 Implement `#range-disclosure` and `#tolerance-disclosure` as buttons with `aria-expanded`/`aria-controls`, including focus guidance into the first field on opening; verification: Vitest checks ARIA attributes, focus target and that the open state survives in the model (green).
- [x] 3.2 Build in „angepasst · zurücksetzen“ for range and tolerance; reset restores the stored club range or the settings default; verification: Vitest for both resets and the disappearance of the marker, plus E2E `range disclosure adjusts and resets the session range only` (green).
  - The baseline of the marker is the preselection of the card; „zurücksetzen“ also sets the new baseline (range = club range, tolerance = settings default).
- [x] 3.3 Implement `formatToleranceValue(value, unit)` with `Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })` and bind the tolerance line to it; the session value remains the exact conversion; verification: Vitest for 5 m → „5,5 yd“, 5 yd → „5 yd“, 7,5 % → „7,5 %“ and for the unchanged stored tolerance; E2E confirms the exact session value (green).
- [x] 3.4 A mode switch absolute ↔ percentage converts the value or empties the field instead of carrying over the digit; verification: Vitest (5 yd → percentage mode does not yield an unchanged value 5 %) and E2E `a tolerance mode switch clears the value instead of reinterpreting it` (green).
  - Implemented as "empty the field" (the spec allows "convert or empty"); silent reinterpretation is excluded, the card shows „Toleranz –“ until input.

## 4. Validation, start state, first start

- [x] 4.1 Implement inline validation for min/max and tolerance (`role="alert"` error line, `aria-invalid`, `aria-describedby`, focus into the first invalid field), remove `window.alert` from `setupView.js`; verification: Vitest for every error class (empty, 0, min ≥ max, non-integer, comma, > 250 with active voice) and E2E without a native dialog (green).
- [x] 4.2 Range upper limit 1–250 with active voice, otherwise 1–999, including hint text at the field; verification: Vitest for both voice states and E2E scenario `voice input limits the range to 250` (green).
- [x] 4.3 Start state „Startet …“ with `disabled` and `aria-busy`, return on success/error, `aria-describedby` of the blocked action on the justification; verification: Vitest (markup and state transitions) and E2E (double tap creates one session) (green).
  - Blocked (invalid values) is implemented as `aria-disabled="true"`, not as `disabled`: a screen reader hears the state, and the tap still reveals the reason instead of running into nothing. Only the running start is really `disabled`. Design decision 6 refined accordingly.
- [x] 4.4 Link units programmatically (range unit to min/max, tolerance unit to the tolerance value) and mark the segment selection as a named radio group with 44-px options; verification: Vitest checks `aria-describedby`/group names, E2E checks the height of the options (green).

## 5. Design, reflow and documentation

- [x] 5.1 `style.css`: pre-shot card, display number (`clamp(1.75rem, 9.5vw, 3rem)`, `tabular-nums`, unit in `Flag Shadow`), fact line, disclosure rows, footer actions (44 px, 12 px spacing) and `padding-bottom: calc(16px + env(safe-area-inset-bottom))`; verification: screenshots at 390×844, 320×700 and 390/32 px without overflow, start action fully visible (paths in the report).
- [x] 5.2 Rebuild the fieldsets without `display:flex`, give the legends `padding-inline`, remove the dead selector `.mode-set legend` and add `viewport-fit=cover`; verification: the legend border no longer cuts the text (screenshot), `document.documentElement.scrollWidth === clientWidth` at 320 px (green).
  - `app/index.html` now carries `viewport-fit=cover` (only the viewport meta, otherwise unchanged; file ownership in roadmap §5 extended accordingly). This makes `padding-bottom: calc(16px + env(safe-area-inset-bottom))` of the card take effect on the device. Desktop Chromium has no notch, there the effect stays 0 – the iPhone look is part of the visual acceptance.
- [x] 5.3 `DESIGN.md`: document the pre-shot card, segment selection, footer navigation, tolerance line, display number at the root and safe area; verification: `DESIGN.md` names the new components and no contradictory rule (especially "one primary action" and "no second green").
- [x] 5.4 `configView.js` and `statsView.js`: change the visible label to „Toleranz“ and explain the hit term in the hint; verification: Vitest for label/hint (meters and percent) and existing settings specs stay green.

## 6. E2E regression

- [x] 6.1 Write `app/e2e/setup-card.spec.js` from scratch: one-tap start from the last session, preselection without history, range disclosure + reset, tolerance disclosure + exact display value, inline validation, first-start path, 44-px hit areas, footer anchoring, 320 px/200 % without overflow; use helpers from `app/e2e/helpers/settings.js` and `app/e2e/helpers/voiceMocks.js`; verification: `cd app && npx playwright test e2e/setup-card.spec.js` — 12/12 green.
- [x] 6.2 Adapt existing specs to footer actions and disclosure: `session-tolerance.spec.js` (tolerance only via `#tolerance-disclosure`), `navigation-hub.spec.js`, `navigation.spec.js`, `clubs.spec.js`, `offline.spec.js`, `csv-export.spec.js`, `deployment.spec.js`, `session-flow.spec.js`, `session-input.spec.js`, `voice-input.spec.js`, `voice-session.spec.js`, `voice-settings.spec.js`; verification: every touched spec runs green individually, no assurance is silently removed.
  - Actually had to be adjusted: `session-tolerance.spec.js` (disclosure before the fields, read-only value additionally checked), `navigation-hub.spec.js` (header no longer carries a button; title complete at 320 px instead of an ellipsis; footer actions ≥44 px below the start action), `settings-index.spec.js` (label „Toleranz“, hit term in the hint) as well as `security.spec.js`, `offline.spec.js`, `navigation.spec.js`, `deployment.spec.js` (fresh installation without clubs: `#start-session` instead of the role name „Session starten“ – the assurance "setup is rendered" remains). `clubs.spec.js`, `csv-export.spec.js`, `session-flow.spec.js`, `session-input.spec.js` and the voice specs stayed unchanged and green.
- [x] 6.3 Full gate: `cd app && npm run build && npm run test:e2e && npm test` — build exit 0, E2E 0 failures (including the new spec), Vitest green.
  - E2E needs `varlock` in the PATH (`env-config.spec.js` spawns `varlock`, the PATH of this sandbox shell contains only `~/.config/varlock/bin` with a literal tilde): with `PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg"` the suite runs completely.

## 7. OpenSpec completion

- [x] 7.1 `openspec validate setup-pre-shot-card --strict` successful; verification: exit 0 without warnings.
- [x] 7.2 Short comparison of the changed specs against the code: no requirement without coverage, no coverage without requirement; verification: note in the change with the checked spec files and scenarios.

## Evidence (7.2)

Comparison of the deltas against the implementation and the tests:

- `specs/practice-session/spec.md` — „Session setup“ (card, one-tap start, last session, change paths, range reset, read-only tolerance, exact conversion, start state, double tap) is covered by `app/src/ui/setupView.js`, `app/src/ui/app.js#loadSetupState`/`handleStartSession`, `app/src/ui/setupView.test.js` (preselection, format, disclosure, reset, mode switch, start state, double tap) and `app/e2e/setup-card.spec.js` (one-tap start, preselection without history, range reset, exact tolerance value, double tap).
- `specs/practice-session/spec.md` — „Valid input before the start“ (inline errors, aria-invalid, focus, block, no `window.alert`, 1–250/1–999, integers, comma, aria-describedby): `validateSetupValues`/`parseNumberInput` plus Vitest error classes and E2E `inline validation…`, `voice input limits the range to 250`, `a tolerance mode switch…`.
- `specs/practice-session/spec.md` — „Setup state is accessible to assistive technology“ (`aria-describedby` of the units, named „Toleranz ändern“ button, radio group „Modus“ with 44-px options): markup in `renderSetupView`, Vitest (group name, ARIA) and E2E `hit areas and the footer hold at 390 and 320 px`.
- `specs/screen-routing/spec.md` — „Uniform header with a one-line title“ (setup header only title, 57 px, title complete from 320 px and at 200 % text, navigation in the footer): `app/src/ui/setupView.js` (header), `app/src/style.css` (`.setup-header`, `.setup-footer`), `app/e2e/navigation-hub.spec.js` (57 px, no header button, full title at 390/320, footer ≥44 px) and `app/e2e/setup-card.spec.js` (320 px/200 % without overflow).
- `specs/settings-screen/spec.md` — „Threshold unit in label and hint“ (label „Toleranz (Meter)“/„(%)“, hit term in the hint, stored unit + equivalent, index „Yards · Toleranz 5 m“): `app/src/ui/configView.js` (`thresholdHintText`, label), `configView.test.js` and `settings-index.spec.js`; the index summary was already correct and remains unchanged.
- `specs/e2e-tests/spec.md` — „E2E suite covers the pre-shot card“: `app/e2e/setup-card.spec.js` with 12 scenarios, helpers from `helpers/settings.js` and `helpers/voiceMocks.js`, plus the adjusted existing specs (see 6.2).
