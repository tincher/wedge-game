# Spec Delta

## ADDED Requirements

### Requirement: Selection of the display language

The settings page SHALL offer a selection for the display language with the options "Deutsch" and "English" (labelled natively, independent of the currently active language). The selection SHALL show the active language immediately on switching (without a reload, without a confirmation button) and persist it. The index summary of the settings SHALL name the currently active display language.

#### Scenario: Choosing a language takes effect immediately

- **WHEN** the user changes the display language from "Deutsch" to "English" in the settings
- **THEN** the interface is English without a reload, and when returning to the settings index the summary shows "English"

#### Scenario: Native names stay constant

- **WHEN** the interface is English
- **THEN** the options of the language selection are still called "Deutsch" and "English"

## MODIFIED Requirements

### Requirement: Autosave for unit, threshold and voice

The app SHALL save changes to the display unit, the failure threshold (mode and value), the display language and voice input automatically after a short delay (debounce, about 400 ms), without a save button. After a successful save, a visible „Gespeichert" feedback SHALL appear in an `aria-live="polite"` line. The index summary SHALL show the stored change when navigating back.

#### Scenario: Changing the unit saves automatically with feedback

- **WHEN** the user opens unit and threshold, changes the unit and goes back
- **THEN** the change is saved, the summary updated, and a saved feedback (aria-live polite) was visible

#### Scenario: Changing the threshold saves without a button

- **WHEN** the user enters a valid threshold value and the debounce delay passes
- **THEN** the value is saved and the saved feedback visible, without a save button being clicked

#### Scenario: Changing the display language saves automatically

- **WHEN** the user changes the display language and the debounce delay passes
- **THEN** the language choice is saved without a save button being clicked, and the saved feedback was visible
