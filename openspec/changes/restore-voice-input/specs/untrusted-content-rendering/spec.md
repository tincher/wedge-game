# untrusted-content-rendering delta

## MODIFIED Requirements

### Requirement: Content Security Policy forbids inline code

The app SHALL deliver a Content Security Policy in the document that forbids
inline scripts and inline event handlers. The policy MUST carry `script-src
'self'` without `'unsafe-inline'`, set `object-src 'none'` and `base-uri
'self'`. `connect-src` MAY cover the user-configurable server URL without
opening script execution. The policy MUST be effective in development, preview
and in the built image.

The policy MUST also permit the local speech recognizer to execute. The Vosk
WASM recognizer runs generated JavaScript inside a dedicated worker; depending
on how that worker is hosted, the effective policy is either this document
policy (a `blob:` worker inherits it, which requires `'unsafe-eval'` next to
`'wasm-unsafe-eval'` in `script-src`) or a policy of its own (a same-origin
worker). The requirement is the outcome, not one directive: the effective policy
MUST allow the recognizer worker to start, and the narrowest hosting that makes
that possible is preferred. The policy MUST NOT claim that voice input is
unaffected while the recognizer cannot start; if it cannot start, the app MUST
report the failure as an actionable error and manual entry MUST stay available.
Sync and offline operation stay unaffected by the policy.

#### Scenario: Inline handler is blocked

- **WHEN** a test injects an `<img onerror>` payload into the page
- **THEN** the console reports a CSP violation and the handler does not run

#### Scenario: The recognizer worker starts under the effective policy

- **WHEN** the opt-in real-model spec runs the production build with a policy
  that permits the recognizer worker
- **THEN** the Vosk worker loads, `getUserMedia` is called, and a spoken
  „dreiundsiebzig“ becomes the confirm value 73

#### Scenario: Voice input stays functional

- **WHEN** the effective policy permits the recognizer worker and a session
  runs with voice input enabled (real model or the deterministic mocks)
- **THEN** recording and recognition work as specified, without CSP errors on
  the voice path

#### Scenario: A blocked recognizer is a visible error, not silence

- **WHEN** the effective policy forbids the recognizer worker's generated code
- **THEN** the app reports the actionable error within the bounded wait, never
  claims to listen, and manual entry keeps working

#### Scenario: Sync stays functional

- **WHEN** the user configures a sync server URL and syncs
- **THEN** the CSP does not block the connection
