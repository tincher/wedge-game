# Session History Specification

## Purpose

Übersicht über alle bisherigen Sessions, damit der Nutzer nachträglich auf den Rückblick (Statistik und Schläge) jeder Session zugreifen kann – auch lange nach dem Beenden.

## Requirements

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

### Requirement: Navigation zur Übersicht

Die Sessions-Übersicht SHALL sowohl vom Session-Setup (Startseite) als auch von der Session-Zusammenfassung aus erreichbar sein.

#### Scenario: Öffnen vom Setup

- **WHEN** der Nutzer im Setup auf "Sessions" tippt
- **THEN** wird die Sessions-Übersicht angezeigt

#### Scenario: Öffnen von der Zusammenfassung

- **WHEN** der Nutzer in der Session-Zusammenfassung auf "Alle Sessions" tippt
- **THEN** wird die Sessions-Übersicht angezeigt

### Requirement: Rückblick vergangener Sessions

Ein Tippen auf einen Eintrag der Sessions-Übersicht SHALL die Session-Zusammenfassung (Statistik und Schlagliste gemäß Capability `session-stats`) genau dieser Session öffnen.

#### Scenario: Vergangene Session öffnen

- **WHEN** der Nutzer in der Übersicht auf eine beendete Session tippt
- **THEN** wird die Statistik-Ansicht dieser Session mit allen gespeicherten Schlägen angezeigt, inklusive Bearbeiten/Löschen der Schläge

### Requirement: Offline-Verfügbarkeit

Die Sessions-Übersicht und der Rückblick vergangener Sessions MUST vollständig lokal aus den gespeicherten Daten berechnet werden, ohne Netzwerkzugriff.

#### Scenario: Historie im Flugmodus

- **WHEN** das Gerät im Flugmodus ist und der Nutzer die Sessions-Übersicht öffnet und eine vergangene Session anzeigt
- **THEN** werden Liste und Rückblick korrekt aus den lokal gespeicherten Daten angezeigt
