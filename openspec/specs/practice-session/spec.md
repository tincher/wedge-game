# Practice Session Specification

## Purpose

Guides the user through a practice unit: choose club, range and mode, receive the target distance via voice announcement, capture the actual result, correct it if needed and end the session – fully offline.

## Requirements

### Requirement: Session setup

On opening the app, the user SHALL see a pre-shot card that summarizes the starting session at a glance: club, active range in the display unit as a display number, mode carry or total and the tolerance. The card SHALL carry exactly one primary action at the bottom end of the column that starts the session; it MUST be reachable without scrolling as long as the card is fully visible, and SHALL respect `env(safe-area-inset-bottom)`.

The card SHALL be prefilled with club, mode and tolerance of the last completed session and visibly state this origin (e.g. „Wie letzte Session“). The range SHALL always be the selected club's current stored range, so a club change saved in the settings is never shadowed by the last session's snapshot. If no completed session exists, the last used club SHALL be prefilled, alternatively the first configured club, each with its stored range and the mode carry. A tap on the primary action SHALL start the displayed session, without a further confirmation step.

Club, range, mode and tolerance SHALL be reachable via named change paths („Schläger ändern“, „Range anpassen“, segment selection, „Toleranz ändern“). The range fields SHALL be visible only after opening „Range anpassen“ and be prefilled with the range of the selected club; a changed range SHALL be marked as „angepasst“, be returnable to the stored club range with „zurücksetzen“ and be explicitly labeled as valid only for this session. The tolerance SHALL appear as a read-only row with value and unit; its fields (mode and value) are shown only via „ändern“.

The tolerance is prefilled from the settings; an absolute value is taken over for the session exactly into the display unit (converted for a stored session with a deviating unit) and shown with at most one decimal place, so that the displayed number corresponds to the stored session value. A change of the tolerance mode SHALL explicitly convert the value or clear the field; it MUST not silently give the digit a new meaning. The session SHALL store tolerance mode, value and unit permanently with itself; after start they are immutable. A subsequent adjustment of the tolerance in the session summary is not intended.

On start, the primary action SHALL switch into a visible start state (disabled, `aria-busy`, label „Startet …“) until the session is created and the first target distance has been announced. A second tap during this MUST not create a second session.

#### Scenario: Start a session with default values

- **WHEN** the user opens the setup and taps the primary action without changes
- **THEN** the session starts with the prefilled range, the mode carry and the tolerance configured in the settings

#### Scenario: One-tap start with the club of the last session

- **WHEN** a completed session with club „Eisen 7“, range 130–145 yd, mode carry and tolerance 5 yd exists, the club still stores 130–145 yd, and the user opens the setup
- **THEN** the card shows „Eisen 7“, „130–145 yd“, „Carry“, „Toleranz ±5 yd“ and „Wie letzte Session“, and a tap on „Session starten“ starts exactly this session

#### Scenario: A saved club range wins over the last session

- **WHEN** a completed session used club „Eisen 7“ with range 130–145 yd, and the user changes the club to 130–165 yd in the settings and saves
- **THEN** the card shows „130–165 yd“ and the next session stores 130–165 yd

#### Scenario: First start without history

- **WHEN** no club is configured
- **THEN** the card shows no disabled session action, but the primary action „Ersten Schläger anlegen“, which opens `#/einstellungen/schlaeger`, as well as a sentence naming the reason

#### Scenario: Prefill without a completed session

- **WHEN** clubs are configured, but no completed session exists
- **THEN** the first configured club with its stored range and the mode carry is prefilled, and the card states no origin „Wie letzte Session“

#### Scenario: Adjust the range only for this session

- **WHEN** the user opens „Range anpassen“, changes min/max and starts the session
- **THEN** the session uses the adjusted range, the card shows „angepasst · zurücksetzen“, and the stored club configuration stays unchanged

#### Scenario: Reset the adjusted range

- **WHEN** the user returns an adjusted range via „zurücksetzen“
- **THEN** min/max and card again show the stored range of the club, and „angepasst“ disappears

#### Scenario: Adjust the threshold only for this session

- **WHEN** the user opens „Toleranz ändern“, changes mode or value and starts the session
- **THEN** the session uses the adjusted tolerance, without changing the stored settings

