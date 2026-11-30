# Session Stats Specification

## ADDED Requirements

### Requirement: Session identity in the summary

Directly below the page title and above the hit rate, the session summary SHALL show a meta line with club, date and duration. The meta line SHALL have the form `Schläger · Datum · Dauer`, e.g. `7er Eisen · Sa, 28. Nov · 12 min`. The shared header (`app/src/ui/viewHeader.js`) MUST stay unchanged for this: the title stays `Session-Zusammenfassung`, on one line and without a second line.

The club SHALL come from the `clubName` stored in the session. If it is missing or empty, `Unbekannter Schläger` SHALL appear. The date SHALL be formed from `startedAt` in the local time zone via `Intl.DateTimeFormat('de-DE')`, with short weekday, day and short month without trailing periods (`Sa, 28. Nov`); a new runtime dependency MUST NOT be introduced. The duration SHALL appear from `startedAt` and `endedAt` as a difference rounded to whole minutes (`12 min`); if the difference is below one minute, `unter 1 min` SHALL appear. If `endedAt` is missing or invalid or lies before `startedAt`, the duration segment MUST be dropped entirely and in particular `0 min` MUST NOT appear. If `startedAt` is missing or invalid, the date MUST be dropped; the line then shows only the segments actually present. Legacy data MUST NOT be supplemented with estimated values.

The meta line SHALL wrap instead of being truncated; an ellipsis MUST NOT be used. At 320 px width and at 200 % text size, the page MUST stay without horizontal overflow (`document.scrollWidth === document.clientWidth`) and the header MUST keep its existing one-line geometry (no second line, independent of the larger font). The heading SHALL be connected to the meta line via `aria-describedby`, so that it describes the view; as a group, the meta line SHALL carry a fully spelled-out description (e.g. `7er Eisen, Samstag, 28. November, 12 Minuten`), without additionally announcing the visible abbreviated text.

#### Scenario: Completed session names club, date and duration

- **WHEN** a session with club `7er Eisen`, started on Saturday, 28 November, and a duration of 12 minutes is opened
- **THEN** `7er Eisen · Sa, 28. Nov · 12 min` stands directly below the title, and below it follow the unit line, the tolerance line and the hit rate

#### Scenario: Date follows the local time zone

- **WHEN** `startedAt` is a timestamp that falls on Saturday, 28 November in the local time zone
- **THEN** the meta line names `Sa, 28. Nov`, independent of the UTC representation of the stored value

#### Scenario: Duration is rounded to minutes

- **WHEN** 12 minutes and 20 seconds lie between `startedAt` and `endedAt`
- **THEN** the meta line names `12 min`; at 40 seconds it names `unter 1 min`

#### Scenario: Open session invents no duration

- **WHEN** a session without `endedAt` is opened via `#/statistik/<id>`
- **THEN** the meta line contains club and date but no duration segment and nowhere `0 min`

#### Scenario: Invalid legacy data stays honest

- **WHEN** a session without a valid `startedAt` is opened
- **THEN** the meta line contains no date and no duration, but only the club or `Unbekannter Schläger`

#### Scenario: Missing club name

- **WHEN** a session without a stored `clubName` is opened
- **THEN** the meta line begins with `Unbekannter Schläger` and does not contain `undefined`

#### Scenario: Long club names wrap

- **WHEN** a session with a very long club name is opened at 320 px or at 390 px with a 200 % root font
- **THEN** `document.documentElement.scrollWidth` stays equal to `clientWidth`, the meta line wraps, and the header stays on one line without a second line (still 57 px high at 320 px)

#### Scenario: Screen readers get context without duplication

- **WHEN** a screen reader focuses the heading of the summary
- **THEN** it is described via `aria-describedby` with the meta line, whose group carries the fully spelled-out form `7er Eisen, Samstag, 28. November, 12 Minuten`, and the visible abbreviated text is not announced additionally
