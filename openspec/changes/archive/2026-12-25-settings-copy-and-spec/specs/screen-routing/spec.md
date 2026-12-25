# Spec Delta

## MODIFIED Requirements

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
| Unit and tolerance | `#/einstellungen/einheit` |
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

- **WHEN** the test opens the group „Schläger“, „Einheit und Toleranz“, „Spracheingabe“, „Daten“ or „Sync“ in the settings index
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

- **WHEN** the test opens the subpage „Einheit und Toleranz“ from the index, presses back and presses back again
- **THEN** it lands first on `#/einstellungen` (index) and then on `/` (setup)
