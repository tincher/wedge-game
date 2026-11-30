# Practice Session Specification

## ADDED Requirements

### Requirement: Target and actual are separately visible in every state

In every state of the running session in which a shot is captured or confirmed (`awaiting-result`, `confirming-countdown` and the display after saving), the last announced target distance SHALL stand as its own, permanently visible line above the large number: label „Ziel“, value and session unit, e.g. `Ziel 76 yd` (`.target-line`). The large number SHALL show exclusively the actual distance and carry its own label: „Ist“ in the input (`.display-label`), „Erkannte Distanz“ for a value recognized by voice and „Eingegebene Distanz“ for a manually confirmed value (existing `.confirm-label`). Target and actual MUST NOT be the same element.

The target line MUST stay visible unchanged on the first digit tap, on `⌫`, on `C`, when nudging with ±1/±5 and during the countdown. If the actual input is preselected with the target, the app SHALL explicitly name this with `Ziel übernommen` as long as the value is unchanged; the first change of the value SHALL remove the hint. `C` SHALL empty the actual input (display `0`, „Weiter“ blocked) and MUST not restore the target. Both values SHALL be named separately for assistive technology: the target line with `aria-label` `Ziel-Distanz 76 yd`, the large number with `aria-label` `Ist-Distanz 80 yd` (current value and unit each). The target line MUST NOT lie inside a live region, so that state changes do not read it again.

#### Scenario: Target stays put while typing

- **WHEN** the session stands in `awaiting-result` with target 76 yd and the user types the digits 8 and 0
- **THEN** the target line still shows `Ziel 76 yd`, the large number shows `80`, its label reads `Ist`, and the hint `Ziel übernommen` has disappeared

#### Scenario: Target stays put in the countdown

- **WHEN** the app has announced the target 76 yd and the user confirms the value 80 or it is recognized by voice
- **THEN** the `confirming-countdown` state shows the target line `Ziel 76 yd`, the large number `80` and the label `Erkannte Distanz` or `Eingegebene Distanz`

#### Scenario: Preselection is named

- **WHEN** the session opens in `awaiting-result` with the preselected target 76 yd
- **THEN** the large number shows `76`, its label reads `Ist`, `Ziel übernommen` stands below it, and the target line likewise shows `Ziel 76 yd`

#### Scenario: C empties only the actual input

- **WHEN** the user enters 118 and then taps `C`
- **THEN** the large number shows `0`, „Weiter“ is blocked, and the target line shows `Ziel 114 yd` unchanged

#### Scenario: Screen reader separates target and actual

- **WHEN** a screen reader reads the display with target 76 yd and actual 80 yd
- **THEN** it names `Ziel-Distanz 76 yd` and `Ist-Distanz 80 yd` as separate values and not one unnamed number

### Requirement: Voice status is visible in the display block and above the fold

If voice input is enabled for the session, the voice status SHALL stand in every state within the display block directly below the large number (`.voice-status`), not at the lower edge of the view and not after the primary action. It SHALL be set in 1rem, reach at least 7:1 contrast on the background, carry `role="status"` and `aria-live="polite"` and name the current state: `Hört zu …` during active capture, `Erkennt …`, `Modell wird geladen …`, `Fehler`; if voice is enabled but no capture is active, `Sprache bereit` SHALL stand there. With voice input disabled, the line MUST be dropped.

The status SHALL carry a second, not purely color-based cue (`.voice-dot`, dot or ring) that pulses during active capture and does not animate with `prefers-reduced-motion: reduce`. Its height SHALL be reserved in every state, so that target line, large number and primary action do not jump when switching between `Hört zu …`, `Sprache bereit` and `Erkennt …`. At 375×667 and 320×568 the line MUST lie fully within the viewport without scrolling.

#### Scenario: Status stands below the number

- **WHEN** the test starts a session with enabled voice at 390×844
- **THEN** `.voice-status` lies below the large number and above the primary action, shows `Hört zu …` and carries `role="status"` as well as `aria-live="polite"`

#### Scenario: Status stays visible on small iPhones

- **WHEN** the test opens the session at 375×667 and at 320×568
- **THEN** `.voice-status` lies fully within the viewport (lower edge ≤ viewport height) and is visible without scrolling

#### Scenario: State changes shift nothing

- **WHEN** the status changes from `Hört zu …` via `Erkennt …` back to `Hört zu …`
- **THEN** the vertical position of target line, large number and `.voice-status` stays the same within 1 px each

#### Scenario: Voice off and voice ready are distinguishable

- **WHEN** the test compares a session with disabled voice and one with enabled but idle capture
- **THEN** `.voice-status` is missing entirely with disabled voice, and with enabled voice `Sprache bereit` stands there

#### Scenario: Dot is not a purely color difference

- **WHEN** the test renders the session with `prefers-reduced-motion: reduce`
- **THEN** `.voice-dot` is present and its computed animation is `none`; the state stays legible via the text

