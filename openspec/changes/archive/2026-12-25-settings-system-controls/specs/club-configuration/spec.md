# Spec Delta

## MODIFIED Requirements

### Requirement: Empty bag state

The app SHALL show an empty state with an explanation and exactly one primary CTA („+ Hinzufügen“) when no clubs exist, instead of an empty list next to an open form. The empty-state CTA SHALL be at least 44 px high and open the add form; while the list is empty, the header MUST NOT additionally render a second „+ Hinzufügen“ action. With at least one club, the header action „+ Hinzufügen“ remains the add action and the empty state disappears.

#### Scenario: Empty club list

- **WHEN** the user opens the clubs page without created clubs
- **THEN** an explanation appears (e.g. „Noch keine Schläger“) and exactly one „+ Hinzufügen“ CTA is visible, with no duplicate add action in the header, and the CTA is at least 44 px high

#### Scenario: Empty-state CTA opens the add form

- **WHEN** the user taps the empty-state „+ Hinzufügen“ CTA
- **THEN** the form opens with the title „Schläger hinzufügen“ and the action „Hinzufügen“

#### Scenario: Non-empty bag offers the header add action

- **WHEN** the user has created at least one club
- **THEN** the empty state is gone and the header „+ Hinzufügen“ action is visible as the add action
