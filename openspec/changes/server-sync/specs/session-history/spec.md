# Spec Delta

## MODIFIED Requirements

### Requirement: Sessions-Übersicht

Die App SHALL eine Übersicht aller lokal gespeicherten Sessions anzeigen, neueste zuerst. Jeder Eintrag zeigt Startzeitpunkt, Schlägername, Modus (Carry/Total), die Range der Session und die Anzahl der gespeicherten Schläge. Bei ausgeschaltetem Sync oder Speichermodus "local first" sind das alle bisherigen Sessions; im Modus "minimal local" können synced Sessions jenseits der Aufbewahrungsfrist nach erfolgreichem Server-Kontakt lokal entfernt werden (Capability `shot-sync`) und erscheinen dann nicht mehr in der Übersicht.

#### Scenario: Übersicht listet alle Sessions

- **WHEN** der Nutzer die Sessions-Übersicht öffnet und 3 Sessions existieren
- **THEN** werden alle 3 Sessions angezeigt, sortiert nach Startzeitpunkt absteigend, jeweils mit Datum, Schläger, Modus, Range und Schlaganzahl

#### Scenario: Keine Sessions vorhanden

- **WHEN** der Nutzer die Sessions-Übersicht öffnet und noch keine Session gespeichert wurde
- **THEN** erscheint ein verständlicher Hinweis wie "Noch keine Sessions vorhanden"

#### Scenario: Aufbewahrung entfernt alte synced Sessions

- **WHEN** der Speichermodus "minimal local" ist und eine synced Session nach erfolgreichem Server-Kontakt jenseits der Frist liegt
- **THEN** erscheint diese Session nicht mehr in der Übersicht; alle übrigen Sessions bleiben unverändert sichtbar
