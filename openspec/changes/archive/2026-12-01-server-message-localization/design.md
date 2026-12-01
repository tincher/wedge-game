# Design

## Context

The API currently produces messages as inline literals: `server/src/server/api/auth.py` (three 401 cases) and `server/src/server/api/__init__.py` (export 404). The endpoint code is an app factory with an optional storage injection point for tests (`create_app(storage=…)`), pytest already exists. On the client side all requests run through `app/src/sync/syncService.js` (`serverHeaders`/fetch helpers). The user decision "errors are always English" makes a per-request language choice superfluous. See proposal.md – Why.

## Goals / Non-Goals

**Goals:**

- One central, English place for server error messages; endpoints only name a key.
- No language negotiation: `Accept-Language` is not read, no default, no translation.
- Identical status codes/headers/texts with and without a language header; the app no longer sends the header.
- German interface: German labels, English error texts.

**Non-Goals:**

- CSV content/file names (stay English), FastAPI default 422 field messages, `docs` descriptions, log language, further languages, an i18n framework on the server.
- Client-side error texts: they come from the app's English `errors` catalog (`ui-internationalization`), not from the server.

## Decisions

1. **English catalog, no framework:** `server/src/server/messages.py` contains `MESSAGES: dict[str, str]` (key → English text) and `msg(key, **params)`; there is no language parameter, no `resolve_lang` and no request header parsing. The four existing messages are kept as keys so that status codes and texts stay stable. Alternative (de/en catalog plus `Accept-Language`) was rejected: it contradicts the rule "errors are always English", doubles the maintenance and makes tests and client headers more complex.
2. **Keys instead of formatted strings:** The 404 text stays parameterized (`session_not_found` + ID), so that the session ID remains visible; the ID is not translated.
3. **Client without a language header:** `serverHeaders()` in `syncService.js` only contains `Authorization` (when a secret is set); the `acceptLanguage`/`shortLanguage` helpers are dropped. `Content-Type` stays on the sync body. Sync, health test and export share the helper unchanged.
4. **Tests:** pytest checks the same response for every message with `Accept-Language: de`, `en` and without a header (status, headers, text identical). The E2E smoke in `deployment.spec.js` runs only with `E2E_BASE_URL` (existing pattern) and sends the same 401 case with and without the header; the client spec checks the English export error in the German interface.

## Risks / Trade-offs

- **German interface shows English errors:** Deliberate user decision; the spec (`internationalization`) draws the boundary (error/diagnosis English, labels/success/status localized). The tests pin this boundary in both UI languages.
- **English text is the only source:** A later multilingualism of errors would require a new change; that is intended (errors stay stable and machine-readable).
- **Log redaction/`@sensitive` rules stay untouched** – messages contain no secret values (only static text plus session ID).