#### Scenario: Displayed tolerance default corresponds to the stored value

- **WHEN** the settings store an absolute threshold of 5 in the display unit yards and the display unit is yards
- **THEN** the tolerance row shows `5 yd`, and the started session stores exactly this value; no conversion takes place

#### Scenario: Mode change does not reinterpret the value

- **WHEN** the tolerance is absolute 5 yd and the user changes the mode to percentage
- **THEN** the value is explicitly converted or the field cleared, and the digit 5 does not appear unchanged as „5 %“

#### Scenario: Threshold becomes part of the session

- **WHEN** a session is started with an adjusted tolerance and opened again later
- **THEN** the tolerance chosen at start (mode, value, unit) is stored unchanged with the session

#### Scenario: Absolute threshold follows the session unit

- **WHEN** the default is 5 in the display unit yards and a session is started in the unit yards
- **THEN** the absolute tolerance is stored as 5 yd (no conversion); if a stored session carries another unit, its value is still converted exactly into the session unit

#### Scenario: Start is protected against double tap

- **WHEN** the user taps „Session starten“ while the target announcement is still running
- **THEN** the action is disabled and marked with `aria-busy`, and exactly one session arises

### Requirement: Target selection and announcement

The app SHALL draw the target distance uniformly at random (uniform random) as an integer from the active range, provided no adaptive model is active (cf. capability `model-guided-targets`). The announcement happens via speech output (TTS) in German and additionally visually.

#### Scenario: Target distance lies in the range

- **WHEN** the app announces a target distance from the range 60–110
- **THEN** the announced number lies between 60 and 110 (inclusive) and is shown visually and announced via TTS

#### Scenario: TTS not available

- **WHEN** the speech output fails on the device or is not available
- **THEN** the app still shows the target distance visually and the play flow stays fully usable

### Requirement: Result capture with confirmation

The app SHALL enable entering the actual distance via a numeric input. In addition, the app SHALL continuously listen for spoken distances during the entire session. After recognizing a value or after a manual entry, the app waits 5 seconds for a correction; on silence, the shot is stored automatically with target distance, actual distance, unit, mode and timestamp.

#### Scenario: Confirming input stores the shot

- **WHEN** the app announces the target 80, the user says "dreiundsiebzig" and stays silent for 5 seconds
- **THEN** the shot is stored with target distance 80 and actual distance 73

#### Scenario: Correcting input discards the draft

- **WHEN** the app announced the value 73 and the user taps "Korrigieren" during the correction phase
- **THEN** the current draft is discarded and a new input is possible

#### Scenario: Manual input stores the shot

- **WHEN** the user enters 73 via the numpad in the result step and no further input follows for 5 seconds
- **THEN** the shot is stored with actual distance 73

#### Scenario: No auto-save before 5 seconds

- **WHEN** the app announced the value 73 and 3 seconds pass without further input
- **THEN** the shot is not stored yet; it is stored only after the full 5-second correction phase

### Requirement: Continuous play flow

After storing a shot, the app SHALL immediately announce the next target distance and continue speech recognition, without club, range or mode having to be chosen again or a button pressed.

#### Scenario: Next shot in the same session

- **WHEN** a shot was stored by auto-confirmation
- **THEN** the app announces a new target distance and the microphone stays active

### Requirement: Automatic switch into input mode

After announcing a target distance, the app SHALL automatically switch into the result capture mode and activate speech recognition. The "Eingeben" button remains visible as a manual alternative.

#### Scenario: Target announcement activates input mode

- **WHEN** the app announced a new target distance
- **THEN** speech recognition is active and the user can speak a distance immediately

#### Scenario: Manual input via the "Eingeben" button

- **WHEN** the user taps the "Eingeben" button after a target announcement
- **THEN** the app shows the numpad and speech recognition runs in parallel

### Requirement: End the session at any time via button

The app SHALL offer a „Beenden“ button in every state of the running session, via which the user can conclude the session. The button SHALL stand in the session header on the right as a secondary action with at least 44 px hit area and MUST NOT lie in the lower action block of the shot loop, so that a tap on the primary action („Weiter“, „Bestätigen“) cannot end the session. The hit count SHALL stay visible in the header. When ending, the running recording is stopped.

