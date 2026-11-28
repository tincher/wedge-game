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

### Requirement: Kennzahlen im Verlauf

Die Sessions-Übersicht SHALL oberhalb der Liste eine Kennzahlenzeile mit drei Karten zeigen, sobald mindestens eine abgeschlossene Session (`endedAt` gesetzt) existiert:

| Karte | Wert | Regel |
| --- | --- | --- |
| Sessions | Anzahl | abgeschlossene Sessions |
| Schläge | Summe | Schläge dieser abgeschlossenen Sessions |
| Innerhalb Schwelle | Prozent | gewichteter Anteil der Schläge innerhalb der Schwelle ihrer eigenen Session |

Jeder Schlag MUST gegen die unveränderliche Schwelle seiner Session (`toleranceMode`, `tolerance`, `toleranceUnit`) geprüft werden, nie gegen die aktuelle Einstellung. Die Quote SHALL über alle bewertbaren Schläge gewichtet sein (`round(innerhalb / bewertbar × 100)`), nicht als Mittel der Session-Prozente. Sessions ohne gültige Schwelle (Altdaten) SHALL bei „Sessions“ und „Schläge“ mitzählen, aber nicht in die Quote eingehen; nur wenn solche Schläge existieren, SHALL unter den Karten der leise Hinweis „Altdaten ohne Schwelle zählen nur bei den Schlägen.“ erscheinen. Ohne bewertbare Schläge SHALL die dritte Karte `–` statt `0 %` zeigen. Eine Ø-Abweichung über Sessions hinweg MUST NOT angezeigt werden, weil sie Schläger, Ziele und Einheiten mischt. Ohne abgeschlossene Session SHALL keine Kennzahlenzeile erscheinen; Liste und Leerzustand bleiben unverändert. Alle Werte MUST lokal ohne Netzwerk berechnet werden.

#### Scenario: Zwei abgeschlossene Sessions ergeben die Kennzahlen

- **WHEN** der Nutzer zwei abgeschlossene Sessions mit je einem Schlag innerhalb der jeweiligen Schwelle hat und die Sessions-Übersicht öffnet
- **THEN** zeigen die Karten „Sessions“ 2, „Schläge“ 2 und „Innerhalb Schwelle“ 100 %

#### Scenario: Offene Sessions zählen nicht

- **WHEN** eine Session noch kein `endedAt` hat (jünger als 24 Stunden) und der Nutzer die Sessions-Übersicht öffnet
- **THEN** fehlt diese Session in „Sessions“, „Schläge“ und der Trefferquote, erscheint aber weiterhin in der Liste

#### Scenario: Altdaten ohne Schwelle zählen nur bei den Schlägen

- **WHEN** eine abgeschlossene Session keine gültige Schwelle besitzt und Schläge enthält
- **THEN** erhöhen ihre Schläge „Sessions“ und „Schläge“, nicht aber die Trefferquote, und unter den Karten steht „Altdaten ohne Schwelle zählen nur bei den Schlägen.“

#### Scenario: Keine abgeschlossene Session

- **WHEN** nur offene Sessions oder gar keine Session existiert
- **THEN** erscheint keine Kennzahlenzeile, sondern nur die Liste bzw. der Leerzustand

#### Scenario: Keine bewertbaren Schläge

- **WHEN** abgeschlossene Sessions existieren, aber keine Schläge mit gültiger Schwelle
- **THEN** zeigt die Karte „Innerhalb Schwelle“ `–` statt `0 %`

#### Scenario: Kennzahlen funktionieren offline

- **WHEN** das Gerät im Flugmodus ist und der Nutzer die Sessions-Übersicht öffnet
- **THEN** werden Kennzahlen und Liste ausschließlich aus den lokal gespeicherten Daten berechnet

#### Scenario: Kennzahlen folgen einer Schlag-Korrektur

- **WHEN** der Nutzer in der Zusammenfassung einen Schlag löscht oder korrigiert und mit dem Chevron in die Sessions-Übersicht zurückgeht
- **THEN** zeigen die Karten die aktualisierte Schlagzahl und Trefferquote derselben Datenbank

### Requirement: Navigation zur Übersicht

Die Sessions-Übersicht SHALL sowohl vom Session-Setup (Startseite) als auch von der Session-Zusammenfassung aus erreichbar sein. Der Kopf SHALL dem Einstellungs-Muster folgen: ein 44×44-px-Zurück-Chevron (`←`, zugänglicher Name „Zurück“) links, ein zentrierter, einzeiliger Titel „Deine Sessions“ und eine Kopfzeile von 57 px (±1 px). Der Chevron SHALL zum Setup zurückführen, ohne einen neuen History-Eintrag anzulegen. Im Fuß SHALL „Neue Session“ die einzige primäre Aktion bleiben; darunter SHALL „Einstellungen“ als sekundäre Aktion die Einstellungen öffnen.

#### Scenario: Öffnen vom Setup

- **WHEN** der Nutzer im Setup auf „Sessions“ tippt
- **THEN** wird die Sessions-Übersicht angezeigt

#### Scenario: Öffnen von der Zusammenfassung

- **WHEN** der Nutzer in der Session-Zusammenfassung den Zurück-Chevron tippt
- **THEN** wird die Sessions-Übersicht angezeigt

#### Scenario: Zurück zum Setup

- **WHEN** der Nutzer die Sessions-Übersicht vom Setup öffnet und den Zurück-Chevron tippt
- **THEN** ist wieder das Setup sichtbar und die History-Länge unverändert

#### Scenario: Einstellungen aus dem Fuß

- **WHEN** der Nutzer in der Sessions-Übersicht „Einstellungen“ tippt und im Index den Zurück-Chevron tippt
- **THEN** ist wieder die Sessions-Übersicht sichtbar

#### Scenario: Kopf-Geometrie bei 390 px

- **WHEN** der Test die Sessions-Übersicht bei 390×844 öffnet
- **THEN** ist die Kopfzeile 57 px (±1 px) hoch, der Chevron 44×44 px ohne Umbruch und der Titel-Mittelpunkt innerhalb 1 px um die Viewport-Mitte

#### Scenario: Fokus nach Navigation

- **WHEN** der Nutzer vom Setup in die Sessions-Übersicht wechselt
- **THEN** ist die sichtbare `h1` das fokussierte Element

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
