# Spec Delta

## MODIFIED Requirements

### Requirement: Fehlschlag-Schwelle konfigurieren

Die App SHALL die Fehlschlag-Schwelle als Default für neue Sessions konfigurierbar machen – bestehend aus Modus und Wert. Modus `absolut`: eine Distanz in der aktiven Anzeige-Einheit (Default 5 m), ganzzahlig. Modus `prozentual`: ein Anteil der Ziel-Distanz in Prozent, Dezimalwerte erlaubt (z. B. 7.5 %). Die Schwelle dient der Statistik-Auswertung und später der Fehlschlag-Definition im Training. Jede Session erhält beim Start eine eigene, unveränderliche Kopie der Schwelle (Capability `practice-session`).

#### Scenario: Schwelle ändern

- **WHEN** der Nutzer den Default-Wert oder -Modus der Fehlschlag-Schwelle in den Einstellungen ändert
- **THEN** verwendet jede neu gestartete Session die neue Schwelle als Vorbelegung; bereits laufende oder beendete Sessions behalten ihre gespeicherte Schwelle

#### Scenario: Prozentuale Schwelle konfigurieren

- **WHEN** der Nutzer den Modus auf prozentual setzt und 7.5 als Wert eingibt
- **THEN** ist der Default für neue Sessions eine Toleranz von 7.5 % der Ziel-Distanz

#### Scenario: Absolute Schwelle bleibt ganzzahlig

- **WHEN** der Nutzer im absoluten Modus einen nicht-ganzzahligen Wert eingibt
- **THEN** zeigt die App eine Fehlermeldung und speichert den Wert nicht
