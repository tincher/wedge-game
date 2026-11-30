# untrusted-content-rendering Specification

## Purpose
Secures every place where data from the local database or from the sync server reaches the user interface, so that stored text is never interpreted as markup or executable code.

## Requirements

### Requirement: Data values are rendered as text

The app SHALL render every value originating from IndexedDB or from the sync server as text and MUST not interpret it as markup. This applies to club names, session `clubName`, server URLs, error messages and all attribute values derived from them (`value`, `aria-label`, `data-id`, `title`). When building markup, the value SHALL be escaped; where no markup is needed, the element SHALL be created via DOM or `textContent` set. A name MUST remain visible unchanged and in full – escaping must not change the displayed text.

#### Scenario: Club name with markup is not executed

- **WHEN** a club carries the name `<img src=x onerror="window.__xss=1">` and the app starts
- **THEN** `window.__xss` stays undefined, no `img` element arises from the name, and the setup page renders normally

#### Scenario: Club name stays visible as a literal

- **WHEN** a club carries the name `<b>Eisen</b>` and setup, sessions list, session header or statistics are rendered
- **THEN** the name appears as the text `<b>Eisen</b>`, not as bold formatted „Eisen“

#### Scenario: An attribute value cannot leave the attribute

- **WHEN** a club name contains `" onfocus="window.__xss=2` and it is inserted into `aria-label` or `data-id`
- **THEN** `window.__xss` stays undefined and the attribute contains the full name as its value

#### Scenario: Start error message is text

- **WHEN** `initApp` rejects with an error message containing `<img src=x onerror="window.__xss=3">`
- **THEN** the message appears as text in the error paragraph and no markup is executed from it

### Requirement: Content Security Policy forbids inline code

The app SHALL deliver a Content Security Policy in the document that forbids
inline scripts and inline event handlers. The policy MUST carry `script-src
'self'` without `'unsafe-inline'`, set `object-src 'none'` and `base-uri
'self'`. `connect-src` MAY cover the user-configurable server URL without
opening script execution. The policy MUST be effective in development, preview
and in the built image.

`script-src` MUST also carry both `'wasm-unsafe-eval'` and `'unsafe-eval'`. The
Vosk recognizer runs as a Web Worker that `vosk-browser` creates from a `blob:`
URL; a blob worker inherits this document policy, and the vendored emscripten
worker calls `new Function`. Without `'unsafe-eval'` that worker fails with
`EvalError`, `createModel()` never settles and voice input is silently broken.

This document-level `'unsafe-eval'` is the chosen of two options and is a
deliberate, reversible trade-off, not an oversight: it is one directive in the
policy that already ships, and it needs no change to the vendored bundle. It
relaxes exactly one thing – code that is already running in the page could
evaluate generated strings. It MUST NOT be tightened back without moving the
recognizer worker same-origin under a policy of its own and proving the
opt-in real-model spec still green; `'self'` alone breaks voice input.
`'unsafe-inline'` MUST stay absent and `object-src` MUST stay `'none'`, so
stored or synced text still cannot become script; the render-boundary escaping
remains the primary defence.

A unit test that runs with `npm test` (`app/src/csp.test.js`) SHALL read
`app/index.html` and fail when either eval source disappears from `script-src`
(or when `'unsafe-inline'`/remote sources appear there), so the regression is
caught without the slow real-model run.

#### Scenario: Inline handler is blocked

- **WHEN** a test injects an `<img onerror>` payload into the page
- **THEN** the console reports a CSP violation and the handler does not run

#### Scenario: The recognizer worker starts under the committed policy

- **WHEN** `cd app && npm run test:e2e:voice-model` runs against the production
  build made from the committed `app/index.html` (no `dist/` patch)
- **THEN** the Vosk worker loads, the settings status reaches „Bereit“,
  `getUserMedia` is called, and a spoken „dreiundsiebzig“ becomes the confirm
  value 73

#### Scenario: A tightened policy is caught before it ships

- **WHEN** `'unsafe-eval'` (or `'wasm-unsafe-eval'`) is removed from
  `script-src` in `app/index.html` and `cd app && npm test` runs
- **THEN** `app/src/csp.test.js` fails and names the missing source

#### Scenario: Inline script stays forbidden

- **WHEN** `'unsafe-inline'` is added to `script-src`, or a remote/wildcard
  source appears there
- **THEN** `app/src/csp.test.js` fails

#### Scenario: A blocked recognizer is a visible error, not silence

- **WHEN** the effective policy still forbids the recognizer worker's generated
  code (e.g. a deployment that overrides the meta tag)
- **THEN** the app reports the actionable error within the bounded wait, never
  claims to listen, and manual entry keeps working

#### Scenario: Voice input stays functional

- **WHEN** a session runs with voice input enabled (real model or the
  deterministic mocks) under the committed policy
- **THEN** recording and recognition work as specified, without CSP errors on
  the voice path

#### Scenario: Sync stays functional

- **WHEN** the user configures a sync server URL and syncs
- **THEN** the CSP does not block the connection
