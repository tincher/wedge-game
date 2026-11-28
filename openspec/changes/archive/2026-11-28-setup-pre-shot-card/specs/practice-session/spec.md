## MODIFIED Requirements

### Requirement: Session-Setup

Beim Öffnen der App SHALL der Nutzer eine Pre-Shot-Karte sehen, die die startende Session in einem Blick zusammenfasst: Schläger, aktive Range in der Anzeige-Einheit als Display-Zahl, Modus Carry oder Total und die Toleranz. Die Karte SHALL genau eine primäre Aktion am unteren Ende der Spalte führen, die die Session startet; sie MUST ohne Scrollen erreichbar sein, solange die Karte vollständig sichtbar ist, und SHALL `env(safe-area-inset-bottom)` berücksichtigen.

Die Karte SHALL mit den Werten der zuletzt abgeschlossenen Session vorbelegt sein (Schläger, Range, Modus, Toleranz) und diese Herkunft sichtbar ausweisen (z. B. „Wie letzte Session“). Existiert keine abgeschlossene Session, SHALL der zuletzt benutzte Schläger vorbelegt werden, ersatzweise der erste konfigurierte Schläger, jeweils mit seiner gespeicherten Range und dem Modus Carry. Ein Tipp auf die primäre Aktion SHALL die angezeigte Session starten, ohne weiteren Bestätigungsschritt.

Schläger, Range, Modus und Toleranz SHALL über benannte Änderungswege erreichbar sein („Schläger ändern“, „Range anpassen“, Segmentauswahl, „Toleranz ändern“). Die Range-Felder SHALL erst nach dem Öffnen von „Range anpassen“ sichtbar sein und mit der Range des gewählten Schlägers vorbelegt werden; eine geänderte Range SHALL als „angepasst“ markiert, mit „zurücksetzen“ auf die gespeicherte Schläger-Range rückführbar und ausdrücklich als nur für diese Session gültig gekennzeichnet sein. Die Toleranz SHALL als read-only Zeile mit Wert und Einheit erscheinen; ihre Felder (Modus und Wert) werden erst über „ändern“ eingeblendet.

Die Toleranz wird aus den Einstellungen vorbefüllt; ein absoluter Wert wird für die Session exakt in die Anzeige-Einheit umgerechnet und mit höchstens einer Nachkommastelle angezeigt, sodass die angezeigte Zahl dem gespeicherten Session-Wert entspricht. Ein Wechsel des Toleranz-Modus SHALL den Wert ausdrücklich umrechnen oder das Feld leeren; er MUST die Ziffer nicht stillschweigend mit neuer Bedeutung versehen. Die Session SHALL Toleranz-Modus, -Wert und -Einheit dauerhaft bei sich speichern; nach dem Start sind sie unveränderlich. Eine nachträgliche Anpassung der Toleranz in der Session-Zusammenfassung ist nicht vorgesehen.

Beim Start SHALL die primäre Aktion in einen sichtbaren Startzustand wechseln (deaktiviert, `aria-busy`, Beschriftung „Startet …“), bis die Session angelegt und die erste Ziel-Distanz angesagt ist. Ein zweiter Tipp währenddessen MUST keine zweite Session anlegen.

#### Scenario: Session mit Standardwerten starten

- **WHEN** der Nutzer das Setup öffnet und ohne Änderungen die primäre Aktion tippt
- **THEN** startet die Session mit der vorbelegten Range, dem Modus Carry und der in den Einstellungen konfigurierten Toleranz

#### Scenario: Ein-Tipp-Start mit den Werten der letzten Session

- **WHEN** eine abgeschlossene Session mit Schläger „Eisen 7“, Range 130–145 yd, Modus Carry und Toleranz 5 yd existiert und der Nutzer das Setup öffnet
- **THEN** zeigt die Karte „Eisen 7“, „130–145 yd“, „Carry“, „Toleranz ±5 yd“ und „Wie letzte Session“, und ein Tipp auf „Session starten“ startet genau diese Session

#### Scenario: Erster Start ohne Historie

- **WHEN** kein Schläger konfiguriert ist
- **THEN** zeigt die Karte keine deaktivierte Session-Aktion, sondern die primäre Aktion „Ersten Schläger anlegen“, die `#/einstellungen/schlaeger` öffnet, sowie einen Satz, der den Grund nennt

#### Scenario: Vorbelegung ohne abgeschlossene Session

- **WHEN** Schläger konfiguriert sind, aber keine abgeschlossene Session existiert
- **THEN** ist der erste konfigurierte Schläger mit seiner gespeicherten Range und dem Modus Carry vorbelegt, und die Karte weist keine Herkunft „Wie letzte Session“ aus

#### Scenario: Range nur für diese Session anpassen

- **WHEN** der Nutzer „Range anpassen“ öffnet, Min/Max ändert und die Session startet
- **THEN** verwendet die Session die angepasste Range, die Karte zeigt „angepasst · zurücksetzen“, und die gespeicherte Schläger-Konfiguration bleibt unverändert

#### Scenario: Angepasste Range zurücksetzen

- **WHEN** der Nutzer eine angepasste Range mit „zurücksetzen“ zurückführt
- **THEN** zeigen Min/Max und Karte wieder die gespeicherte Range des Schlägers, und „angepasst“ verschwindet

#### Scenario: Schwelle nur für diese Session anpassen

