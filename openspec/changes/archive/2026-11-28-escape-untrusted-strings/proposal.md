# Proposal

## Why

A club name from IndexedDB is inserted unescaped into `innerHTML` in the setup (`app/src/ui/setupView.js:28`). A name like `<img src=x onerror="window.__xss=1">` executes code when the first page loads – reproduced in Chromium, including variants that leave the `<option>`. Club names do not come only from the keyboard: the optional server sync writes clubs, and a public version is planned. The first page of the app is therefore a code execution point for everything that writes into the local database – a blocker for any sharing.

## What Changes

- **One uniform escape point.** The already private helper `escapeHtml` from `configView.js` becomes a shared module (`app/src/ui/escapeHtml.js`) and replaces every unprotected interpolation of data values into markup: club names in the setup, `clubName` in the session header, sessions list and statistics table, attribute values (`value`, `aria-label`, `data-id`) as well as the error message in `main.js`. Where markup is not needed (option elements, error paragraph), the element is built via DOM or `textContent` is set.
- **Content Security Policy.** `app/index.html` gets a meta CSP that forbids inline scripts and inline handlers (`script-src 'self' 'wasm-unsafe-eval'`, `object-src 'none'`, `base-uri 'self'`), with the exceptions needed for Vosk/WASM and the local dev server (`worker-src 'self' blob:`, `connect-src` for configurable server URLs). An injected `onerror=` thus fails in addition to the escaping layer.
- **Start error as text.** `app/src/main.js:24` writes `err.message` into `innerHTML`; the message is inserted as a text node, so that a faulty error text is not executed itself.
- **Regression that proves the attack.** Unit tests for `escapeHtml` and the four render sites; a Playwright spec creates a club with a payload directly in IndexedDB, loads the app and checks that no `onerror` runs, that the literal stays visible and that the session/history/statistics views render cleanly as well.

## Capabilities

### New Capabilities

- `untrusted-content-rendering`: how the app renders data values from IndexedDB and from the sync server (never as markup), which CSP applies and how start errors are output.

### Modified Capabilities

- `e2e-tests`: new browser regression `app/e2e/security.spec.js`, which checks stored markup payloads in club names on setup, session, history and statistics.

## Impact

- **App:** new `app/src/ui/escapeHtml.js`; changed `app/src/ui/setupView.js`, `app/src/ui/sessionView.js`, `app/src/ui/sessionsView.js`, `app/src/ui/statsView.js`, `app/src/ui/configView.js` (import instead of local helper), `app/src/main.js`, `app/index.html` (meta CSP).
- **Tests:** new `app/e2e/security.spec.js`, `app/src/ui/escapeHtml.test.js`; additions in `app/src/ui/setupView.test.js`, `sessionView.test.js`, `sessionsView.test.js`, `statsView.test.js`.
- **Operation:** the CSP must work in dev (`vite`) and in the built preview; Vosk/voice input and sync remain functional. No server change, no migration.
- **Out of scope:** auth/roles, encryption, CSP as an HTTP header in Caddy (the meta CSP suffices for this risk), sanitizer library, rich-text inputs.
