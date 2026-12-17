# Screen Routing Specification

## Purpose

Every screen of the app is addressable via a readable URL; the browser history becomes the navigation model, so that back/forward, deep links and reloads – even offline – restore the right screen including session state.

## Requirements

### Requirement: Uniform header with a single-line title

Every view SHALL carry a header with a single-line title; at normal text size it is 57 px (±1 px) high. Subpages (sessions, session summary, settings, settings subpages) use the shared header with a 44×44-px chevron on the left and a centered title. The setup is the root and carries **exclusively the title** „Neue Session“ in the header; „Sessions“ and „Einstellungen“ are secondary footer actions below the primary action (each ≥44 px high), not part of the header. At every width from 320 px and at 200 % text size, the title MUST render without overlapping the back chevron and without horizontal scrolling, stay single-line and must not shrink to an unreadable width. On subpages, the title SHALL respect the 44×44-px back column at every text size: at 390 px width and 200 % text size (root 32 px) the title must not overlap the chevron; the header may grow to content height in doing so. If a title fits into the reserved center (e.g. „Deine Sessions“ at 390 px and 200 % text size), it MUST be fully visible; if the space is physically insufficient, it ends single-line with an ellipsis instead of disappearing under the chevron. Instead of a title, the running session carries the meta line, the hit count and the action „Beenden“.

#### Scenario: Setup header at 390 px

- **WHEN** the test opens the setup at 390×844
- **THEN** the header is 57 px (±1 px) high, the title „Neue Session“ stands single-line and fully visible in the header, and the header contains no action buttons

#### Scenario: Setup header stays single-line at 320 px

- **WHEN** the test opens the setup at 320×700
- **THEN** the header is 57 px (±1 px) high, the title „Neue Session“ is fully readable and single-line, and the page has no horizontal overflow

#### Scenario: Setup header at 200 % text size

- **WHEN** the test opens the setup at 390 px width with a 32 px root font size
- **THEN** the title stays fully readable (no 8-px sliver), the header grows at most to the height of its content, and no horizontal overflow arises

#### Scenario: Navigation lies in the footer

- **WHEN** the test opens the setup
- **THEN** „Sessions“ (`#open-sessions`) and „Einstellungen“ (`#open-config`) are visible below the primary action, each at least 44 px high, and trigger the navigation

#### Scenario: Subpages stay single-line

- **WHEN** the test opens sessions, a summary and the settings at 390×844
- **THEN** all headers are 57 px (±1 px) high, their titles single-line and the chevron columns unchanged

#### Scenario: Subpage header at 200 % text size

- **WHEN** the test opens the sessions overview at 390 px width and 32 px root font size
- **THEN** the title „Deine Sessions“ does not overlap the 44×44-px back chevron, is fully visible, stays single-line, and the page has no horizontal overflow

### Requirement: Every screen is addressable via a readable URL

The app SHALL derive its visible screen from the URL fragment and update the fragment on every screen change. The scheme is:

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
| Privacy notice | `#/datenschutz` |

Routing happens via the fragment (hash), so that the app shell stays precached under `/` and deep links work offline without a server rewrite. Unknown fragments SHALL be canonically replaced by `/`, without creating an additional history entry.

#### Scenario: Setup stays the start URL

- **WHEN** the app is opened without a fragment
- **THEN** it shows the setup and the URL stays `/` (no `#/`)

#### Scenario: Settings receive a URL

- **WHEN** the test taps „Einstellungen“ in the app
- **THEN** the fragment reads `#/einstellungen` and the URL changes visibly, without reloading the page

#### Scenario: Settings subpage receives a URL

- **WHEN** the test opens the group „Schläger“, „Einheit und Schwelle“, „Spracheingabe“, „Daten“ or „Sync“ in the settings index
- **THEN** the fragment reads `#/einstellungen/<slug>` with `schlaeger`, `einheit`, `sprache`, `daten` or `sync`

#### Scenario: Privacy notice receives a URL

- **WHEN** the test activates the privacy link in the settings index footer
- **THEN** the fragment reads `#/datenschutz` and the privacy notice screen is visible

#### Scenario: Sessions and statistics receive a URL

- **WHEN** the test opens the sessions list or starts or ends a session
- **THEN** the fragment reads `#/sessions`, `#/session/<sessionId>` or `#/statistik/<sessionId>`

#### Scenario: Unknown route falls back to setup

- **WHEN** the app is opened with an unknown fragment (e.g. `#/gibt-es-nicht`)
- **THEN** it shows the setup, and the fragment is set to `/` via replace (no additional entry)

### Requirement: Browser back and forward restore screens

A screen change SHALL create exactly one history entry. Browser back SHALL restore the previous screen including URL, forward the next. Back on the app's first screen SHALL leave the app (no history trap); the app may not create an artificial entry before the entry point.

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