#### Scenario: End during speech recognition

- **WHEN** the user taps „Beenden“ during the correction phase
- **THEN** the current draft is discarded, the recording stopped and the session ended

#### Scenario: End in input mode

- **WHEN** the session is in input mode (`awaiting-result`)
- **THEN** `#end-session` stands in the header at the top right, „Weiter“ is the primary action at the bottom end, and „Beenden“ is not part of the lower action block

#### Scenario: A slip on the primary action ends nothing

- **WHEN** the user taps the primary action „Weiter“ in input mode
- **THEN** the session switches into the confirmation countdown and stays open

#### Scenario: End in the countdown

- **WHEN** the user taps „Beenden“ in the header during the confirmation countdown
- **THEN** the session is ended and the summary shown

#### Scenario: Header action is large enough

- **WHEN** the test opens the running session at 390×844
- **THEN** `#end-session` is at least 44 px high, lies fully in the header and is separated from the lower action block

### Requirement: End session

The app SHALL enable ending the running session and store the end time in doing so. After ending, the summary according to capability `session-stats` is shown.

#### Scenario: End the session properly

- **WHEN** the user chooses "Session beenden"
- **THEN** the session is concluded with an end time and the session statistics shown

### Requirement: Orphaned sessions are closed after 24 hours

At startup and before every load of the sessions overview, the app SHALL close every session without `endedAt` whose last activity lies more than 24 hours back. Last activity is the latest `createdAt` of its shots, alternatively `startedAt`. `endedAt` SHALL be exactly this timestamp, not the time of the app start, so that the history shows the actual period. Younger open sessions SHALL stay unchanged and be continuable via reload or deep link. The closing MUST happen locally without a network and treat the session like a regularly ended one: `syncStatus` becomes `pending`, statistics, export and key figures behave unchanged. Sessions without a usable timestamp SHALL stay untouched; shots without a valid `createdAt` are ignored. A deep link to `#/session/<id>` of a session closed this way SHALL redirect to its summary.

#### Scenario: Old session is closed at the time of the last activity

- **WHEN** an open session has had no shot for 25 hours and the app starts
- **THEN** `endedAt` is set to the time of the last shot, the session counts as completed and appears in the sessions list like a regularly ended session

#### Scenario: Old session without shots uses the start time

- **WHEN** an open session without shots was started 25 hours ago
- **THEN** `endedAt` is set to `startedAt` and the session is kept as an empty completed session

#### Scenario: Young open session stays open

- **WHEN** an open session had its last activity 23 hours ago
- **THEN** `endedAt` stays empty, the session does not count in the history key figures and a reload or deep link continues it

#### Scenario: Invalid timestamps stay untouched

- **WHEN** an open session has neither a valid `startedAt` nor a shot with a valid `createdAt`
- **THEN** it stays open and is not closed automatically

#### Scenario: Closing works offline

- **WHEN** the app starts in airplane mode and an orphaned session exists
- **THEN** it is closed locally, and the next sync transfers it with `endedAt` set

#### Scenario: Closed session is no longer continuable

- **WHEN** the test opens `#/session/<id>` of an automatically closed session
- **THEN** the app shows `#/statistik/<id>` instead of a running session

### Requirement: Complete offline operation

The entire play flow (setup, announcement, capture, end) MUST work without a network connection once the app has been loaded once and cached by the service worker. For iOS/Safari, a secure context (HTTPS) is required for this, so that the service worker is registered at all. The service worker SHALL be registered with `updateViaCache: 'none'`, so that iOS does not take `sw.js` from the HTTP cache on update checks.

#### Scenario: Playing in airplane mode

- **WHEN** the device is in airplane mode and the user plays through a complete session
- **THEN** all shots are stored locally and no function is restricted

#### Scenario: iOS requires HTTPS for the service worker

- **WHEN** the app is opened on an iPhone via HTTP (not localhost)
- **THEN** Safari registers no service worker and offline operation is not available

### Requirement: Cold start of the home screen PWA in airplane mode after restart

The app shell (HTML, JS bundle, CSS, manifest, icons) MUST be loaded fully from the service worker precache on a cold start of the installed iPhone PWA – also when the app was previously removed from the task manager, the device was restarted and no network connection exists. For this, the service worker SHALL be delivered as a single file free of importScripts (iOS does not reliably cache importScripts in PWAs), and the start URL (`/`) SHALL be explicitly contained in the precache list.

