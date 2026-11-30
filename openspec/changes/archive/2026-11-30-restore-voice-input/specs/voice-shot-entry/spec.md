# voice-shot-entry delta

## ADDED Requirements

### Requirement: A speech start that cannot finish becomes a visible, actionable error

The app SHALL bound the wait for the speech recognizer worker becoming ready
(about 20 s) instead of waiting indefinitely. When the worker, the model or the
microphone cannot start within that bound, the app MUST leave the loading state
and report an error in both the settings voice status and the running session
(error banner). The message SHALL be written for the user: it names what
happened, what the user can do (reload or update the app) and that manual entry
via the numpad keeps working. It MUST NOT be a raw stack trace or expose policy
internals. The app MUST NOT claim to listen while the recorder is not running.

#### Scenario: Dead recognizer worker surfaces in the settings

- **WHEN** the recognizer worker never answers (e.g. blocked by the effective
  Content Security Policy) and voice input is enabled
- **THEN** within the bounded wait the voice status reads `Fehler: …` with the
  actionable text instead of `Wird geladen …` forever, and the entry names the
  reload/update step and the numpad alternative

#### Scenario: Dead recognizer worker surfaces in the session

- **WHEN** a session with voice enabled starts and the recognizer cannot start
- **THEN** an error banner with the same actionable text appears, the voice line
  does not read „Hört zu …“, and the numpad stays fully usable

#### Scenario: Message contains no implementation detail

- **WHEN** the bounded failure is rendered
- **THEN** the text contains neither a stack trace nor `EvalError`,
  `unsafe-eval` or `Content Security Policy`

### Requirement: The voice state reflects reality

The running session SHALL show a starting state („Sprache wird gestartet …“)
while the speech runtime, the model and the microphone permission are being
prepared, and SHALL show the listening state („Hört zu …“) only after the
recorder is actually running. A failed or denied start MUST not leave the
session claiming to listen.

#### Scenario: Waiting for the microphone is not listening

- **WHEN** a session starts with voice enabled and `getUserMedia` has not
  resolved yet
- **THEN** the voice line reads „Sprache wird gestartet …“ without the listening
  marker, and it switches to „Hört zu …“ only after the recorder starts

#### Scenario: Denied microphone never claims to listen

- **WHEN** `getUserMedia` rejects or the recorder cannot be created
- **THEN** the session shows the error state and never shows „Hört zu …“

#### Scenario: Listening after a recorder restart

- **WHEN** iOS interrupts the recorder and the capture restarts successfully
- **THEN** the session returns to the listening state only once the new recorder
  runs

### Requirement: Partial transcripts arrive with the worker's event shape

The streaming bridge SHALL consume partial transcripts from the recognizer's
`partialresult` event, the name the Vosk worker actually emits, and SHALL ignore
the legacy `partial` shape. The unit test SHALL assert the real wire shape, so a
rename in the bridge cannot silently drop partials again.

#### Scenario: Partial transcript reaches the session

- **WHEN** the worker emits `{ event: 'partialresult', result: { partial:
  'dreiund' } }` during an utterance
- **THEN** the streaming bridge forwards it and the session keeps its listening
  state; the final `result` still confirms the shot

#### Scenario: Wrong legacy shape is rejected

- **WHEN** a recognizer emits `{ event: 'partial', result: { partial: '…' } }`
- **THEN** the bridge does not forward it, and the unit test fails if the real
  shape stops being forwarded
