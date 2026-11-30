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

The app SHALL deliver a Content Security Policy in the document that forbids inline scripts and inline event handlers. The policy MUST carry `script-src 'self'` without `'unsafe-inline'`, set `object-src 'none'` and `base-uri 'self'` and narrowly limit the exceptions needed for local speech recognition (`'wasm-unsafe-eval'`, `worker-src` with `blob:`). `connect-src` MAY cover the user-configurable server URL without opening script execution. The policy MUST be effective in development, preview and in the built image and MUST leave voice input, sync and offline operation unchanged.

#### Scenario: Inline handler is blocked

- **WHEN** a test injects an `<img onerror>` payload into the page
- **THEN** the console reports a CSP violation and the handler does not run

#### Scenario: Voice input stays functional

- **WHEN** the E2E suite starts a session with voice mocks enabled
- **THEN** Vosk/WASM and the recorder load without CSP errors, and the hands-free flow runs as before

#### Scenario: Sync stays functional

- **WHEN** the user configures a sync server URL and syncs
- **THEN** the CSP does not block the connection