#### Scenario: Airplane mode after app kill and device restart

- **WHEN** the PWA was loaded once and cached by the service worker, the app was then fully closed and the iPhone restarted, and the device is subsequently in airplane mode
- **THEN** the app loads the app shell from the precache when opened via the home screen and the play flow is fully usable

#### Scenario: Service worker file without external imports

- **WHEN** `dist/sw.js` is inspected after the build
- **THEN** the file contains no `importScripts` and loads the Workbox runtime inline (`inlineWorkboxRuntime: true`)

#### Scenario: Start URL in the precache

- **WHEN** the generated service worker contains the precache list
- **THEN** both `index.html` and `/` (the `start_url` from the manifest) are present as precache entries

### Requirement: Setup state is accessible for assistive technology

The card SHALL programmatically link its units with the associated fields (range unit with min/max, tolerance unit with the tolerance value), so that screen readers read „Min, 120 Yards“ instead of „Min“. The read-only tolerance row SHALL be available as text with an accessible name, and „ändern“ SHALL be a named button that shows the fields and sets focus into the first field. The segment selection for carry/total SHALL appear as a radio group with an accessible group name and exactly one selected state, and every option SHALL have a hit area of at least 44 px height.

#### Scenario: Units are read along

- **WHEN** a screen reader reads the setup with display unit yards
- **THEN** it names the range fields with the unit yards and the tolerance value with its unit

#### Scenario: Segment selection is operable

- **WHEN** the user operates the carry/total selection via keyboard or screen reader
- **THEN** exactly one option is selected, the group carries the name „Modus“, and every option is at least 44 px high

### Requirement: Target and actual are separately visible in every state

In every state of the running session in which a shot is captured or confirmed (`awaiting-result`, `confirming-countdown` and the display after storing), the last announced target distance SHALL stand as its own, permanently visible row above the large number: label „Ziel“, value and session unit, e.g. `Ziel 76 yd` (`.target-line`). The large number SHALL show exclusively the actual distance and carry its own label: „Ist“ in the input (`.display-label`), „Erkannte Distanz“ for a value recognized via voice and „Eingegebene Distanz“ for a manually confirmed value (existing `.confirm-label`). Target and actual MUST NOT be the same element.

The target row MUST stay visible unchanged on the first digit tap, on `⌫`, on `C`, when nudging with ±1/±5 and during the countdown. If the actual input is prefilled with the target, the app SHALL explicitly name this with `Ziel übernommen` as long as the value is unchanged; the first change of the value SHALL remove the hint. `C` SHALL clear the actual input (display `0`, „Weiter“ locked) and MUST not restore the target. Both values SHALL be named separately for assistive technology: the target row with `aria-label` `Ziel-Distanz 76 yd`, the large number with `aria-label` `Ist-Distanz 80 yd` (current value and unit each). The target row MUST NOT lie in a live region, so that state changes do not read it out again.

#### Scenario: Target stays while typing

- **WHEN** the session stands with target 76 yd in `awaiting-result` and the user taps the digits 8 and 0
- **THEN** the target row still shows `Ziel 76 yd`, the large number shows `80`, its label reads `Ist`, and the hint `Ziel übernommen` has disappeared

#### Scenario: Target stays in the countdown

- **WHEN** the app announced the target 76 yd and the user confirms the value 80 or recognizes it via voice
- **THEN** the `confirming-countdown` state shows the target row `Ziel 76 yd`, the large number `80` and the label `Erkannte Distanz` or `Eingegebene Distanz`

#### Scenario: Prefill is named

- **WHEN** the session opens in `awaiting-result` with the prefilled target 76 yd
- **THEN** the large number shows `76`, its label reads `Ist`, below it reads `Ziel übernommen`, and the target row likewise shows `Ziel 76 yd`

#### Scenario: C clears only the actual input

- **WHEN** the user enters 118 and then taps `C`
- **THEN** the large number shows `0`, „Weiter“ is locked, and the target row still shows `Ziel 114 yd`

#### Scenario: Screen reader separates target and actual

