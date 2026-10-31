# Spec Delta

## Purpose

Steuert die Ziel-Ansage mit einem vom Server geladenen, lokal gespeicherten Modell: Distanzen mit hoher Fehlschlag-Häufigkeit werden häufiger zum Üben vorgeschlagen – offline nutzbar, mit Random-Fallback und transparenter Statusanzeige.

## ADDED Requirements

### Requirement: Modell-Download per Knopfdruck

Im Session-Setup SHALL die App einen Button zum Laden des aktuellen Modells für den gewählten Schläger bereitstellen (`GET /api/model/{club_id}` der konfigurierten Server-URL). Ein erfolgreich geladenes Modell wird lokal in IndexedDB gespeichert; ein erneutes Laden ersetzt das bisherige. Der Download erfordert Netzwerk, die Nutzung danach nicht.

#### Scenario: Modell erfolgreich laden

- **WHEN** der Server ein Modell für den Schläger bereitstellt und der Nutzer den Laden-Button betätigt
- **THEN** wird das Modell lokal gespeichert und die Statusanzeige zeigt Erzeugungsdatum und Stichprobengröße des Modells

#### Scenario: Kein Modell auf dem Server

- **WHEN** der Server mit HTTP 404 antwortet
- **THEN** zeigt die App einen verständlichen Hinweis ("Noch kein Modell verfügbar"), ein eventuell vorhandenes älteres lokales Modell bleibt erhalten und nutzbar

#### Scenario: Download schlägt fehl

- **WHEN** der Server nicht erreichbar ist
- **THEN** zeigt die App eine Fehlermeldung und das lokale Modell (falls vorhanden) bleibt unverändert aktiv

### Requirement: Gewichtete Ziel-Auswahl

Ist für den aktiven Schläger ein Modell vorhanden, SHALL die App die Ziel-Distanz entsprechend den Modell-Gewichten ziehen. Die gezogene Distanz liegt immer innerhalb des im Modell abgedeckten Bereichs.

#### Scenario: Häufig verfehlte Distanz wird häufiger angesagt

- **WHEN** das Modell für Distanz 80 m ein deutlich höheres Gewicht trägt als für 100 m und viele Ziel-Ansagen erfolgen
- **THEN** wird 80 m (bzw. dessen Anzeige-Äquivalent) signifikant häufiger angesagt als 100 m

#### Scenario: Ansage bleibt im Modell-Bereich

- **WHEN** eine Ziel-Distanz per Modell gezogen wird
- **THEN** liegt sie innerhalb der Distanz-Range, die das Modell abdeckt

### Requirement: Random-Fallback ohne Modell

Ist kein Modell für den aktiven Schläger vorhanden, MUST die Ziel-Auswahl gleichverteilt zufällig aus der konfigurierten Range erfolgen (Verhalten gemäß `practice-session`).

#### Scenario: Kein Modell geladen

- **WHEN** für den Schläger kein lokales Modell existiert und eine Ziel-Ansage erfolgt
- **THEN** wird die Distanz uniform zufällig aus der Range gezogen

### Requirement: Anzeige in aktiver Einheit

Die modellgestützte Ziel-Distanz (Basiseinheit Meter) SHALL für Ansage und Anzeige in die aktive Anzeige-Einheit umgerechnet und ganzzahlig gerundet werden.

#### Scenario: Modell in Metern, Anzeige in Yards

- **WHEN** das Modell die Distanz 80 m liefert und die Anzeige-Einheit Yards ist
- **THEN** sagt und zeigt die App 87 Yards an

### Requirement: Modell-Status und Transparenz

Die App SHALL im Session-Setup anzeigen, ob ein Modell aktiv ist, inklusive Erzeugungsdatum und Stichprobengröße. Weicht die vom Modell abgedeckte Range von der aktuell konfigurierten Range ab, SHALL ein Hinweis angezeigt werden.

#### Scenario: Status sichtbar

- **WHEN** ein Modell aktiv ist und der Nutzer das Session-Setup öffnet
- **THEN** sieht er "Modell aktiv", das Erzeugungsdatum und die Anzahl der Trainings-Schläge

### Requirement: Aufzeichnung bleibt unverändert

Modellgestützte Schläge MUST wie bisher mit Ziel- und Ist-Distanz lokal aufgezeichnet werden (Sync-Status `pending`). Die App SHALL keinerlei Training oder Modell-Aktualisierung durchführen.

#### Scenario: Modellgestützter Schlag wird aufgezeichnet

- **WHEN** ein Schlag auf eine modellgestützte Ansage hin gespielt und bestätigt wird
- **THEN** ist er wie jeder andere Schlag lokal mit allen Pflichtfeldern und Status `pending` gespeichert

### Requirement: Offline-Nutzung des Modells

Ein geladenes Modell SHALL ohne Netzwerkverbindung für Ziel-Ansagen nutzbar sein.

#### Scenario: Modell-Ansagen im Flugmodus

- **WHEN** das Modell zuvor geladen wurde und das Gerät im Flugmodus ist
- **THEN** erfolgen die Ziel-Ansagen weiterhin modellgestützt
