# Screen Routing Specification

## Purpose

Every screen of the app is addressable via a readable URL; the browser history becomes the navigation model, so that back/forward, deep links and reloads – also offline – restore the correct screen including session state.

## ADDED Requirements

### Requirement: Every screen is addressable via a readable URL

The app SHALL derive its visible screen from the URL fragment and update the fragment on every screen change. The schema is:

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

Routing happens via the fragment (hash), so that the app shell stays precached under `/` and deep links work offline without a server rewrite. Unknown fragments SHALL be canonically replaced with `/` without creating an additional history entry.

#### Scenario: Setup remains the start URL

- **WHEN** the app is opened without a fragment
- **THEN** it shows the setup and the URL remains `/` (no `#/`)

#### Scenario: Settings get a URL

- **WHEN** the test taps „Einstellungen“ in the app
- **THEN** the fragment is `#/einstellungen` and the URL changes visibly without reloading the page

#### Scenario: Settings subpage gets a URL

- **WHEN** the test opens the group „Schläger“, „Einheit und Schwelle“, „Spracheingabe“, „Daten“ or „Sync“ in the settings index
- **THEN** the fragment is `#/einstellungen/<slug>` with `schlaeger`, `einheit`, `sprache`, `daten` or `sync`

#### Scenario: Sessions and statistics get a URL

- **WHEN** the test opens the sessions list or starts or ends a session
- **THEN** the fragment is `#/sessions`, `#/session/<sessionId>` or `#/statistik/<sessionId>`

#### Scenario: Unknown route falls back to setup

- **WHEN** the app is opened with an unknown fragment (e.g. `#/gibt-es-nicht`)
- **THEN** it shows the setup and the fragment is set to `/` via replace (no additional entry)

### Requirement: Browser back and forward restore screens

A screen change SHALL create exactly one history entry. Browser back SHALL restore the previous screen including URL, forward the next one. Back on the first screen of the app SHALL leave the app (no history trap); the app must not create an artificial entry before the entry point.

#### Scenario: Back from the settings

- **WHEN** the test opens the settings from the setup and presses the browser back button
- **THEN** the setup is visible again and the fragment is empty

#### Scenario: Back from the sessions list

- **WHEN** the test opens the sessions list from the setup and presses the browser back button
- **THEN** the setup is visible again

#### Scenario: Forward restores the screen

- **WHEN** the test presses the browser forward button after a back
- **THEN** the previously left screen including fragment is visible again

#### Scenario: Back on the first screen leaves the app

- **WHEN** the app is open on its first screen (`/`) and the browser performs back
- **THEN** no additional app entry remains; the browser goes to the document before the app entry or leaves the app

#### Scenario: Settings subpage is in the history

- **WHEN** the test opens the subpage „Einheit und Schwelle“ from the index, presses back and presses back again
- **THEN** it lands first on `#/einstellungen` (index) and then on `/` (setup)

### Requirement: Reload and deep link restore the screen, also offline

The app SHALL apply the route from the URL at start instead of always rendering the setup. Deep links to settings, subpages and the sessions list SHALL be restored from IndexedDB or the sessionStorage draft without network. Statistics and session routes SHALL load their session ID from the URL; a finished session is redirected to its summary, an open session is resumed with its shots.

#### Scenario: Reload of a settings subpage

- **WHEN** the test opens `#/einstellungen/sync` directly and reloads the page
- **THEN** the sync subpage is still visible and the fragment unchanged

#### Scenario: Deep link offline

- **WHEN** the service worker is active, the test goes offline and reloads `/#/sessions`
- **THEN** the sessions list is visible from the precache (no network access)

#### Scenario: Statistics reload loads from IndexedDB

- **WHEN** the test ends a session (URL `#/statistik/<id>`) and reloads the page
- **THEN** the statistics show the same session with the same shots

#### Scenario: Running session survives a reload

- **WHEN** the test reloads `#/session/<id>` in the middle of a session
- **THEN** the session view with the numpad is visible, the session is still open and the previous shots are preserved

#### Scenario: Finished session redirects to the statistics

- **WHEN** the test opens `#/session/<id>` of an already finished session
- **THEN** the app shows `#/statistik/<id>` with the summary instead of a dead session view

### Requirement: In-app back uses the history without duplicate entries

The existing back affordances (`#config-back`, `#back-to-setup`) SHALL go back to an existing internal history entry instead of creating a new one. On a deep link without an internal predecessor the current target SHALL be replaced sensibly (subpage → index, index → origin setup or statistics, sessions → setup), so that back subsequently leaves the app. In-place renders (sync status, countdown, undo, autosave) must not create a history entry.

#### Scenario: Back from a subpage

- **WHEN** the test opens „Spracheingabe“ from the index and taps `#config-back`
- **THEN** the index is visible, the fragment is `#/einstellungen`, and the history length has grown by exactly one entry compared to opening the subpage (no further entry from going back)

#### Scenario: Back from the index to the origin

- **WHEN** the test opens the settings from the statistics and taps `#config-back` in the index
- **THEN** the statistics are visible again (origin), not the setup

#### Scenario: Deep-link back replaces instead of stacking

- **WHEN** the test opens `#/einstellungen/sync` directly and taps `#config-back`
- **THEN** the settings index is visible under `#/einstellungen` and the history length is unchanged (replace instead of push)

#### Scenario: In-place render creates no entry

- **WHEN** the test saves on the sync subpage or runs a connection test (render without screen change)
- **THEN** the history length remains unchanged and the fragment the same

#### Scenario: Draft survives index and subpage

- **WHEN** the test taps on a subpage, goes back to the index and opens the subpage again
- **THEN** the draft is still in the field

#### Scenario: Leaving the settings discards the draft

- **WHEN** the test leaves the settings via `#config-back` or browser back
- **THEN** the sessionStorage mirror is cleared and opening again shows the stored values

### Requirement: No visual changes and no new dependency

Routing SHALL change only URL, history and the existing state flow. Markup, styles, server, service worker, manifest and the semantics of sessions, sync and export remain unchanged. No new runtime or build dependency is introduced.

#### Scenario: Bundle without new dependency

- **WHEN** `cd app && npm run build` is executed
- **THEN** the build succeeds and `app/package.json` contains no new `dependencies`/`devDependencies` compared to the state before the change

#### Scenario: Existing flows unchanged

- **WHEN** the test starts a session, enters shots, ends it and uses the statistics as well as the clubs page
- **THEN** all screens behave as before; only URL and history are new
