# Proposal

## Why

The Impeccable critique of the first page (setup, `app/src/ui/setupView.js`) rates it **17/40 (Poor)**. The screen works formally – focus, contrast, native fields, honest empty state – but does not tell what makes the product: the range the user is about to train is the smallest piece of information on the page (16 px in two fields); there is no display number, no summary of the starting session and no one-tap start for the regular. At the same time, expert settings (tolerance mode) sit on the critical path, silently change their meaning (5 yd → 5 %), the start action floats 272 px above the thumb (at 320 px and in landscape below the fold), and errors appear only as `window.alert`.

The change implements the direction chosen by the user: **hierarchy first, start path rethought** – the setup becomes a pre-shot card that confirms a session instead of a form that configures one.

## What Changes

- **Pre-shot card instead of a form.** The setup screen shows club and range at the top as a display number (5rem rule from `DESIGN.md`), below it a one-line summary (mode · tolerance · unit) and at the bottom the one primary action, anchored to the thumb with `env(safe-area-inset-bottom)`. The header carries only the title; „Sessions“ and „Einstellungen“ become secondary footer actions (≥44 px) below the start button.
- **One-tap start with „Wie letzte Session“.** If a completed session exists, the card takes over its club, range, mode and tolerance and marks this visibly. One tap starts exactly this session. Without history, the last used club (otherwise the first) is preselected with its stored range. Deviations are reachable via „Schläger ändern“ or „Range anpassen“; the adjusted range is marked as „angepasst · zurücksetzen“ and is explicitly valid only for this session.
- **Expert settings behind disclosure, tolerance shown honestly.** Mode (carry/total) stays visible as a 44-px segment selection; the tolerance stands as a read-only line („Toleranz ±5,5 yd“) with „ändern“, which reveals the previous fields. The default converted from the settings is shown exactly (at most one decimal place), never rounded to a value other than the stored one. A mode change converts the value or empties the field – it does not silently reinterpret the digit. The visible label is **„Toleranz“** (as already in the settings index), not „Fehlschlag-Schwelle“.
- **First start without a club.** Instead of a disabled green block, the empty card shows a real primary action „Ersten Schläger anlegen“ that opens `#/einstellungen/schlaeger` directly; the sentence below explains why in half a sentence. No disabled form remains.
- **Validation in the field instead of `window.alert`.** Min/Max and tolerance validate inline: German error text below the line, `aria-invalid`, focus in the field, start blocked until corrected. The range is limited to 1–250 when voice input is active (the grammar only knows 1–250), otherwise 1–999; a decimal comma is accepted or rejected, never silently turned into ×10. On start the button shows „Startet …“, is disabled and `aria-busy`, so that a second tap does not create a second session.
- **Hit areas and text scaling.** Header-near actions are dropped; all remaining targets are ≥44 px (footer actions, segment rows, tolerance field ≥88 px). At 320 px and at 200 % text, title and card scale without horizontal scrolling, without truncated labels and without a disappearing heading.
- **System fixes.** The faulty selector `.mode-set legend` is removed; fieldsets no longer use `display:flex` (the cause of the border running through the legend and the 63,6-px stretched fields). The segment selection is the only selection surface without green – green stays reserved for the start action. Units are linked to their fields programmatically (`aria-describedby`), and the reason for a blocked start is reachable for screen readers.
- **Documentation.** `DESIGN.md` gains the pre-shot card as a setup component, the segment selection and the footer navigation; the 5rem rule thus also applies at the root.

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `practice-session`: session setup is described as a pre-shot card with one-tap start from the last session, range disclosure including reset, read-only tolerance, inline validation, in-flight state, 1–250 range with active voice and a real first-start path.
- `settings-screen`: the visible label of the threshold is „Toleranz“ and the hint explains in one sentence when a shot counts as a hit; the semantics (`thresholdUnit`, absolute/percentage) stay unchanged.
- `screen-routing`: the setup header carries only the title; „Sessions“ and „Einstellungen“ are secondary footer actions. The title stays on one line and legible at 320 px and 200 % text (no ellipsis as the only way out), without horizontal scrolling.
- `e2e-tests`: new browser regression `app/e2e/setup-card.spec.js` for one-tap start, disclosure/reset, inline validation, first-start path, hit areas, footer anchoring and 320-px/200-% reflow; existing specs are adapted to the new selectors and footer actions.

## Impact

- **App:** `app/src/ui/setupView.js` (rebuild of the card, disclosure, inline validation, in-flight, first start), `app/src/ui/app.js` (load last session, start guard, error/start state, navigation to the club screen), `app/src/style.css` (card, display number, segments, disclosure, footer actions, safe area, fieldset fix, reflow), `app/src/ui/configView.js` and `app/src/ui/statsView.js` (label „Toleranz“).
- **Tests:** new `app/e2e/setup-card.spec.js`; adjustments in `app/e2e/session-tolerance.spec.js`, `app/e2e/navigation-hub.spec.js`, `app/e2e/navigation.spec.js`, `app/e2e/clubs.spec.js`, `app/e2e/offline.spec.js`, `app/e2e/csv-export.spec.js`, `app/e2e/deployment.spec.js`, `app/e2e/session-flow.spec.js`, `app/e2e/session-input.spec.js`, `app/e2e/voice-*.spec.js` (selectors/flows); Vitest `app/src/ui/setupView.test.js` (defaults, validation, disclosure, display format).
- **Design:** `DESIGN.md` (pre-shot card, segments, footer navigation, tolerance line, safe area); no new colors, a new radius stays out.
- **Data:** no migration, no new field. The last session is read from existing `sessions`; saved sessions remain unchanged.
- **Out of scope:** server sync, export, `session-tolerance` semantics, KPI label „Innerhalb Schwelle“ in the history, ML targets, rebuild of the settings subpages.
