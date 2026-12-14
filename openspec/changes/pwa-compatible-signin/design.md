# Design

## Context

Motivation see proposal.md – Why. The current chain in code: `app/src/ui/configSyncAccountView.js` (email + „Anmelde-Link senden“) → `POST /api/auth/magic-link` → `initiate_magic_link` creates a 256-bit `generate_token()` code, stores its SHA-256 hash in `magic_link_codes` (columns `code_hash, email, created_at, expires_at, used_at`) and returns `<WEDGE_AUTH_MAGIC_LINK_URL>#verify=<code>` → `mail.py` puts **only the link** in the email → the user must open it **on the app's own device and in the app's own storage container** → `app/src/auth/bootVerify.js` intercepts `#verify=` at boot and `POST /api/auth/verify {code}` issues the session.

Constraints that shape the design:

- On iOS an installed PWA (standalone) is a separate WebKit container with its own IndexedDB; mail links always open in Safari, so the session produced by the link can never reach the installed app, and the single-use code is consumed in the wrong context. Popups/`window.open` and custom-scheme hand-offs are not available/reliable in standalone mode either.
- WebAuthn **is** available inside the app context (the passkey flows are already implemented), which makes the passkey the right steady-state credential; only the initial/recovery sign-in needs an email proof.
- The user base is one self-hosted single-user instance plus optional family accounts (`multi` mode); the flow must work with no Apple developer account, no App Store presence and no host-side push.

## Goals / Non-Goals

**Goals:**

- A sign-in path that completes entirely inside the installed standalone PWA using only text the user can copy from their mail app.
- Keep every existing guarantee: anti-enumeration, single-use hashed 15-min codes, IP rate limit, opaque bearer session, `single` mode untouched.
- Make the passkey the routine sign-in so the email path degrades to bootstrap/recovery.

**Non-Goals:**

- Device-code pairing (RFC 8628) and any web approval page – re-evaluate only if typed codes show friction.
- Third-party identity providers (Google/Apple OAuth): embedded-user-agent policies would re-introduce the same broken hand-off, and the instance is self-hosted.
- Passkey management UI (list/rename/remove credentials), multi-account-on-one-device, changes to the sync payload or `single` mode.
- Push-notification delivery of codes.

## Decisions

### D1: Typed one-time code instead of an opened link (chosen) over the alternatives

| Alternative | Why not |
| --- | --- |
| Keep link, add iOS Universal Links / AASA | Home-screen web apps do not get universal-link treatment; there is no signed app binary to associate. Dead end on iOS. |
| „Continue in app“ page via custom URL scheme from Safari | Two-context hand-off (Safari→standalone), unreliable, and the session container problem persists; code entry solves it outright. |
| OAuth redirect (Google/Apple) | Redirects work inside a standalone PWA, but the big providers block embedded user agents; adds external dependencies to a self-hosted single-user tool. |
| Device-code pairing (RFC 8628) | Works without email entirely, but needs new server endpoints, a web approval view and a second signed-in device – heaviest option; kept as a future fallback. |
| **Typed code (chosen)** | Reuses the whole existing verify pipeline; the only new artifact is a short code the user reads off the mail app; works identically in Safari, Chrome and the installed PWA, and across devices. |

### D2: Code format – 8 characters, Crockford Base32 (~40 bits)

`generate_token()`'s 64-char hex value is replaced by 8 characters from the Crockford Base32 alphabet (`0-9A-Z` without `I L O U`), mailed grouped as `XXXX-XXXX` (32⁸ = 2⁴⁰). Case- and separator-insensitive: the app normalizes `k7mq-2xpd` → `K7MQ2XPD` before hashing; the verify endpoint applies the same normalization. A 6-digit code (2²⁰) was rejected as too guessable even with the 10-per-15-min IP limit; anything longer hurts typing more than it helps. No per-code attempt counter is possible on a pure hash lookup (a mistyped code matches no row to count against) – the IP limit plus 2⁴⁰ entropy plus short lifetime is the designed guessing defence (spec: user-auth delta).

Backward compatibility is free: old-style 64-char codes in flight verify unchanged (the normalizer only uppercases/strips; a 64-char hex hash still hits its row), and both forms expire within 15 minutes anyway. No schema change.