- **WHEN** a screen reader reads the display with target 76 yd and actual 80 yd
- **THEN** it names `Ziel-Distanz 76 yd` and `Ist-Distanz 80 yd` as separate values and not one unnamed number

### Requirement: Voice status is visible in the display block and above the fold

If voice input is enabled for the session, the voice status SHALL stand in every state within the display block directly below the large number (`.voice-status`), not at the bottom edge of the view and not after the primary action. It SHALL be set in 1rem, reach at least 7:1 contrast on the background, carry `role="status"` and `aria-live="polite"` and name the current state: `Hört zu …` with active recording, `Erkennt …`, `Modell wird geladen …`, `Fehler`; if voice is enabled but no recording is active, `Sprache bereit` SHALL stand. With voice input disabled, the row MUST be omitted.

The status SHALL carry a second, not purely color-based hint (`.voice-dot`, dot or ring), which pulses with active recording and does not animate with `prefers-reduced-motion: reduce`. Its height SHALL be reserved in every state, so that target row, large number and primary action do not jump when switching between `Hört zu …`, `Sprache bereit` and `Erkennt …`. The row MUST lie fully within the viewport without scrolling at 375×667 and 320×568.

#### Scenario: Status stands below the number

- **WHEN** the test starts a session with voice enabled at 390×844
- **THEN** `.voice-status` lies below the large number and above the primary action, shows `Hört zu …` and carries `role="status"` as well as `aria-live="polite"`

#### Scenario: Status stays visible on small iPhones

- **WHEN** the test opens the session at 375×667 and at 320×568
- **THEN** `.voice-status` lies fully within the viewport (bottom edge ≤ viewport height) and is visible without scrolling

#### Scenario: State changes shift nothing

- **WHEN** the status switches from `Hört zu …` via `Erkennt …` back to `Hört zu …`
- **THEN** the vertical position of target row, large number and `.voice-status` stays the same within 1 px each

#### Scenario: Voice off and voice ready are distinguishable

- **WHEN** the test compares a session with voice disabled and one with voice enabled but idle recording
- **THEN** `.voice-status` is fully missing with voice disabled, and with voice enabled `Sprache bereit` stands

#### Scenario: Dot is not a pure color difference

- **WHEN** the test renders the session with `prefers-reduced-motion: reduce`
- **THEN** `.voice-dot` is present, and its computed animation is `none`; the state stays readable via the text

### Requirement: Every stored shot is assessable and undoable

After every automatically or manually stored shot, the app SHALL show in the `.shot-feedback` block below the large number a verdict for exactly this shot: on a hit `✓ Innerhalb · <Abweichung> <Einheit>` (with deviation 0: `✓ Innerhalb · genau`), otherwise `– <Abweichung> <Einheit> daneben`. The deviation is `|Ist − Ziel|` in the session unit, rounded half up; the hit decision MUST follow the session threshold exactly (capability `session-tolerance`, no rounding of the decision). The verdict (`.shot-verdict`) SHALL be a `role="status"` live region.

Together with the verdict, a secondary action `Rückgängig` (`#undo-shot`, at least 44 px high, accessible name `Letzten Schlag rückgängig machen`) SHALL offer the last stored shot. In `awaiting-result`, the verdict SHALL stay visible until the next shot is stored or the session ended; it MUST NOT disappear after a fixed time. In the confirmation countdown as well as before the first stored shot, `#undo-shot` MUST not be visible.

A tap on `#undo-shot` SHALL delete exactly the last stored shot (also in the database), decrease the hit count in the header by one, remove the verdict and leave the session open on `#/session/<id>`. Afterwards, the app SHALL again show the target distance of the deleted shot as the target row, offer the deleted actual distance as the prefilled input and announce this target again, without drawing a new target. A new target is drawn only with the next storing. After undoing, the shot MUST be missing in summary, export and key figures.

#### Scenario: A hit is named

- **WHEN** a shot with target 80 yd and actual 78 yd is stored with an absolute threshold of 5 yd
- **THEN** `.shot-verdict` shows `✓ Innerhalb · 2 yd` and `#undo-shot` is visible

#### Scenario: A miss is named

- **WHEN** a shot with target 80 yd and actual 70 yd is stored with an absolute threshold of 5 yd
- **THEN** `.shot-verdict` shows `– 10 yd daneben` and `#undo-shot` is visible