- **WHEN** der Nutzer „Toleranz ändern“ öffnet, Modus oder Wert ändert und die Session startet
- **THEN** verwendet die Session die angepasste Toleranz, ohne die gespeicherten Einstellungen zu verändern

#### Scenario: Angezeigter Toleranz-Default entspricht dem gespeicherten Wert

- **WHEN** die Einstellungen 5 m speichern und die Anzeige-Einheit Yards ist
- **THEN** zeigt die Toleranzzeile den exakt umgerechneten Wert mit höchstens einer Nachkommastelle (5,5 yd), und die gestartete Session speichert genau diesen Wert – nicht die gerundete Anzeige 5 yd

#### Scenario: Moduswechsel deutet den Wert nicht um

- **WHEN** die Toleranz absolut 5 yd ist und der Nutzer den Modus auf prozentual wechselt
- **THEN** wird der Wert ausdrücklich umgerechnet oder das Feld geleert, und die Ziffer 5 erscheint nicht unverändert als „5 %“

#### Scenario: Schwelle wird Teil der Session

- **WHEN** eine Session mit angepasster Toleranz gestartet und später erneut geöffnet wird
- **THEN** ist die beim Start gewählte Toleranz (Modus, Wert, Einheit) unverändert mit der Session gespeichert

#### Scenario: Absolute Schwelle folgt der Session-Einheit

- **WHEN** der Default 5 m beträgt und eine Session in der Einheit Yards gestartet wird
- **THEN** wird die absolute Toleranz für diese Session in Yards gespeichert (exakte Umrechnung, keine Rundung des gespeicherten Werts)

#### Scenario: Start ist gegen Doppeltipp geschützt

- **WHEN** der Nutzer „Session starten“ tippt, während die Ziel-Ansage noch läuft
- **THEN** ist die Aktion deaktiviert und mit `aria-busy` markiert, und es entsteht genau eine Session

## ADDED Requirements

### Requirement: Gültige Eingaben vor dem Start

Die Karte SHALL Min/Max und Toleranz vor dem Start validieren und Fehler inline an der betroffenen Zeile zeigen: deutscher Text, `aria-invalid` am Feld, Fokus im Feld, und die primäre Aktion bleibt gesperrt, bis der Fehler behoben ist. `window.alert` MUST NOT zur Validierung verwendet werden. Die Range MUST ganzzahlig und `Min < Max` sein; beide Werte MUST größer als 0 sein. Ist Spracheingabe aktiv, MUST die Range innerhalb von 1–250 liegen (die Grammatik der Spracherkennung kennt nur diese Zahlen); ist sie aus, gilt 1–999. Die absolute Toleranz MUST eine ganze Zahl größer als 0 sein, die prozentuale eine Dezimalzahl größer als 0. Ein Dezimalkomma SHALL als Dezimaltrennzeichen akzeptiert oder mit Fehler abgewiesen werden; es MUST NOT stillschweigend entfernt werden („12,5“ darf nicht zu 125 werden). Ein nicht erreichbarer Grund für eine gesperrte Aktion SHALL über `aria-describedby` mit der Aktion verknüpft sein.

#### Scenario: Ungültige Range zeigt Inline-Fehler

- **WHEN** der Nutzer Min 200 und Max 150 eingibt und „Session starten“ tippt
- **THEN** erscheint ein Fehlertext unter der Range-Zeile, beide Felder sind als ungültig markiert, der Fokus steht im betroffenen Feld, und es startet keine Session

#### Scenario: Range über 250 bei aktiver Sprache

- **WHEN** Spracheingabe aktiv ist und der Nutzer Max 300 eingibt
- **THEN** zeigt die Karte einen Fehler, der die Obergrenze 250 nennt, und der Start bleibt gesperrt

#### Scenario: Dezimalkomma wird nicht stillschweigend entfernt

- **WHEN** der Nutzer im prozentualen Toleranzfeld „12,5“ eingibt
- **THEN** wird der Wert als 12,5 übernommen oder mit einem Inline-Fehler abgewiesen, nie als 125 gespeichert

### Requirement: Setup-Zustand ist für Hilfstechnologie zugänglich

Die Karte SHALL ihre Einheiten programmatisch mit den zugehörigen Feldern verknüpfen (Range-Einheit mit Min/Max, Toleranz-Einheit mit dem Toleranzwert), sodass Screenreader „Min, 120 Yards“ statt „Min“ lesen. Die read-only Toleranzzeile SHALL als Text mit zugänglichem Namen verfügbar sein, und „ändern“ SHALL ein benannter Button sein, der die Felder einblendet und den Fokus in das erste Feld setzt. Die Segmentauswahl für Carry/Total SHALL als Radiogruppe mit zugänglichem Gruppennamen und genau einem ausgewählten Zustand erscheinen, und jede Option SHALL eine Trefferfläche von mindestens 44 px Höhe haben.

#### Scenario: Einheiten werden mitgelesen

- **WHEN** ein Screenreader das Setup mit Anzeige-Einheit Yards liest
- **THEN** nennt er die Range-Felder mit der Einheit Yards und den Toleranzwert mit seiner Einheit

#### Scenario: Segmentauswahl ist bedienbar

- **WHEN** der Nutzer die Carry/Total-Auswahl per Tastatur oder Screenreader bedient
- **THEN** ist genau eine Option ausgewählt, die Gruppe trägt den Namen „Modus“, und jede Option ist mindestens 44 px hoch