### D3: Newest-code-wins invalidation

`initiate_magic_link` (or the route around it) deletes the email's outstanding rows (`DELETE FROM magic_link_codes WHERE email = ? AND used_at IS NULL`) before inserting the new one. This gives resend semantics without a second rate limiter: repeated requests cannot stack codes, and it shrinks the attack window to exactly one live code per address.

### D4: Keep the REST surface, change the payload of the same endpoints

`POST /api/auth/magic-link` keeps its route (it still means „deliver a sign-in credential by email“) and `POST /api/auth/verify {code}` is unchanged; only the email body and app copy change („code“). Renaming routes would break older installed app shells (precached boot shell stays around) for no behavioral gain. The email template: subject „Your Wedge Game sign-in code“, body carries the grouped code prominently and, only when `WEDGE_AUTH_MAGIC_LINK_URL` is set, the `#verify=` link as convenience for browser users. `WEDGE_AUTH_MAGIC_LINK_URL` therefore stops being startup-required in `multi` (config.py validation list shrinks; `.env.schema` description updated; `env.py` regenerated by `varlock load`).

### D5: App UI – passkey-primary block, code entry appears after request

Signed-out block: passkey button becomes the primary `.btn` (top), email field + „Code senden“ below. After a request the section re-renders (existing `refreshCredentialSection`, focus-preserving) to a code field (`#settings-auth-code`, `inputmode=text`, `autocomplete=one-time-code`, `autocapitalize=characters`) + „Anmelden“ + „Neuen code senden“. Signed-in after a **code** sign-in: a localized offer block around „Passkey speichern“ (reuse `onAddPasskey`), driven by a session-only flag `state.authUi.offeredPasskey` – not persisted, not server-tracked (the server would need a passkey-count endpoint; the offer is harmless to repeat since multiple passkeys are allowed). The boot `#verify=` interceptor stays byte-identical in behavior. All new strings go to `de.json`/`en.json` (parity test), error texts to `errors.json` (English-only rule).

### D6: Passkey-first stays best-effort on iOS standalone

WebAuthn in an iOS home-screen app needs the `webcredentials` association (apple-app-site-association served by the domain; since iOS 16.4 standalone PWAs can run passkey ceremonies when the RP id matches). Where that is not set up, the passkey button fails with the existing localized error and the typed code remains the guaranteed path – no extra fallback logic is needed, which is exactly why the code path is specced first.

## Risks / Trade-offs

- [Context switch mail→app is clunkier than a tap] → grouped `XXXX-XXXX` display, case/separator-insensitive entry, `one-time-code` autofill on iOS; passkey offer removes the path from daily use after first sign-in.
- [Typing consumes the limited 10/15-min verify budget] → normalization kills most typo rejections; resend is one button and invalidates the old code; limit stays configurable.
- [iOS standalone passkeys unavailable without the webcredentials AASA] → code path is the spec'd primary fallback; document the AASA file in deployment docs (container-deployment notes, no new requirement here).
- [User opens the convenience link on the phone (Safari) and burns the code] → the link is secondary; mail copy states „Enter the code in the Wedge Game app“; after boot-verify fails elsewhere, app copy directs to code entry.
- [Long `user-auth`/`settings-screen` requirement bodies drift while editing deltas] → deltas carry the full updated requirement text; archive/sync applies them verbatim.
- [Very old app shell + new server] → deep link keeps working for shells that only know `#verify=`; the code in the link is the same 8-char string, so nothing breaks.

## Migration Plan

1. Deploy the server first: it starts sending code-first emails (link optional); any outstanding 64-char link codes verify unchanged for ≤15 min.
2. Ship the app: sign-in block with passkey-primary + code entry; boot deep link untouched.
3. No data migration, no new env vars to set (removing the `WEDGE_AUTH_MAGIC_LINK_URL` requirement is purely relaxing). Rollback = redeploy previous images; both directions are compatible because the REST surface never changes.

## Open Questions

- Exact German copy for the code-entry and offer strings (drafted during implementation; both catalogs must match key sets — parity test enforces).
