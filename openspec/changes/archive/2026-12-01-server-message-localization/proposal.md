# Proposal

## Why

The messages produced by the FastAPI server and visible in the UI (sync authorization 401, export 404 „Session … nicht gefunden.") are hard-coded German (`server/src/server/api/auth.py`, `__init__.py`). The user decision is: error and diagnostic messages are always English, including in the German interface – only the surrounding screen copy is localized. A language-dependent server message (German/English according to `Accept-Language`) contradicts this rule and additionally creates two maintenance paths for the same text.

## What Changes

- **Server-side error messages become English-only:** All user-visible `detail` texts of the API (sync/auth 401, export 404) live centrally in `server/src/server/messages.py` and exist only in English. The server does not evaluate an `Accept-Language` header; status codes, headers and the response structure stay identical for all requests.
- **No language negotiation, no language header:** The app no longer sends `Accept-Language` for sync, connection test and server export. The German interface keeps showing German labels plus English error texts.
- **CSV content stays English** (deliberate decision; non-goal of this change). FastAPI default texts (422 field validation) are not cataloged additionally.

## Capabilities

### New Capabilities

- `server-localization`: User-visible server error messages are always English (one central English source, no language header); data contracts stay language-independent.

### Modified Capabilities

- `e2e-tests`: Smoke/CI steps prove against the started stack that the same rejection case responds identically in English with and without `Accept-Language`, supplemented by the local pytest coverage and the German-pinned client spec with an English export error.

## Impact

- **`server/`**: `server/src/server/messages.py` is simplified to an English catalog (no `resolve_lang`/request parsing), `auth.py` and `__init__.py` use the English texts; `server` tests (pytest) check English with `de`, `en` and no header at identical status codes.
- **`app/`**: `syncService.js`/export calls no longer send an `Accept-Language` header; no UI change (the English error text comes from the app error catalog).
- **No change**: API contracts/status codes, `.env.schema`, sync payload, CSV format.
- **Order**: After `ui-internationalization`, because the app error catalog (`errors`) provides the English texts for client errors and the server export.
