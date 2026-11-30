# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E suite covers live resuming and KPI scope

The Playwright spec `app/e2e/history-resume.spec.js` SHALL check the P0 contract on the built bundle: an open session is marked `Läuft` in the hub, its click and the banner open `#/session/<id>` instead of the statistics, and the key figures still count only completed sessions but state the open one via `N abgeschlossen · M offen`. The spec sets the viewport to 390×844, uses `installVoiceMocks` and `startSession` from `app/e2e/helpers/voiceMocks.js`, `openSettings`, `addClub` and `readStore` from `app/e2e/helpers/settings.js` as well as `readSession` from `app/e2e/helpers/sessionData.js`. The live session is started via the real UI and given a shot; completed sessions are ended via the UI or created deterministically via the fixture helper in `sessionData.js`. The assertions MUST prove that the session still has `endedAt == null` in IndexedDB and that no statistics view appears.

#### Scenario: Open row resumes the session

- **WHEN** the test starts a session, stores a shot, returns to the overview and taps the live row
- **THEN** the fragment reads `#/session/<id>`, the numpad is visible, `.stats-view` has the counter 0, and `readSession` delivers `endedAt: null`

#### Scenario: Banner resumes the newest open session

- **WHEN** only one open session exists and the test opens the overview
- **THEN** `#history-live-banner` is visible, its text matches `Session läuft seit \d{2}:\d{2} · Fortsetzen`, and a click opens the same `#/session/<id>` URL as the live row

#### Scenario: KPI counts completed sessions and states the open one

- **WHEN** two sessions are ended and a third is open and the test opens the overview
- **THEN** the cards show `Abgeschlossen` 2, `Schläge` 2 and `Trefferquote` 100 %, above the cards `2 abgeschlossen · 1 offen` stands, and the open row shows `Läuft · 1 Schlag`

#### Scenario: Completed row still opens the summary

- **WHEN** the test taps a row with `endedAt`
- **THEN** `.stats-view` is visible and the fragment reads `#/statistik/<id>`

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `history-resume.spec.js`

### Requirement: E2E suite covers KPI base, threshold, row result, grouping and empty state

The Playwright spec `app/e2e/history-resume.spec.js` SHALL check the P1 information architecture: the hit rate names `X von Y Schlägen` and a uniform threshold (`± <Wert> <Einheit>`) or `Schwellen je Session`; every completed row carries `X von Y in Schwelle`; the list groups by day by default and can be regrouped via `Neueste` / `Schläger`; the empty state teaches the next step and leads to the club page without clubs. For deterministic thresholds and shot counts the spec uses the fixture helper in `app/e2e/helpers/sessionData.js`; the live/UI helpers remain `installVoiceMocks`, `startSession`, `openSettings`, `addClub` and `readStore`.

#### Scenario: Hit rate names base and uniform threshold

- **WHEN** a completed session with two scorable shots, one hit and the threshold 5 yd is shown in the hub
- **THEN** the card `Trefferquote` shows `50 %`, the base `1 von 2 Schlägen` and the threshold `± 5 yd`

#### Scenario: Mixed thresholds are named as such

- **WHEN** two completed sessions with different thresholds are shown in the hub
- **THEN** the card `Trefferquote` shows `Schwellen je Session` instead of a single threshold value

#### Scenario: Every completed row carries its result

- **WHEN** a completed session with two scorable shots and one hit stands in the list
- **THEN** its row contains `1 von 2 in Schwelle`

#### Scenario: Neueste groups by day, Schläger groups by club

- **WHEN** sessions from today, yesterday, this week and older with the clubs `9i` and `PW` exist and the test opens the overview
- **THEN** `Neueste` is active and the groups `Heute`, `Gestern`, `Diese Woche`, `Älter` appear in this order; after a click on `Schläger`, group headings with `9i` and `PW` appear, and the group with the newest session stands at the top

#### Scenario: Empty state with clubs explains the first start

- **WHEN** no session but one club exists and the test opens the overview
- **THEN** `Noch keine Sessions`, the sentence `Eine Session trainiert die Ziel-Distanzen eines Schlägers. Danach siehst du hier Trefferquote und Verlauf.`, the sentence `Starte deine erste Session – die App sagt die Distanz an.` and the primary action `Neue Session` stand on the screen

#### Scenario: Empty state without clubs leads to the club page

- **WHEN** neither session nor club exists and the test opens the overview
- **THEN** `Lege zuerst einen Schläger an. Ohne Schläger kann keine Session starten.` stands there, `Neue Session` is missing, and a click on `Ersten Schläger anlegen` opens `#/einstellungen/schlaeger`

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `history-resume.spec.js` and the updated `navigation-hub.spec.js`

### Requirement: E2E suite covers 200 % text size in the hub

The Playwright spec `app/e2e/history-resume.spec.js` SHALL check the hub at 390×844 and root font size 32 px. It measures the header with `boundingBox()`/`getBoundingClientRect()` (title text and chevron must not overlap, the title stays fully visible), checks the one-column stacked key figures and renders at least nine sessions to prove `document.scrollWidth === document.clientWidth`. The nine sessions are created via the fixture helper in `app/e2e/helpers/sessionData.js`; the UI helpers from `voiceMocks.js` and `settings.js` stay unchanged.

#### Scenario: Title does not overlap the chevron at 200 %

- **WHEN** the test opens the sessions overview at 390 px and root 32 px
- **THEN** the back chevron ends before the visible title text, the title is fully visible and on one line, and the page has no horizontal overflow

#### Scenario: Key figures stack at 200 %

- **WHEN** the test renders the key figure row at 390 px and root 32 px
- **THEN** the three cards stand one below the other, each card lies within the 16-px gutter spacing, and no label is truncated

#### Scenario: Nine rows stay without horizontal overflow

- **WHEN** the test renders nine sessions at 390 px and root 32 px
- **THEN** `document.scrollWidth` equals `document.clientWidth`, and the rows overlap neither title nor key figures

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `history-resume.spec.js`
