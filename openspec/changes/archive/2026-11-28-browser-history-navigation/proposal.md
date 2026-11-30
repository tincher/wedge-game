# Proposal

## Why

The PWA currently renders from pure in-memory state (`state.view`, `state.configScreen`) and leaves the URL unchanged. Therefore the browser's back button does not do what users expect: it leaves the app or jumps to an arbitrary earlier document instead of the previous view. Screens cannot be linked, a reload always lands in the setup, and the iOS back gesture (which uses the browser history) is ineffective in home-screen mode.

## What Changes

- **Every top-level screen gets a readable URL** (hash routing, so that the service worker precache of `/` keeps working offline unchanged): setup, session, statistics, sessions list, settings and the five settings subpages.
- **Browser history becomes the navigation model**: a screen change creates exactly one history entry; back/forward restore the screen; back on the first screen leaves the app (no trap).
- **In-app back works with the history**: `#config-back`, `#back-to-setup` and the other back affordances jump one history entry back instead of creating a new one. On a deep link (no internal predecessor) they replace the entry with the sensible target, so that back leaves the app.
- **Reload and deep link restore the screen, also offline**: the session/statistics URL carries the session ID; after a reload the session and shots are loaded from IndexedDB. A running session is resumed, a finished one is redirected to its summary.
- **Drafts remain unchanged**: settings drafts survive any navigation within the settings; only leaving the settings area (via in-app back or browser back) discards them as today.
- **No visual changes, no framework, no new dependency.**

## Capabilities

### New Capabilities

- `screen-routing`: URL schema per screen, history model (push/replace/back/forward), deep-link/reload restoration including session resume, integration of the existing in-app back buttons and draft safety.
- `e2e-tests`: browser regression for back/forward, settings subpages in the history, deep-link reload (also offline), in-app back and unchanged existing flows (`app/e2e/navigation.spec.js`).

### Modified Capabilities

None. The existing capability specs (`settings-screen`, `practice-session`, `session-history`, `session-stats`, `pwa-home-screen-branding`) describe the appearance and semantics of the screens; they remain unchanged, because only addressability and the history are added.

## Impact

- **App:** new `app/src/ui/router.js` (parsing/formatting of routes, history adapter); `app/src/ui/app.js` navigates only through the router, applies routes (loading data, restoring session/statistics from IndexedDB) and redirects invalid or finished targets. No change to views, styles, repositories, service worker or manifest.
- **Tests:** new vitest suite `app/src/ui/router.test.js`; `app/src/ui/app.test.js` gets a fake history and cases for deep links, push/replace and draft discarding when leaving; new Playwright spec `app/e2e/navigation.spec.js`, existing specs and helpers remain unchanged.
- **Offline:** hash routes cause no additional network requests; the precache of `/` and the navigationRoute of the service worker remain unchanged.
- **Out of scope:** server- or config-side routes, real path routes without hash (would need an SPA fallback in Caddy/server), UI redesign, changes to session, sync or export semantics.
