# Spec Delta

## Purpose

Exports practice data as CSV files – a single session or all locally stored sessions – raw-value faithful, self-describing and fully offline, so that it can be analysed externally or backed up.

## ADDED Requirements

### Requirement: Single export from the session summary

The session summary SHALL offer a button "CSV exportieren" that downloads exactly the shots of this session as a CSV file.

#### Scenario: Export one session

- **WHEN** the user taps "CSV exportieren" in the summary of a session with 10 shots
- **THEN** a CSV file with exactly these 10 shots (plus header) is downloaded

### Requirement: All-sessions export from the settings

The settings SHALL offer a button "Alle exportieren" that downloads all locally stored sessions (unsynced and synced) as one combined CSV file.

#### Scenario: Export all sessions

- **WHEN** the user taps "Alle exportieren" in the settings and 3 sessions with a total of 25 shots are stored locally
- **THEN** a CSV file with 25 shot rows (plus header) is downloaded, newest session first

#### Scenario: No sessions present

- **WHEN** the user taps "Alle exportieren" and no session is stored locally
- **THEN** the app shows an understandable notice and creates no file

### Requirement: One row per shot with session context

The export SHALL contain one row per shot, with repeated session metadata. Columns: `session_started`, `session_ended`, `club`, `mode`, `range_min`, `range_max`, `tolerance_mode`, `session_tolerance`, `tolerance_unit`, `shot_nr`, `target`, `actual`, `deviation`, `unit`, `within_threshold`, `synced`. Single and all-sessions export use the same schema.

#### Scenario: Schema is identical

- **WHEN** a single session and all sessions are exported
- **THEN** both files have the same columns in the same order

#### Scenario: Session without shots

- **WHEN** a session without shots is exported individually
- **THEN** the file contains only the header (no data rows)

### Requirement: Raw-value fidelity without rounding

The export SHALL output target and actual distance exactly as stored, in the shot's unit (`unit` column); rows may contain different units. `deviation` SHALL be the exact integer difference |actual − target| in the shot's unit. There is no conversion to the display unit and no rounding.

#### Scenario: Stored yards stay yards

- **WHEN** a shot with target 80 and actual 74 is stored in yards and the display unit is metres
- **THEN** the row contains target=80, actual=74, deviation=6, unit=yd

### Requirement: Self-describing tolerance and hit decision

Every row SHALL contain the tolerance of the associated session: `tolerance_mode` (`absolute`/`percent`), `session_tolerance` (value) and `tolerance_unit` (unit, filled in both modes). `within_threshold` SHALL be computed from the session's own threshold with an exact, unrounded check (absolute: deviation ≤ threshold; percentage: deviation ≤ target × value / 100), independent of the current settings.

#### Scenario: Hit from the session threshold

- **WHEN** a session with 10 % tolerance contains a shot with target 80/actual 74 and is exported
- **THEN** the row contains tolerance_mode=percent, session_tolerance=10, within_threshold=yes

#### Scenario: Settings do not change the export

- **WHEN** the user changes the global threshold after the session has ended and exports the session afterwards
- **THEN** within_threshold remains determined by the session threshold stored at start

### Requirement: CSV format and file names

The file SHALL be UTF-8 encoded, use comma as separator and dot as decimal mark, output timestamps in ISO 8601 format and contain a header row. Fields containing separators/quotation marks SHALL be quoted correctly. File names SHALL be `wedge-session-<datum>.csv` (single export) and `wedge-all-sessions-<datum>.csv` (all-sessions export).

#### Scenario: File is valid CSV

- **WHEN** an export file is opened in a spreadsheet
- **THEN** all columns appear correctly separated with header, without character-set problems

### Requirement: Offline availability

The export MUST work fully locally from the stored data, without network access.

#### Scenario: Export in airplane mode

- **WHEN** the device is in airplane mode and the user exports a session
- **THEN** the complete CSV file is generated correctly and downloaded
