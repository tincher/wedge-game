# Settings Screen Specification

## MODIFIED Requirements

### Requirement: Navigation und Zurück-Ziel

Die App SHALL jede Gruppe als eigene Unterseite mit einem Zurück-Button zum Index öffnen. Der Zurück-Button SHALL ein kompakter, einzeiliger 44×44-px-Chevron (`←`) mit dem zugänglichen Namen „Zurück“ sein; er MUST bei 390 px Breite nicht umbrechen. Der Titel (`h1`) SHALL auf allen Einstellungs-Screens horizontal exakt zentriert und einzeilig bleiben; die Kopfzeile SHALL auf allen fünf Screens dieselbe Höhe (57 px, ±1 px) haben. Der Zurück-Button des Index SHALL zum Ausgangspunkt der Einstellungen führen: wurde die Einstellungen aus der Statistik geöffnet, landet der Nutzer wieder in der Statistik; aus der Sessions-Liste wieder in der Sessions-Liste; aus dem Setup im Setup. Der Zurück-Button einer Unterseite SHALL immer zum Index führen, nie direkt zum Setup.

#### Scenario: Aus der Statistik geöffnet kehrt zur Statistik zurück

- **WHEN** der Nutzer die Einstellungen aus der Statistik öffnet und im Index Zurück tippt
- **THEN** landet er wieder in der Statistik, nicht im Setup

#### Scenario: Aus der Sessions-Liste geöffnet kehrt zur Liste zurück

- **WHEN** der Nutzer die Einstellungen aus der Sessions-Liste öffnet und im Index Zurück tippt
- **THEN** landet er wieder in der Sessions-Liste, nicht im Setup

#### Scenario: Unterseite kehrt zum Index zurück

- **WHEN** der Nutzer eine Unterseite (z. B. Einheit und Schwelle) öffnet und Zurück tippt
- **THEN** landet er im Einstellungs-Index

#### Scenario: Header bleibt bei 390 px einzeilig und zentriert

- **WHEN** der Nutzer bei 390×844 die Screens Einstellungen, Einheit und Schwelle, Spracheingabe, Daten, Sync und Schläger öffnet
- **THEN** ist die Kopfzeile jeweils 57 px (±1 px) hoch, der Zurück-Chevron einzeilig und der Titel-Mittelpunkt innerhalb von 1 px um die Viewport-Mitte
