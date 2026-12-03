## ADDED Requirements

### Requirement: Auth errors are English and fail closed

Every user-visible error of the new auth endpoints (mode, magic-link request/verify, WebAuthn register/assert, session/logout) SHALL be an English message from the central catalog (`server/src/server/messages.py`), identical for every request, with no language negotiation and no `Accept-Language` evaluation. Rejections (unknown/expired/used link, disabled registration, unknown passkey, expired or revoked session) SHALL be answered fail closed with the same status code and `WWW-Authenticate` header for all requests, and MUST never reveal whether an account or email exists beyond what the sign-in flow requires.

#### Scenario: Rejection message is English and identical

- **WHEN** a magic-link verify or WebAuthn assertion fails, with or without an `Accept-Language` header
- **THEN** the server answers with the same English `detail` text and status code in every case

#### Scenario: No account enumeration

- **WHEN** sign-in or registration fails for a non-existent versus an existing account
- **THEN** the externally observable response does not distinguish the two where the flow does not require it
