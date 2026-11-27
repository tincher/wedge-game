# Spec Delta

## MODIFIED Requirements

### Requirement: Session-Setup

Beim Öffnen der App SHALL der Nutzer einen Schläger auswählen, die Distanz-Range bestätigen oder anpassen (vorbefüllt aus der Schläger-Konfiguration), den Modus Carry oder Total wählen (Default: Carry) und die Fehlschlag-Schwelle für diese Session bestätigen oder anpassen. Die Schwelle wird aus den Einstellungen vorbefüllt (Modus und Wert); ein absoluter Wert wird in die Einheit der Session umgerechnet. Danach beginnt die Session. Die Session SHALL Schwellen-Modus, -Wert und -Einheit dauerhaft bei sich speichern; nach dem Start sind sie unveränderlich. Eine nachträgliche Anpassung der Schwelle in der Session-Zusammenfassung ist nicht vorgesehen.

#### Scenario: Session mit Standardwerten starten

- **WHEN** der Nutzer einen Schläger auswählt und ohne Änderungen bestätigt
- **THEN** startet die Session mit der konfigurierten Range des Schlägers, dem Modus Carry und der in den Einstellungen konfigurierten Fehlschlag-Schwelle

#### Scenario: Range nur für diese Session anpassen

- **WHEN** der Nutzer im Setup die Range-Werte ändert, bevor er die Session startet
- **THEN** verwendet die Session die angepasste Range, ohne die gespeicherte Schläger-Konfiguration zu verändern

#### Scenario: Schwelle nur für diese Session anpassen

- **WHEN** der Nutzer im Setup den Schwellen-Modus oder -Wert ändert, bevor er die Session startet
- **THEN** verwendet die Session die angepasste Schwelle, ohne die gespeicherten Einstellungen zu verändern

#### Scenario: Schwelle wird Teil der Session

- **WHEN** eine Session mit angepasster Schwelle gestartet und später erneut geöffnet wird
- **THEN** ist die beim Start gewählte Schwelle (Modus, Wert, Einheit) unverändert mit der Session gespeichert

#### Scenario: Absolute Schwelle folgt der Session-Einheit

- **WHEN** der Default 5 m beträgt und eine Session in der Einheit Yards gestartet wird
- **THEN** wird der absolute Schwellenwert für diese Session in Yards gespeichert (exakte Umrechnung, keine Rundung des gespeicherten Werts)