- **WHEN** the app is open on its first screen (`/`) and the browser executes back
- **THEN** no additional app entry remains; the browser goes to the document before the app entry or leaves the app

#### Scenario: Settings subpage lies in the history

- **WHEN** the test opens the subpage „Einheit und Schwelle“ from the index, presses back and presses back again
- **THEN** it lands first on `#/einstellungen` (index) and then on `/` (setup)

### Requirement: Reload and deep link restore the screen, even offline

The app SHALL apply the route from the URL at startup, instead of always rendering the setup. Deep links to settings, subpages and the sessions list SHALL be restored from IndexedDB or the sessionStorage draft without a network. Statistics and session routes SHALL load their session ID from the URL; an ended session is redirected to its summary, an open session is continued with its shots.

#### Scenario: Reload of a settings subpage

- **WHEN** the test opens `#/einstellungen/sync` directly and reloads the page
- **THEN** the sync subpage is still visible and the fragment unchanged

#### Scenario: Deep link offline

- **WHEN** the service worker is active, the test goes offline and reloads `/#/sessions`
- **THEN** the sessions list is visible from the precache (no network access)

#### Scenario: Statistics reload loads from IndexedDB

- **WHEN** the test ends a session (URL `#/statistik/<id>`) and reloads the page
- **THEN** the statistics shows the same session with the same shots

#### Scenario: A running session survives a reload

- **WHEN** the test reloads `#/session/<id>` in the middle of a session
- **THEN** the session view with the numpad is visible, the session is still open and the previous shots are retained

#### Scenario: An ended session redirects to the statistics

- **WHEN** the test opens `#/session/<id>` of an already ended session
- **THEN** the app shows `#/statistik/<id>` with the summary instead of a dead session view

### Requirement: In-app back uses the history without double entries

The in-app back affordances (`#config-back` in the settings, `#back-to-setup` in the sessions list, `#stats-back` in the session summary) SHALL go back to an existing internal history entry instead of creating a new one. With a deep link without an internal predecessor, the current target SHALL be sensibly replaced (settings subpage → index, settings index → origin setup, statistics or sessions, sessions → setup, summary → setup), so that back subsequently leaves the app. In-place renders (sync status, countdown, autosave) may not create a history entry.

#### Scenario: Back from a subpage

- **WHEN** the test opens „Spracheingabe“ from the index and taps `#config-back`
- **THEN** the index is visible, the fragment is `#/einstellungen`, and the history length has grown by exactly one entry compared to opening the subpage (no further entry through back)

#### Scenario: Back from the index to the origin

- **WHEN** the test opens the settings from the statistics and taps `#config-back` in the index
- **THEN** the statistics is visible again (origin), not the setup

#### Scenario: Back from the index into the sessions list

- **WHEN** the test opens the settings from the sessions list and taps `#config-back` in the index
- **THEN** the sessions list is visible again (origin), not the setup

#### Scenario: Back into the sessions list without a new entry

- **WHEN** the test opens a session from the sessions list, reads the history length and taps `#stats-back`
- **THEN** the sessions list is visible again and the history length unchanged

#### Scenario: Back from the summary to the setup

- **WHEN** the test ends a session and taps `#stats-back` in the summary
- **THEN** the setup is visible again

#### Scenario: Deep-link back replaces instead of stacking

- **WHEN** the test opens `#/einstellungen/sync`, `#/sessions` or `#/statistik/<id>` directly and taps the respective back chevron
- **THEN** the settings index, the setup or the setup is visible and the history length unchanged (replace instead of push)

#### Scenario: In-place render creates no entry

- **WHEN** the test saves on the sync subpage or runs a connection test (render without screen change)
- **THEN** the history length stays unchanged and the fragment the same

#### Scenario: Draft survives index and subpage

- **WHEN** the test taps on a subpage, goes back to the index and opens the subpage again
- **THEN** the draft is still in the field

#### Scenario: Leaving the settings discards the draft

- **WHEN** the test leaves the settings via `#config-back` or browser back
- **THEN** the sessionStorage mirror is cleared and opening again shows the stored values

### Requirement: No visual changes and no new dependency

Routing SHALL change exclusively URL, history and the existing state flow. Markup, styles, server, service worker, manifest and the semantics of sessions, sync and export stay unchanged. No new runtime or build dependency is introduced.

#### Scenario: Bundle without a new dependency

- **WHEN** `cd app && npm run build` is executed
- **THEN** the build is successful, and `app/package.json` contains no new `dependencies`/`devDependencies` compared to the state before the change

#### Scenario: Existing flows unchanged

- **WHEN** the test starts a session, enters shots, ends it and uses the statistics as well as the clubs page
- **THEN** all screens behave as before; only URL and history are new
