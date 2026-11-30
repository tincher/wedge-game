## Context

The app builds its views with template strings and `innerHTML` (`setupView.js`, `sessionView.js`, `sessionsView.js`, `statsView.js`, `configView.js`). `configView.js` already has a private `escapeHtml` helper and uses it for club names, server URL and `aria-label`; the other views interpolate `clubName` unfiltered. `clubName` is copied from the club when the session starts and then lives in `sessions` – so a payload travels on with the session. Sync writes clubs from outside; the local database is therefore not a trustworthy source.

Static delivery happens via Caddy (`app/Caddyfile`), the build via Vite; `index.html` is the only place that runs through identically in dev and prod.

## Goals / Non-Goals

**Goals:**
- No data value can produce markup or execute code – regardless of which screen renders it.
- A second, independent layer (CSP) catches inline handlers, even if a render site is forgotten in the future.
- The protection costs no function: voice input, sync, offline operation and PWA installation remain unchanged.

**Non-Goals:**
- No sanitizer library and no rich text: the app shows only plain text, so escaping at the boundary suffices.
- No auth/permission model and no server header hardening in Caddy (the meta CSP covers the risk; a separate change can add headers later).
- No change to the data model, sync or export.

## Decisions

### 1. Escaping at the render boundary, not when saving

A shared module `app/src/ui/escapeHtml.js` exports `escapeHtml(value)` (replaces `&`, `<`, `>`, `"`, `'`) and is imported by `setupView`, `sessionView`, `sessionsView`, `statsView` as well as `configView` (instead of the local copy). The raw value is stored; escaping happens exclusively when inserting into markup.

- **Why:** escaping when saving would alter data, distort the CSV export and double-escape the sync value.
- **Alternative rejected:** DOMPurify – unnecessary weight for pure text fields and an allowlist nobody maintains.

### 2. Options and error paragraph via DOM, not via template

The club `<option>` tree is built with `document.createElement('option')` + `textContent` + `dataset`; the start error message in `main.js` is inserted via `document.createElement('p')` + `textContent`. All other data values in template strings run through `escapeHtml`, including attribute values.

- **Why:** DOM construction structurally excludes attribute contexts (quotes, `onfocus=`); that is more robust than remembering which interpolation sits in which context.
- **Alternative rejected:** fixing only the one known `${c.name}` – leaves `clubName` open in session, history and statistics.

### 3. Render sites to check (complete list)

| File | Value | Treatment |
| --- | --- | --- |
| `setupView.js:28` | club name in the `<option>` | DOM construction, `textContent` |
| `sessionView.js:41` | `session.clubName` | `escapeHtml` |
| `sessionsView.js:37` | `session.clubName` | `escapeHtml` |
| `statsView.js:31` | `clubName` in the table cell | `escapeHtml` |
| `statsView.js:138/139/156` | input value/`data-id` of the shot editing | `escapeHtml` (defense in depth, values are numeric) |
| `configView.js:753/757/763/796/805` | name, `aria-label`, `data-id` | existing escaping, unify the import |
| `main.js:24` | `err.message` | `textContent` |

- **Why:** the attack is reproduced in the setup today, but the value travels on; a partial repair would be a false sense of security.

### 4. CSP as a meta policy with narrow script exceptions

`app/index.html` gets the following in the `<head>`:

```
default-src 'self';
script-src 'self' 'wasm-unsafe-eval';
worker-src 'self' blob:;
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:;
font-src 'self' data:;
media-src 'self' blob:;
connect-src 'self' https: http: ws: wss:;
manifest-src 'self';
object-src 'none';
base-uri 'self'
```

- **Why `script-src` without `'unsafe-inline'`:** exactly that neutralises `onerror=`/`onload=` in injected markup. `'wasm-unsafe-eval'` and `worker-src blob:` are needed for Vosk/WASM; `connect-src` stays open because the sync URL comes from the user (also http in the home network) – script execution remains untouched by this.
- **Why `style-src 'unsafe-inline'`:** Vite and individual `element.style` accesses need inline styles; style injection is no script execution path.
- **Alternative rejected:** CSP only as a Caddy header – does not apply in the dev/preview run and is not versioned with the app state; both are needed here.

### 5. Verification in dev, preview and E2E

The CSP is checked in `npm run dev`, `npm run preview` and in the Docker build, because Vite uses different script/web socket paths in dev. The security spec runs in the normal suite and additionally checks the console message for a manually injected `<img onerror>`.

- **Why:** a policy that only applies in the build, or only in dev, is no assurance.

## Risks / Trade-offs

- **CSP breaks Vosk/WASM or the recorder** → `'wasm-unsafe-eval'`, `worker-src blob:`, `media-src blob:` are explicitly allowed; `voice-session.spec.js`, `voice-input.spec.js` and `voice-settings.spec.js` are part of the gate.
- **CSP breaks the Vite dev client (HMR)** → `connect-src` allows `ws:`/`wss:`; checked manually in `npm run dev` before the change is completed.
- **Double escaping shows `&lt;`** → the helper is applied only once per render site; tests check the literal `<b>Eisen</b>` in all four views.
- **Existing data with `&` is displayed differently** → `escapeHtml` does not decode, it only encodes; a name „Driver & 3W“ stays „Driver & 3W“.
- **Meta CSP cannot set `frame-ancestors`** → clickjacking is not the risk here; a header change can add it later.

## Migration Plan

No migration. Roll out with the next app build; rollback is a revert of `index.html` and the render sites. Old sessions with already stored payloads are made harmless by the escaping on the next render.

## Open Questions

None.
