# Tasks

## 1. Server message catalog (English-only)

- [x] 1.1 Simplify `server/src/server/messages.py` to an English catalog: `MESSAGES: dict[str, str]` for the four existing messages (3× auth 401, export 404 parameterized), `msg(key, **params)`; `resolve_lang`/`request_lang` and the `de`/`en` catalog are dropped. Verify: `varlock run -- uv run --project server python -c "from server.messages import MESSAGES; assert all(isinstance(v, str) and v for v in MESSAGES.values()); print(sorted(MESSAGES))"` runs through
- [x] 1.2 Switch `auth.py` and `__init__.py` to `msg(key)`; no endpoint reads `Accept-Language` any more, status codes and response headers stay identical. Verify: existing pytest suite stays green, new tests green

## 2. Server tests

- [x] 2.1 Switch pytest tests to the English rule: for auth 401 (missing secret, wrong scheme, wrong secret, not configured) and export 404 check `Accept-Language` `de`, `en` and absent respectively; status code, `WWW-Authenticate` and `detail` must be identical and English in all cases. Verify: `varlock run -- uv run --project server pytest` green
- [x] 2.2 Switch `test_messages.py` to the English catalog (no `de`/`en` pair, no `resolve_lang`; the session ID stays in the text). Verify: `varlock run -- uv run --project server pytest` green

## 3. Client without a language header

- [x] 3.1 `app/src/sync/syncService.js`: remove `Accept-Language` from `serverHeaders`, delete `acceptLanguage`/`shortLanguage`; sync, health/connection test and export calls otherwise stay unchanged. Verify: `syncService.test.js` asserts that no `Accept-Language` is sent; `cd app && npm test` green
- [x] 3.2 Decouple `app/src/export/serverCsvExportService.js` and its tests from the language header (uses the same `serverHeaders`). Verify: `cd app && npm test` green

## 4. E2E smoke and client spec

- [x] 4.1 `app/e2e/deployment.spec.js`: smoke scenario "the same 401 case, with and without `Accept-Language`" – same status, same `WWW-Authenticate` header, the same English text both times; skipped as before without `E2E_BASE_URL`. Verify: `cd app && npm run test:e2e` green (0 failures); the live stack run remains for acceptance
- [x] 4.2 Client spec `app/e2e/server-csv-export.spec.js` (pinned to German): a failed server export shows an English error text without a German error fragment. Verify: `cd app && npm run test:e2e` green

## 5. Documentation

- [x] 5.1 Switch README (server section) and `AGENTS.md` to the English rule (no language negotiation, no `Accept-Language`, CSV stays English, German UI shows English errors). Verify: the docs name the rule and the CSV non-goal

## 6. Acceptance

- [x] 6.1 Manual walkthrough: UI German, set a wrong secret, trigger a sync. Verify: the error message appears fully in English, the surrounding settings texts in German; with a correct secret the sync stays functionally unchanged
