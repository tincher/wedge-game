# server-localization Specification

## Purpose
This capability defines that server-side error messages visible in the client are always English – regardless of the client's UI language. There is no language negotiation: the server does not evaluate an `Accept-Language` header, and the app sends no language choice. Status codes, headers and data contracts stay language-independent; CSV stays English. The German interface therefore shows German labels and English error texts.

## Requirements

### Requirement: Server error messages are always English

All user-visible message texts of the API (`detail` fields of HTTP errors of the sync, auth and export endpoints) SHALL exist exclusively in English and be identical for every request. An `Accept-Language` header SHALL be ignored; there is no language-dependent choice, no default and no translation. The texts SHALL come from one central English source (`server/src/server/messages.py`); the catalog contains only English strings. Status code, response headers (such as `WWW-Authenticate`) and the response structure MUST stay the same for all requests. Parameterized values (such as the session ID in the export 404) stay unchanged and are not translated.

#### Scenario: Auth error with German language preference

- **WHEN** a sync request with a wrong secret and `Accept-Language: de-DE` is rejected
- **THEN** the server responds with HTTP 401 and an English message text

#### Scenario: Identical response regardless of the header

- **WHEN** the same rejected request is sent once with `Accept-Language: en`, once with `Accept-Language: de-DE` and once without a header
- **THEN** the status code, the `WWW-Authenticate` header and the `detail` text are identical in all three cases and English

#### Scenario: 404 when exporting an unknown session

- **WHEN** `GET /api/export?session=<unknown>` is called with or without `Accept-Language`
- **THEN** the server responds with HTTP 404 and the English "not found" message that names the session ID unchanged

### Requirement: The app sends no language choice

The app SHALL send no `Accept-Language` header in server requests (sync, connection test, export), because the message language does not depend on it. Beyond authentication (`Authorization`) and the content type, the header set MUST not transmit any further user data. A removed header must not change the rest of the request behaviour (method, body, timeout, error handling).

#### Scenario: Sync request without a language header

- **WHEN** the UI language is German or English and a sync is triggered
- **THEN** the request carries no `Accept-Language` header, but still `Content-Type` and – if configured – `Authorization: Bearer …`

#### Scenario: Connection test and server export without a language header

- **WHEN** the connection test (`/api/health`) or the server export (`/api/export`) is triggered
- **THEN** the request carries no `Accept-Language` header; the error case shows the English server or client error text

### Requirement: Payload data and data contracts stay language-independent

Successful responses SHALL contain no translated fields: the sync ACK structure, CSV content and export file names stay unchanged and English (shared column schema). The client language MUST influence neither payload, status codes, headers nor sorting.

#### Scenario: No language page on data fields

- **WHEN** a sync response or an export succeeds, regardless of the UI language
- **THEN** the payload (ACK structure, CSV) contains no translated fields; CSV stays English
