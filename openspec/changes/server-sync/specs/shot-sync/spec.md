# Spec Delta

## Purpose

Überträgt die lokal aufgezeichneten Übungsdaten auf Knopfdruck zum Heimserver und löscht sie lokal erst, nachdem der Server den Empfang gesichert bestätigt hat – ein Datenverlust ist dabei ausgeschlossen.

## ADDED Requirements

### Requirement: Manueller Upload mit Fortschritt

Die App SHALL einen Upload-Button bereitstellen, der die Anzahl ausstehender Datensätze anzeigt und auf Betätigung alle `pending`-Datensätze (Clubs, Sessions, Schläge) als Batch an die konfigurierte Server-URL sendet. Während des Uploads ist der Button deaktiviert.

#### Scenario: Upload zeigt ausstehende Anzahl

- **WHEN** 15 Schläge in 2 Sessions lokal als `pending` gespeichert sind
- **THEN** zeigt der Sync-Bereich die Anzahl der ausstehenden Datensätze an und der Button startet den Upload

### Requirement: Bestätigungsbasierte lokale Löschung

Nach erfolgreicher Antwort (HTTP 200 mit ACK-Listen) SHALL die App lokal exakt die Datensätze löschen, deren IDs in den ACK-Listen enthalten sind – und niemals andere. Die Löschung erfolgt erst nach vollständigem Empfang und erfolgreicher Auswertung der Antwort.

#### Scenario: Nur bestätigte Datensätze werden gelöscht

- **WHEN** der Server 10 von 15 gesendeten Schlag-IDs bestätigt
- **THEN** löscht die App lokal genau diese 10 Schläge und behält die übrigen 5 als `pending`

#### Scenario: Erfolgreicher Voll-Upload

- **WHEN** alle gesendeten IDs bestätigt wurden
- **THEN** sind lokal keine `pending`-Datensätze mehr vorhanden und die App zeigt eine Erfolgsmeldung mit Zeitpunkt und Anzahl

### Requirement: Kein Datenverlust bei Fehlern

Bei Netzwerkfehlern, Timeouts, HTTP-Fehlerstatus, ungültigen oder unvollständigen Antworten MUST die App alle lokalen Daten unverändert behalten und eine verständliche Fehlermeldung anzeigen; ein erneuter Upload bleibt möglich.

#### Scenario: Upload im Flugmodus schlägt fehl

- **WHEN** der Upload bei ausgeschaltetem Netzwerk gestartet wird
- **THEN** zeigt die App eine Fehlermeldung und alle Datensätze bleiben lokal als `pending` erhalten

### Requirement: Konfigurierbare Server-Adresse

Die App SHALL die Server-URL in den Einstellungen konfigurierbar machen (Default `http://wedge.internal`) und einen Verbindungstest anbieten, der den Health-Endpunkt aufruft und das Ergebnis anzeigt.

#### Scenario: Verbindungstest erfolgreich

- **WHEN** der Nutzer im Heimnetz den Verbindungstest auslöst
- **THEN** zeigt die App an, dass der Server erreichbar ist

#### Scenario: Server nicht erreichbar

- **WHEN** der Verbindungstest außerhalb des Heimnetzes ausgelöst wird
- **THEN** zeigt die App eine verständliche Fehlermeldung, ohne etwas an den lokalen Daten zu ändern

### Requirement: Sync-Status-Anzeige

Die App SHALL den Zeitpunkt und die Anzahl der Datensätze des letzten erfolgreichen Uploads dauerhaft anzeigen.

#### Scenario: Letzter Sync sichtbar

- **WHEN** der Nutzer den Sync-Bereich nach einem erfolgreichen Upload öffnet
- **THEN** sieht er Zeitpunkt und Anzahl der zuletzt übertragenen Datensätze, auch nach einem App-Neustart