### Requirement: Every stored shot is assessable and can be undone

After every automatically or manually stored shot, the app SHALL show a verdict for exactly this shot in the `.shot-feedback` block below the large number: on a hit `✓ Innerhalb · <Abweichung> <Einheit>` (at deviation 0: `✓ Innerhalb · genau`), otherwise `– <Abweichung> <Einheit> daneben`. The deviation is `|Ist − Ziel|` in the session unit, rounded commercially; the hit decision MUST follow exactly the session threshold (capability `session-tolerance`, no rounding of the decision). The verdict (`.shot-verdict`) SHALL be a `role="status"` live region.

Together with the verdict, a secondary action `Rückgängig` (`#undo-shot`, at least 44 px high, accessible name `Letzten Schlag rückgängig machen`) SHALL offer the last stored shot. In `awaiting-result`, the verdict SHALL stay visible until the next shot is stored or the session is ended; it MUST NOT disappear after a fixed time. In the confirmation countdown as well as before the first stored shot, `#undo-shot` MUST not be visible.

A tap on `#undo-shot` SHALL delete exactly the last stored shot (also in the database), decrease the hit count in the header by one, remove the verdict and leave the session open at `#/session/<id>`. Afterwards the app SHALL show the target distance of the deleted shot as the target line again, offer the deleted actual distance as the preselected input and announce this target again without drawing a new target. A new target is only drawn with the next save. After undoing, the shot MUST be missing from the summary, the export and the key figures.

#### Scenario: A hit is named

- **WHEN** a shot with target 80 yd and actual 78 yd is stored with an absolute threshold of 5 yd
- **THEN** `.shot-verdict` shows `✓ Innerhalb · 2 yd` and `#undo-shot` is visible

#### Scenario: A miss is named

- **WHEN** a shot with target 80 yd and actual 70 yd is stored with an absolute threshold of 5 yd
- **THEN** `.shot-verdict` shows `– 10 yd daneben` and `#undo-shot` is visible

#### Scenario: Verdict stays until the next shot

- **WHEN** the test waits 5 seconds after saving
- **THEN** `.shot-verdict` and `#undo-shot` are still visible; after storing the next shot, the verdict names the new shot

#### Scenario: Undo removes exactly the last shot

- **WHEN** two shots are stored and the user taps `#undo-shot`
- **THEN** the header shows `1 Schläge`, the verdict is removed, the URL is still `#/session/<id>`, and only the first shot still exists in IndexedDB

#### Scenario: Undo restores target and value

- **WHEN** a shot with target 76 yd and actual 80 yd is stored and `#undo-shot` is then tapped
- **THEN** the target line shows `Ziel 76 yd` again, the large number shows the preselected `80`, and the next stored shot draws a new target

#### Scenario: No undo before the first shot or in the countdown

- **WHEN** the session stands before the first save or in the `confirming-countdown`
- **THEN** `#undo-shot` does not exist, and no undo action is visible

#### Scenario: Undo affects the summary

- **WHEN** the user undoes the only stored shot and ends the session
- **THEN** the summary shows no shots, and the key figures count the session without this shot

### Requirement: Primary action stays reachable on small screens and with large text

In every state of the running session, the primary action („Weiter“ or „Bestätigen“) SHALL lie fully within the viewport and be at least 44 px high, also at 375×667, 320×568 and at 200 % root font size (32 px). It SHALL be anchored at the lower edge above `env(safe-area-inset-bottom)`. The large number SHALL be capped against the viewport height, and the numpad SHALL receive a maximum height instead of a fixed aspect ratio; the content above the action may scroll without shifting or covering the action. There MUST be no horizontal overflow (`document.documentElement.scrollWidth === clientWidth`). Target line and voice status SHALL stay visible without scrolling.

#### Scenario: 375×667 keeps the action in view

- **WHEN** the test opens the session at 375×667
- **THEN** `#submit-input` lies fully within the viewport (lower edge ≤ 667), is at least 44 px high, and target line as well as `.voice-status` are visible without scrolling

#### Scenario: 320×568 keeps the action in view

- **WHEN** the test opens the session at 320×568
- **THEN** `#submit-input` lies fully within the viewport (lower edge ≤ 568), is at least 44 px high, and there is no horizontal overflow

#### Scenario: 200 % text does not displace the action

- **WHEN** the test opens the session with a 32 px root font size at 390×844
- **THEN** `#submit-input` lies fully within the viewport, is at least 44 px high, and `scrollWidth` is not greater than `clientWidth`

#### Scenario: Countdown actions stay reachable

- **WHEN** the test opens the `confirming-countdown` at 320×568
- **THEN** `#confirm-shot` lies fully within the viewport and is at least 44 px high, and `#correct-shot` is reachable without scrolling while the target line stays visible