#### Scenario: Verdict stays until the next shot

- **WHEN** the test waits 5 seconds after storing
- **THEN** `.shot-verdict` and `#undo-shot` are still visible; after storing the next shot, the verdict names the new shot

#### Scenario: Undo removes exactly the last shot

- **WHEN** two shots are stored and the user taps `#undo-shot`
- **THEN** the header shows `1 Schläge`, the verdict is removed, the URL is still `#/session/<id>`, and only the first shot exists in IndexedDB

#### Scenario: Undo restores target and value

- **WHEN** a shot with target 76 yd and actual 80 yd is stored and `#undo-shot` is tapped afterwards
- **THEN** the target row again shows `Ziel 76 yd`, the large number shows the prefilled `80`, and the next stored shot draws a new target

#### Scenario: No undo before the first shot or in the countdown

- **WHEN** the session stands before the first storing or in `confirming-countdown`
- **THEN** `#undo-shot` does not exist, and no undo action is visible

#### Scenario: Undo affects the summary

- **WHEN** the user undoes the only stored shot and ends the session
- **THEN** the summary shows no shots, and the key figures count the session without this shot

### Requirement: Primary action stays reachable on small screens and with large text

In every state of the running session, the primary action („Weiter“ or „Bestätigen“) SHALL lie fully within the viewport and be at least 44 px high, also at 375×667, 320×568 and at 200 % root font size (32 px). It SHALL be anchored at the bottom edge above `env(safe-area-inset-bottom)`. The large number SHALL be capped against the viewport height, and the numpad SHALL receive a maximum height instead of a fixed aspect ratio; the content above the action may scroll without shifting or covering the action. There MUST be no horizontal overflow (`document.documentElement.scrollWidth === clientWidth`). Target row and voice status SHALL stay visible without scrolling.

#### Scenario: 375×667 keeps the action in view

- **WHEN** the test opens the session at 375×667
- **THEN** `#submit-input` lies fully within the viewport (bottom edge ≤ 667), is at least 44 px high, and target row as well as `.voice-status` are visible without scrolling

#### Scenario: 320×568 keeps the action in view

- **WHEN** the test opens the session at 320×568
- **THEN** `#submit-input` lies fully within the viewport (bottom edge ≤ 568), is at least 44 px high, and there is no horizontal overflow

#### Scenario: 200 % text does not displace the action

- **WHEN** the test opens the session with 32 px root font size at 390×844
- **THEN** `#submit-input` lies fully within the viewport, is at least 44 px high, and `scrollWidth` is not larger than `clientWidth`

#### Scenario: Countdown actions stay reachable

- **WHEN** the test opens the `confirming-countdown` at 320×568
- **THEN** `#confirm-shot` lies fully within the viewport and is at least 44 px high, and `#correct-shot` is reachable without scrolling, while the target row stays visible

### Requirement: Valid input before the start up to 450

The card SHALL validate min/max and tolerance before the start and show errors inline at the affected row with `aria-invalid`, focus in the field, and a locked primary action until fixed. `window.alert` MUST NOT be used. Min/Max MUST be integers with `Min < Max` and > 0; with voice input active the range MUST lie within 1–450, otherwise 1–999. Tolerance and decimal comma rules stay unchanged; a locked action's reason SHALL be linked via `aria-describedby`.

#### Scenario: Invalid range shows an inline error

- **WHEN** the user enters min 200 and max 150 and taps „Session starten“
- **THEN** an error text appears below the range row, both fields are marked as invalid, focus stands in the affected field, and no session starts

#### Scenario: Range up to 450 with active voice is accepted

- **WHEN** voice input is active and the user enters min 100 and max 450
- **THEN** the hint names 1 to 450, the start is not blocked, and the session stores rangeMax 450

#### Scenario: Range above 450 with active voice

- **WHEN** voice input is active and the user enters max 500
- **THEN** the card shows an error naming the upper bound 450, and the start stays locked

#### Scenario: Decimal comma is not silently removed

- **WHEN** the user enters „12,5“ in the percentage tolerance field
- **THEN** the value is taken over as 12.5 or rejected with an inline error, never stored as 125
