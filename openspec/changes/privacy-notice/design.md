# Design

## Context

The app is a vanilla-JS offline-first PWA with a hash router (`app/src/ui/router.js`), bundled JSON i18n catalogs (`app/src/i18n/locales/{de,en}.json`, parity enforced by `app/src/i18n/index.test.js`) and per-view renderers under `app/src/ui/`. The settings index (`configIndexView.js`) already renders a footer (`#settings-footer`) with the build stamp. The server is FastAPI + SQLite behind Caddy and a Cloudflare Tunnel; multi-user auth stores email addresses, hashed magic-link codes and session tokens, and passkey public keys; there is no deletion endpoint. Docker logs for the server container are unbounded today. Facts were collected in a client and a server audit; the notice MUST only state what the code actually does.

## Goals / Non-Goals

**Goals:**

- A complete, readable, bilingual in-app privacy notice available offline, linked from the settings index footer.
- Truthful statements about local storage, voice processing, sync/account data, processors, third-country transfers and retention — including the fact that server-side erasure works via email request.
- Clearly marked placeholders for controller name, postal address and contact email (private operator; to be filled before publication).
- Bounded server logs via compose log rotation.
- Full unit/E2E coverage and i18n parity.

**Non-Goals:**

- Legal advice or a final legally reviewed document (the text is a draft for the operator's review).
- Building an account-deletion endpoint or automatic cleanup of expired tokens/magic-link rows (separate change; the notice describes the email request path instead).
- An Impressum, consent banner, cookie UI or analytics opt-in (none needed: no cookies, no tracking, no analytics).
- Changing the five settings group rows or adding footer links on setup/history (decision: settings index footer only).

## Decisions

### 1. Top-level hash route `#/datenschutz`

A top-level route (`{ view: 'privacy' }`) rather than a settings subpage: the notice is a legal document, not a setting, and the settings subpages are group screens with autosave/draft semantics. The German slug matches the existing slug convention even in English UI (all routes use German slugs). The route is a normal hash fragment, so the precached app shell serves it offline without a server rewrite. Back uses the router stack (returns to the settings index when opened from there; falls back to setup on a deep link).

### 2. Structured content from the i18n catalogs

The notice text lives entirely in `de.json`/`en.json` under a new `privacy` tree: `privacy.title`, `privacy.updated`, `privacy.back`-independent heading, and `privacy.sections` as an array of `{ title, paragraphs?, items?, listAfter? }` objects. `t('privacy.sections', { returnObjects: true })` returns the array; `privacyView.js` renders it with `escapeHtml` for every string. Arrays keep the parity test meaningful (both languages must have the same number of sections and paragraphs) and avoid dozens of hand-managed keys. The German text is the authoritative version; the English text is a faithful translation; both contain the same `[PLATZHALTER: …]` / `[PLACEHOLDER: …]` markers so the draft status is visible in either language.

### 3. Factual scope of the notice

Sections: controller (placeholders, no DPO), overview (offline-first, optional sync), local storage on the device (IndexedDB/Web Storage/Cache Storage, § 25(2) TDDDG, deletion by sign-out/clearing site data/uninstall, iOS eviction), no cookies/tracking/analytics and no third-party content origins, voice input (on-device Vosk WASM, audio not stored/transmitted, microphone only during a session), optional sync and account (sync off by default; shared secret in `single`, email magic link + passkey in `multi`; data categories; session token 30 days; TLS to Cloudflare edge), recipients/processors (own server in Germany; Cloudflare Inc./Germany GmbH as tunnel/TLS/edge provider; Google Ireland/LLC for Gmail SMTP magic-link delivery; EU-US DPF/SCC third-country basis), retention (server account/sync data until erasure request by email; token TTL; expired/revoked rows remain invalid until deletion; logs: uvicorn access log, Docker json-file rotation 10 MB × 3 files; no backups in repo), data-subject rights (Art. 15–21, 77; CSV export as portability aid; local deletion self-service; server deletion by email), no automated decision-making/profiling (Art. 22), voluntariness and changes/date.

### 4. Footer link only on the settings index

`renderIndexView` gets an `onOpenPrivacy` prop and renders `<button type="button" class="privacy-link" id="open-privacy">` inside `#settings-footer` next to the build stamp. The five settings rows stay unchanged (existing specs pin exactly five). `appConfigScreen.js` passes `onOpenPrivacy: () => router.navigate({ view: 'privacy' })`. Leaving settings to the legal screen drops an unsaved settings draft like any other settings exit (existing `cleanupLeftView` behaviour).

### 5. Compose log rotation

Add to `services.server` in `docker-compose.yml`:

```yaml
logging:
  driver: json-file
  options:
    max-size: "10m"
    max-file: "3"
```

This is the Docker default driver with explicit bounds; the notice states the criteria without claiming a fixed day count. `test_compose_container_values.py` scans only the `environment` block and stays unaffected.

### 6. Testing

- Unit: `privacyView.test.js` (renders sections, escaping, back wiring), router tests for `#/datenschutz` parse/format/deep link, i18n parity test covers the new tree automatically, and a test asserts placeholder markers exist in both languages so the draft cannot silently lose them.
- E2E: `app/e2e/privacy.spec.js` (German default via `helpers/lang.js`): open settings → click `#open-privacy` → URL `#/datenschutz`, heading „Datenschutzerklärung“, key content visible; back returns to the settings index; switch to English via the settings language selector (or `pinBrowserLanguage` + reload) and verify English notice; deep link `#/datenschutz` works and back falls back to setup. Offline availability follows from the precached bundle and is exercised by the existing offline spec; the privacy spec uses no network mocks beyond the standard setup where needed.
