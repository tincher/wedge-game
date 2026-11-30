# Practice Session Specification

## ADDED Requirements

### Requirement: Target and actual are visible separately in every state

In every state of the running session in which a shot is recorded or confirmed (`awaiting-result`, `confirming-countdown` and the display after saving), the last announced target distance SHALL stand as its own, permanently visible line above the big number: label „Ziel“, value and session unit, e.g. `Ziel 76 yd` (`.target-line`). The big number SHALL show exclusively the actual distance and carry its own label: „Ist“ in the input (`.display-label`), „Erkannte Distanz“ for a value recognised via voice and „Eingegebene Distanz“ for a manually confirmed value (existing `.confirm-label`). Target and actual MUST NOT be the same element.

The target line MUST remain visible unchanged on the first digit tap, on `⌫`, on `C`, when nudging with ±1/±5 and during the countdown. If the actual input is prefilled with the target, the app SHALL name this explicitly with `Ziel übernommen` as long as the value is unchanged; the first change of the value SHALL remove the hint. `C` SHALL clear the actual input (display `0`, „Weiter“ disabled) and MUST not restore the target. Both values SHALL be named separately for assistive technology: the target line with `aria-label` `Ziel-Distanz 76 yd`, the big number with `aria-label` `Ist-Distanz 80 yd` (current value and unit in each case). The target line MUST NOT lie in a live region, so that state changes do not read it out again.

#### Scenario: Target stays put while typing

- **WHEN** the session stands in `awaiting-result` with target 76 yd and the user types the digits 8 and 0
- **THEN** the target line still shows `Ziel 76 yd`, the big number shows `80`, its label is `Ist`, and the hint `Ziel übernommen` has disappeared

#### Scenario: Target stays put in the countdown

- **WHEN** the app has announced the target 76 yd and the user confirms the value 80 or it is recognised via voice
- **THEN** the `confirming-countdown` state shows the target line `Ziel 76 yd`, the big number `80` and the label `Erkannte Distanz` or `Eingegebene Distanz`

#### Scenario: Prefill is named

- **WHEN** the session opens in `awaiting-result` with the prefilled target 76 yd
- **THEN** the big number shows `76`, its label is `Ist`, `Ziel übernommen` stands below it, and the target line also shows `Ziel 76 yd`

#### Scenario: C clears only the actual input

- **WHEN** the user enters 118 and then taps `C`
- **THEN** the big number shows `0`, „Weiter“ is disabled, and the target line still shows `Ziel 114 yd`

#### Scenario: Screen reader separates target and actual

- **WHEN** a screen reader reads the display with target 76 yd and actual 80 yd
- **THEN** it names `Ziel-Distanz 76 yd` and `Ist-Distanz 80 yd` as separate values and not one unnamed number

### Requirement: Voice status is visible in the display block and above the fold

If voice input is enabled for the session, the voice status SHALL stand in every state within the display block directly below the big number (`.voice-status`), not at the bottom edge of the view and not after the primary action. It SHALL be set in 1rem, reach at least 7:1 contrast on the background, carry `role="status"` and `aria-live="polite"` and name the current state: `Hört zu …` during active recording, `Erkennt …`, `Modell wird geladen …`, `Fehler`; if voice is enabled but no recording is active, `Sprache bereit` SHALL stand there. With voice input disabled, the line MUST be omitted.

The status SHALL carry a second, not purely colour-based cue (`.voice-dot`, dot or ring) that pulses during active recording and does not animate with `prefers-reduced-motion: reduce`. Its height SHALL be reserved in every state, so that target line, big number and primary action do not jump when switching between `Hört zu …`, `Sprache bereit` and `Erkennt …`. At 375×667 and 320×568 the line MUST lie completely within the viewport without scrolling.

#### Scenario: Status stands below the number

- **WHEN** the test starts a session with enabled voice at 390×844
- **THEN** `.voice-status` lies below the big number and above the primary action, shows `Hört zu …` and carries `role="status"` as well as `aria-live="polite"`

#### Scenario: Status stays visible on small iPhones

- **WHEN** the test opens the session at 375×667 and at 320×568
- **THEN** `.voice-status` lies completely within the viewport (bottom edge ≤ viewport height) and is visible without scrolling

#### Scenario: State changes shift nothing

- **WHEN** the status changes from `Hört zu …` via `Erkennt …` back to `Hört zu …`
- **THEN** the vertical position of target line, big number and `.voice-status` stays the same within 1 px each

#### Scenario: Voice off and voice ready are distinguishable

- **WHEN** the test compares a session with disabled voice and one with enabled but idle recording
- **THEN** `.voice-status` is completely absent with disabled voice, and with enabled voice `Sprache bereit` stands there

#### Scenario: Dot is not a pure colour difference

