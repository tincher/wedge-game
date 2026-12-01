# internationalization Specification

## Purpose
The "Internationalization" capability defines how the app determines its display language, provides translated texts and binds formats to the active language. The goal is that a user can use the app fully in German or English – offline, without a reload and without user data being translated. Error and diagnostic messages are exempt from this: they appear exclusively in English in every UI language.

## Requirements

### Requirement: All visible UI texts come from language catalogs

All texts displayed by the app – screen labels, buttons, hints, status messages, dialogs, aria labels and the `noscript` hint – SHALL come from language-dependent catalogs that exist completely in German and English. Error and diagnostic messages come from a separate, English-only source that is merged into both language catalogs (see "Error and diagnostic messages are always English"). The catalogs of all languages SHALL ship with the app bundle; no network access MUST occur for the text output. If a key is missing in the active language, the app SHALL show the English text, but never a key name or an empty area.

#### Scenario: Fully German interface

- **WHEN** the app displays any screen with the active language German
- **THEN** all labels, hints and status messages are German, while error and diagnostic messages are English

#### Scenario: Fully English interface

- **WHEN** the app displays any screen with the active language English
- **THEN** all labels, hints, status and error messages are English, and no German string appears

#### Scenario: Missing key falls back to English

- **WHEN** a text is missing in the active language but exists in the English catalog
- **THEN** the app shows the English text

#### Scenario: Texts are available offline

- **WHEN** the app is started and used in airplane mode
- **THEN** all texts are rendered from the shipped catalog, without any network access

### Requirement: Error and diagnostic messages are always English

Error and diagnostic messages of the app SHALL appear exclusively in English, regardless of the display language. This includes failures (sync, server export, connection test, saving), warnings, timeouts, offline and unreachable notices, invalid input and form validation, unsupported states, boot/watchdog diagnostics, voice runtime errors as well as technical detail texts. The texts SHALL come from exactly one English source (separate `errors` catalog, merged into both language catalogs), so that the German and the English interface show the same text. All surrounding texts stay localized: labels, buttons, field names, dialog titles, empty states, success confirmations and status/progress lines of normal operation (e.g. „Synchronisiere …", „Offline-fähig"). User data in messages (such as a session ID or a received error text) is not translated.

#### Scenario: Failed sync in the German interface

- **WHEN** the interface is German and a sync fails at the server
- **THEN** the error notice shows an English text (e.g. "Sync refused: check server URL and secret. Data stays local.") without a German fragment, while the surrounding settings labels stay German

#### Scenario: Failed server export in the German interface

- **WHEN** the interface is German and the server export fails (unreachable, 401 or 404)
- **THEN** the export message names the English error text (e.g. "Export not authorized (401) – check the shared secret.") and no German error fragment

#### Scenario: Success and status messages stay localized

- **WHEN** the interface is German and a sync successfully transfers two records
- **THEN** the confirmation is German („2 Datensätze synchronisiert."), and progress lines such as „Synchronisiere …" stay German as well

#### Scenario: Same error text in both UI languages

- **WHEN** the same error occurs once with the German and once with the English interface
- **THEN** the displayed error text is identical and English

#### Scenario: Validation error in the German interface

- **WHEN** the user enters an invalid tolerance or club range with the German interface
- **THEN** the validation message is English (e.g. "Min must be less than Max."), while field names and buttons stay German

#### Scenario: Watchdog diagnosis in the German interface

- **WHEN** the app does not load in time with the German browser language and the watchdog shows the error surface
- **THEN** the heading, cause and detail line of the error surface are English, while the loading line and the „Erneut laden" button stay German

### Requirement: Language detection via browser language and user decision

Without a stored explicit language choice, the app SHALL determine the display language from the browser language at start: `de*` means German, everything else English. A choice made in the settings SHALL be persisted and override every detection; for an existing installation without a previous choice, detection SHALL be applied exactly once at the next start. The language SHALL be persisted as part of the app settings and sent to the server with the rest of the settings payload during settings sync; incoming server data MUST never override the device choice.

#### Scenario: First start with German browser language

- **WHEN** the app is started for the first time with `navigator.language` `de-DE` and no stored choice exists
- **THEN** the interface is German

#### Scenario: First start with another browser language

- **WHEN** the app is started for the first time with `navigator.language` `fr-FR` (or `en-US`) and no stored choice exists
- **THEN** the interface is English

#### Scenario: Choice survives a restart

- **WHEN** the user has chosen English and closes and reopens the app
- **THEN** the interface stays English, regardless of the browser language

#### Scenario: Update start of an existing installation

- **WHEN** an existing installation starts for the first time after the update, the user never chose a language, and the browser language is English
- **THEN** the interface switches to English on the first start, but stays German if the user chooses German afterwards

### Requirement: Language switching without a reload

A change of the display language SHALL take effect immediately without reloading the app: the currently visible screen and all following screens SHALL be rendered in the new language, and the document's `lang` attribute SHALL follow the active language.

#### Scenario: Switching in the settings

- **WHEN** the user changes the language from German to English in the settings
- **THEN** the settings labels are English without a reload, and navigating back also shows English screens

#### Scenario: Document attribute follows the language

- **WHEN** the active language is English
- **THEN** the document carries `lang="en"`; with the German interface `lang="de"`

### Requirement: Date, number and sorting formats follow the active language

Date/time values, number formats and alphabetical sorting SHALL use the Intl formats of the active language; fixed language tags in formatting and sorting calls are not permitted. Stored values, units (yd/m) and conversions MUST stay unchanged.

#### Scenario: Date format switches along

- **WHEN** a session date (30 November 2026, 15:30) is displayed in the session history
- **THEN** it appears as „30.11.2026, 15:30" in German and in the English date format (e.g. "Nov 30, 2026, 3:30 PM") in English

#### Scenario: Decimal separator follows the language

- **WHEN** the distance 1.5 yd is displayed
- **THEN** it reads „1,5" in German and "1.5" in English in the interface

#### Scenario: Sorting uses the language collation

- **WHEN** names (such as club names or session titles) are displayed sorted alphabetically
- **THEN** the sorting follows the collation of the active language, without changing the order of stored timestamp sorts

### Requirement: User data stays untranslated

Content entered by users – club names, session names, notes and recorded values – SHALL stay unchanged across a language change; the app translates exclusively texts it produces itself.

#### Scenario: Club name keeps its language

- **WHEN** a club named „7er Eisen" exists and the UI language is switched to English
- **THEN** the displayed name stays „7er Eisen"
