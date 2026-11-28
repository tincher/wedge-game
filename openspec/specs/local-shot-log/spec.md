# Local Shot Log Specification

## Purpose

Speichert alle Übungsdaten offline-first und verlustfrei auf dem Gerät, damit sie später zuverlässig zum Server synchronisiert und erst nach Bestätigung lokal gelöscht werden können.

## Requirements

### Requirement: Dauerhafte lokale Persistenz

Sessions und Schläge MUST in IndexedDB auf dem Gerät gespeichert werden und App-Neustarts sowie Neuladen überstehen. Jeder Datensatz erhält eine client-generierte, eindeutige ID (UUID).

#### Scenario: Daten überstehen Neustart

- **WHEN** die App nach aufgezeichneten Schlägen geschlossen und wieder geöffnet wird
- **THEN** sind alle Sessions und Schläge mit denselben IDs wieder verfügbar

### Requirement: Vollständigkeit der Schlagdaten

Die App SHALL jeden Schlag vollständig speichern mit: Schlag-ID, Session-ID, Schläger-ID, Schlägername, Ziel-Distanz, Ist-Distanz, Einheit der Distanzen, Modus (Carry/Total), Zeitpunkt und Sync-Status.

#### Scenario: Gespeicherter Schlag ist vollständig

- **WHEN** ein bestätigter Schlag gespeichert wird
- **THEN** enthält der Datensatz alle genannten Felder mit korrekten Werten, einschließlich des Schlägernamens (z. B. "SW")

#### Scenario: Schlägername in der Statistik

- **WHEN** eine Session mit Schläger SW beendet und die Zusammenfassung angezeigt wird
- **THEN** zeigt die Statistik pro Schläger "SW" an, niemals "undefined"

#### Scenario: Alte Schläge ohne Schlägernamen

- **WHEN** ein Schlag vor Einführung des Schlägernamens gespeichert wurde und dessen Session angezeigt wird
- **THEN** wird der Schlägername aus der zugehörigen Session ergänzt, sodass kein "undefined" angezeigt wird

### Requirement: Einheitentreue

Distanz-Werte MUST in der Einheit gespeichert werden, in der sie eingegeben bzw. angesagt wurden, ohne Umrechnung. Umrechnungen erfolgen ausschließlich zur Anzeige.

#### Scenario: Yards bleiben Yards

- **WHEN** ein Schlag mit 75 Yards bei aktiver Einheit Yards gespeichert und später bei Einheit Meter gelesen wird
- **THEN** enthält der gespeicherte Datensatz weiterhin exakt den Wert 75 mit Einheit Yards

### Requirement: Sync-Status-Lebenszyklus

Neue Datensätze erhalten den Sync-Status `pending`. Der Übergang auf `synced` erfolgt ausschließlich nach erfolgreichem Sync mit Server-ACK (Capability `shot-sync`). Eine lokale Entfernung erfolgt ausschließlich durch die Aufbewahrungs-Logik derselben Capability (nur synced Sessions jenseits der Frist, nur im Modus "minimal local", nur nach erfolgreichem Server-Kontakt). Diese Capability SHALL niemals selbstständig Daten löschen oder den Sync-Status ändern.

#### Scenario: Neue Schläge sind ausstehend

- **WHEN** ein Schlag gespeichert wird
- **THEN** trägt er den Sync-Status `pending` und zählt als ausstehender Datensatz

#### Scenario: Markierung statt Löschung nach ACK

- **WHEN** der Server den Empfang eines Schlags bestätigt
- **THEN** wird der Schlag lokal als `synced` markiert und bleibt gespeichert; eine Entfernung ist nur über die Aufbewahrungs-Regeln von `shot-sync` möglich

### Requirement: Referentielle Integrität

Jeder Schlag MUSS einer existierenden laufenden oder beendeten Session zugeordnet sein. Das Löschen einzelner Schläge (Undo) SHALL andere Datensätze nicht beeinflussen.

#### Scenario: Schlag ohne Session ist nicht möglich

- **WHEN** kein Session-Kontext besteht
- **THEN** kann kein Schlag gespeichert werden
