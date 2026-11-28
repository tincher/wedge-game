# Spec Delta

## MODIFIED Requirements

### Requirement: Sync-Status-Lebenszyklus

Neue Datensätze erhalten den Sync-Status `pending`. Der Übergang auf `synced` erfolgt ausschließlich nach erfolgreichem Sync mit Server-ACK (Capability `shot-sync`). Eine lokale Entfernung erfolgt ausschließlich durch die Aufbewahrungs-Logik derselben Capability (nur synced Sessions jenseits der Frist, nur im Modus "minimal local", nur nach erfolgreichem Server-Kontakt). Diese Capability SHALL niemals selbstständig Daten löschen oder den Sync-Status ändern.

#### Scenario: Neue Schläge sind ausstehend

- **WHEN** ein Schlag gespeichert wird
- **THEN** trägt er den Sync-Status `pending` und zählt als ausstehender Datensatz

#### Scenario: Markierung statt Löschung nach ACK

- **WHEN** der Server den Empfang eines Schlags bestätigt
- **THEN** wird der Schlag lokal als `synced` markiert und bleibt gespeichert; eine Entfernung ist nur über die Aufbewahrungs-Regeln von `shot-sync` möglich
