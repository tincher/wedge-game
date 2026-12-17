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
