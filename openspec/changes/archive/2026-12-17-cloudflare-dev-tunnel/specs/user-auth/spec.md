# Spec Delta

## ADDED Requirements

### Requirement: TryCloudflare dev tunnel hosts derive auth settings

In `multi` mode, a request whose Host is a strict single-label `*.trycloudflare.com` hostname SHALL use that hostname as WebAuthn relying-party id, `https://<hostname>` as WebAuthn origin, and `https://<hostname>` as the magic-link base URL. Requests on all other hosts, including lookalike or nested suffix hosts, MUST use the configured auth settings unchanged. Startup validation of `multi` mode remains unchanged.

#### Scenario: Magic link points at the tunnel host

- **WHEN** a `multi` server configured for a fixed domain handles `POST /api/auth/magic-link` with `Host: quiet-words.trycloudflare.com`
- **THEN** the emailed link starts with `https://quiet-words.trycloudflare.com#verify=`, not with the configured production base URL

#### Scenario: Passkey options use the tunnel host

- **WHEN** a `multi` server handles a passkey registration or assertion options request with `Host: quiet-words.trycloudflare.com`
- **THEN** the returned WebAuthn options use `quiet-words.trycloudflare.com` as `rpId` and verification expects `https://quiet-words.trycloudflare.com` as the origin

#### Scenario: Non-tunnel and lookalike hosts keep configured settings

- **WHEN** a `multi` server handles auth requests with `Host: tincher.de`, `Host: localhost:8080`, `Host: trycloudflare.com`, `Host: a.b.trycloudflare.com` or `Host: trycloudflare.com.evil.test`
- **THEN** the configured `WEDGE_AUTH_RP_ID`, `WEDGE_AUTH_ORIGIN` and `WEDGE_AUTH_MAGIC_LINK_URL` values are used, with no tunnel override

#### Scenario: Startup validation is not relaxed

- **WHEN** a server is started with `WEDGE_AUTH_MODE=multi` and missing `WEDGE_AUTH_RP_ID`, `WEDGE_AUTH_ORIGIN`, `WEDGE_AUTH_MAGIC_LINK_URL` or SMTP settings
- **THEN** startup still aborts with an error naming the missing variable(s)
