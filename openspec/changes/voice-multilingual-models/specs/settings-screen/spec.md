# Spec Delta

## ADDED Requirements

### Requirement: Speech models section in the settings

The settings page SHALL show a "Sprachmodelle" section with one row per available voice model (name in the model language, such as "Deutsch", "English", plus the language tag). Each row SHALL carry the status (not loaded / loading with progress indicator / loaded including size) and a single primary action: "Herunterladen" or "Löschen". Downloads and deletions may be triggered exclusively via these actions; an implicit download when enabling voice input or when starting a voice session MUST not take place.

#### Scenario: Model status is visible

- **WHEN** the user opens the settings and only the German model is loaded
- **THEN** the English row shows „Herunterladen" and the German row shows „Geladen" with size and „Löschen"

#### Scenario: Download with progress

- **WHEN** the user triggers "Herunterladen" for a model
- **THEN** the row shows progress without blocking other screens, and „Geladen" after completion

#### Scenario: Deleting with the next use immediately

- **WHEN** the user deletes a loaded model and then starts a voice session
- **THEN** the app behaves as without loaded models of that model (error message with a link, provided no other model is loaded)

#### Scenario: Enabling voice input loads nothing

- **WHEN** the user enables the "Spracheingabe" switch but has no model loaded
- **THEN** the model list stays unchanged (no download), and the hint about the model list appears where recognition reports the error