- **WHEN** the test renders the session with `prefers-reduced-motion: reduce`
- **THEN** `.voice-dot` is present, and its computed animation is `none`; the state remains readable via the text

### Requirement: Every saved shot is judgeable and can be undone

After every automatically or manually saved shot, the app SHALL show a verdict for exactly this shot in the `.shot-feedback` block below the big number: for a hit `✓ Innerhalb · <deviation> <unit>` (at deviation 0: `✓ Innerhalb · genau`), otherwise `– <deviation> <unit> daneben`. The deviation is `|actual − target|` in the session unit, rounded commercially; the hit decision MUST follow the session threshold exactly (capability `session-tolerance`, no rounding of the decision). The verdict (`.shot-verdict`) SHALL be a `role="status"` live region.

Together with the verdict, a secondary action `Rückgängig` (`#undo-shot`, at least 44 px high, accessible name `Letzten Schlag rückgängig machen`) SHALL offer the last saved shot. In `awaiting-result` the verdict SHALL remain visible until the next shot is saved or the session is ended; it MUST NOT disappear after a fixed time. In the confirmation countdown and before the first saved shot, `#undo-shot` MUST not be visible.

A tap on `#undo-shot` SHALL delete exactly the last saved shot (also in the database), decrease the hit count in the header by one, remove the verdict and leave the session open on `#/session/<id>`. Afterwards the app SHALL show the target distance of the deleted shot as the target line again, offer the deleted actual distance as the prefilled input and announce this target again without drawing a new target. A new target is drawn only with the next save. After undoing, the shot MUST be missing in the summary, export and key figures.

#### Scenario: Hit is named

- **WHEN** a shot with target 80 yd and actual 78 yd is saved with an absolute threshold of 5 yd
- **THEN** `.shot-verdict` shows `✓ Innerhalb · 2 yd` and `#undo-shot` is visible

#### Scenario: Miss is named

- **WHEN** a shot with target 80 yd and actual 70 yd is saved with an absolute threshold of 5 yd
- **THEN** `.shot-verdict` shows `– 10 yd daneben` and `#undo-shot` is visible

#### Scenario: Verdict stays until the next shot

- **WHEN** the test waits 5 seconds after saving
- **THEN** `.shot-verdict` and `#undo-shot` are still visible; after saving the next shot the verdict names the new shot

#### Scenario: Undo removes exactly the last shot

- **WHEN** two shots are saved and the user taps `#undo-shot`
- **THEN** the header shows `1 Schläge`, the verdict is removed, the URL is still `#/session/<id>`, and only the first shot exists in IndexedDB

#### Scenario: Undo restores target and value

- **WHEN** a shot with target 76 yd and actual 80 yd is saved and `#undo-shot` is tapped afterwards
- **THEN** the target line shows `Ziel 76 yd` again, the big number shows `80` as prefill, and the next saved shot draws a new target

#### Scenario: No undo before the first shot or in the countdown

- **WHEN** the session stands before the first save or in `confirming-countdown`
- **THEN** `#undo-shot` does not exist, and no undo action is visible

#### Scenario: Undo affects the summary

- **WHEN** the user undoes the only saved shot and ends the session
- **THEN** the summary shows no shots, and the key figures count the session without this shot

### Requirement: Primary action remains reachable on small screens and with large text

In every state of the running session, the primary action („Weiter“ or „Bestätigen“) SHALL lie completely within the viewport and be at least 44 px high, also at 375×667, 320×568 and at 200 % root font size (32 px). It SHALL be anchored at the bottom edge above `env(safe-area-inset-bottom)`. The big number SHALL be capped against the viewport height, and the numpad SHALL receive a maximum height instead of a fixed aspect ratio; the content above the action may scroll without moving or covering the action. There MUST be no horizontal overflow (`document.documentElement.scrollWidth === clientWidth`). Target line and voice status SHALL stay visible without scrolling.

#### Scenario: 375×667 keeps the action in view

- **WHEN** the test opens the session at 375×667
- **THEN** `#submit-input` lies completely within the viewport (bottom edge ≤ 667), is at least 44 px high, and target line as well as `.voice-status` are visible without scrolling

#### Scenario: 320×568 keeps the action in view

- **WHEN** the test opens the session at 320×568
- **THEN** `#submit-input` lies completely within the viewport (bottom edge ≤ 568), is at least 44 px high, and there is no horizontal overflow

#### Scenario: 200 % text does not push the action away

- **WHEN** the test opens the session with a 32 px root font size at 390×844
- **THEN** `#submit-input` lies completely within the viewport, is at least 44 px high, and `scrollWidth` is not larger than `clientWidth`

#### Scenario: Countdown actions remain reachable

- **WHEN** the test opens the `confirming-countdown` at 320×568
- **THEN** `#confirm-shot` lies completely within the viewport and is at least 44 px high, and `#correct-shot` is reachable without scrolling while the target line remains visible
