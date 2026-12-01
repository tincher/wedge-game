# Spec Delta

## ADDED Requirements

### Requirement: Boot texts follow the browser language

All static texts of the boot phase (loading line, action labels, `noscript` hint) SHALL appear in German or English, determined by the browser language (`de*` → German, otherwise English); the decision MUST be possible without network access and without a loaded app module. Error and diagnostic texts of the boot error surface (heading, cause, escalation, detail line, technical details) SHALL, by contrast, be English regardless of the browser language and come from the same English source as the app errors (see `internationalization`). Once the app has rendered, the boot text language SHALL follow the active UI language. The `lang` attribute of the delivered HTML SHALL match the detected language before the first app render.

#### Scenario: English browser shows an English loading line

- **WHEN** the app is loaded with browser language `en-US` and the app module has not run yet
- **THEN** the boot display shows its loading line in English, and the document carries `lang="en"`

#### Scenario: German browser unchanged

- **WHEN** the app is loaded with browser language `de-DE`
- **THEN** the boot display shows „Wird geladen …" as before

#### Scenario: Without JavaScript the bilingual explanation remains

- **WHEN** JavaScript is disabled
- **THEN** the `noscript` page explains in German and English that Wedge Game requires JavaScript

#### Scenario: Watchdog errors are always English

- **WHEN** the boot watchdog shows the error surface after a timeout, regardless of whether the browser language is German or English
- **THEN** the heading, explanation and detail line of the error surface are English, while the loading line follows the browser language and the "Erneut laden" action stays localized; raw error text remains exclusively in the details area
