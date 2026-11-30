# Design

## Context

`app/src/ui/app.js` keeps the visible screen in `state.view` (`'setup' | 'config' | 'session' | 'stats' | 'sessions'`) and the settings subpage in `state.configScreen` (`'index' | 'clubs' | 'unit' | 'voice' | 'data' | 'sync'`). All screens are rendered from these fields; the URL stays unchanged. There is no history API, no hash and no `popstate` handler. The app is an offline-first PWA: `vite-plugin-pwa` precaches `/` (plus assets and the Vosk model) and answers navigations offline from the cache.

## Goals / Non-Goals

**Goals:**
- Every top-level and settings screen is addressable via a readable URL.
- Browser back/forward behave as in a normal multi-page app; back on the first screen leaves the app.
- Reload and shared deep links restore the screen, also offline; a running session is resumed.
- Existing in-app back buttons create no duplicate entries; drafts survive navigations as before.
- No visible changes, no framework, no new dependency.

**Non-Goals:**
- Real path routes (`/sessions`) without hash. They would need an SPA fallback in Caddy/server and would change the offline precache path.
- A generic navigation stack, nested routes or URL parameters for filters/scroll position.
- Changes to view markup, styles, session/sync/export semantics.
- Restoring the exact running target distance after a reload (it is not persisted; see decision 6).

## Decisions

### 1. Hash routing instead of path routing

The route lives in the fragment (`#/sessions`). *Reason:* a fragment is never sent to the server. `/` remains the only navigation the service worker precaches; deep links and reloads work offline without new precache entries or server rewrites. Path routes would require a fallback to `index.html` for every path in the deployment (`Caddy`, `vite preview`, iOS home screen) and would thus touch the offline precached shell logic. *Alternative:* history API with real paths – rejected (server/precache risk, no benefit for an installed PWA).

### 2. URL schema

| Screen | Route |
| --- | --- |
| Setup / Onboarding | `/` (no fragment) |
| Running session | `#/session/<sessionId>` |
| Session summary | `#/statistik/<sessionId>` |
| Sessions list | `#/sessions` |
| Settings (index) | `#/einstellungen` |
| Clubs | `#/einstellungen/schlaeger` |
| Unit and threshold | `#/einstellungen/einheit` |
| Voice input | `#/einstellungen/sprache` |
| Data | `#/einstellungen/daten` |
| Sync | `#/einstellungen/sync` |

German, lower-case segments match the visible headings (`lang="de"`). Setup stays without a fragment, so that the start URL is exactly the precached `/`. `#/statistik` without an ID is accepted when parsing (in-memory case) but always produced with an ID. Unknown routes are canonically replaced with `/`.

### 3. A router module encapsulates parsing, formatting and history

`app/src/ui/router.js` exports `parseHash`, `formatRoute` and `createRouter`. The router knows no app state: it reads `location.hash`, writes via `history.pushState`/`replaceState` and reports every route to be applied via `onRoute(route, meta)`.

- **Push vs. replace:** normal screen changes push exactly one entry. `replace` is used only when a screen does not deserve its own history entry: canonisation at start, the deep-link fallback of the in-app back buttons and session end (the session URL is replaced by the statistics URL, so that back does not lead into a finished session).
- **No writing without change:** if the target route is already the current one, nothing happens (no entry, no render). In-place renders (`render()` for sync status, countdown, undo) never call the router.
- **One listener:** `popstate` (and `hashchange` as a fallback for manually edited fragments) reads route and history index. `pushState`/`replaceState` do not fire `popstate` themselves; hence no double renders.
- **Index marker:** every entry carries `{ wedgeIndex }` in the history state. The router keeps a stack of the routes it created. This way it knows whether an internal predecessor exists (`index > 0`) or whether a deep link is present (`index === 0`).

### 4. In-app back: apply immediately, then one entry back

`router.back(fallbackRoute)` reads the previous route from its own stack, applies it **immediately** (the user sees the screen change synchronously, as today) and then calls `history.back()`. The router recognises the resulting `popstate` by the expected index+hash and skips the repeated call of `onRoute`. This way there is no duplicate entry and no double render.

At `index === 0` (deep link, e.g. directly `#/einstellungen/sync`) there is no internal predecessor: the router **replaces** the current entry with the fallback target (settings subpage → index, index → origin from `configBackTarget`, sessions → setup). Afterwards back leaves the app instead of keeping the user in it.

*Alternative:* only `history.back()` and wait for `popstate` – rejected, because the existing helpers (`startSession`/`gotoSettingsIndex` in `app/e2e/helpers/`) check visibility synchronously after the click and would otherwise click back several times.

### 5. `app.js` applies routes instead of setting `state.view` directly

`applyRoute(route)` is the only place that derives `state.view`, `state.configScreen` and `state.machine` from the URL. It loads the necessary data (pending counters when entering the settings, sessions list, session + shots from IndexedDB) and then renders. Calls are serialised via a promise chain, so that a fast back/forward change is not overwritten by an older, slower load. Focusing the new heading is preserved for non-initial navigations (`focusViewHeading`).

### 6. Deep-link/reload restoration

- **Settings/sessions:** data comes from IndexedDB; no network needed. The sessionStorage draft is seeded into `state.configDraft` at start as before and restored by the render.
- **Statistics:** the URL carries the session ID. If the session is missing in memory, it is loaded via `getSession` + `getShotsBySession` and the machine is set to `session-ended`. An unknown ID redirects to `/` via replace.
- **Session:** the URL carries the session ID. If the session is finished, it is redirected to `#/statistik/<id>` via replace. If it is open, it is resumed: load shots, build the machine with `startSession` + `beginInput` and – with voice enabled – start listening. The last announced target distance is not persisted; after the reload a new target is drawn from the session range (no silent end of the session). The announcement is omitted because a reload is no user gesture.
- When leaving the session view (browser back or navigation), countdown and microphone are stopped; forward/deep link starts listening again.

### 7. Drafts

`applyRoute` discards the settings draft exactly when the previous view was `config` and the new one is not – regardless of whether the change came from in-app back or browser back. Changes within the settings (index ↔ subpage) keep the draft. This matches the current behaviour of `dropConfigDraft` and leaves `settingsDraftStorage.js` unchanged.

### 8. No new dependency

Parsing and history management are a few dozen lines of vanilla JS. A routing library would be a new dependency without benefit for six routes and would contradict the framework-free app principle.

## Risks / Trade-offs

- **Immediately applied in-app back:** one task lies between the immediate render and the `popstate`. If someone clicks again within this window, the history can briefly jump back twice. The router skips the expected pop based on index+hash; the race is practically unreachable (Playwright clicks take longer than the pop task) and is covered in the router unit test.
- **Session resume with a new target:** after a reload in the middle of a session the previous target distance is gone (not persisted). A new target is the most honest variant; the session is not silently ended.
- **Session end replaces the entry:** back leads from the statistics to the screen before the session, not into the finished session. This prevents a dead session view and matches the "form → result" pattern.
- **Existing E2E helpers:** they check visibility after clicks; thanks to immediate application they remain valid unchanged. The full suite is the regression net.
