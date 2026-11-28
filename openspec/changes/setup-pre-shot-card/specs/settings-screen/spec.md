## MODIFIED Requirements

### Requirement: Schwellen-Einheit in Label und Hinweis

Die App SHALL die absolute Toleranz weiterhin in `thresholdUnit` speichern (Semantik unverändert, `session-tolerance`). Das sichtbare Label SHALL **„Toleranz“** heißen und die Einheit ausgeschrieben nennen (z. B. „Toleranz (Meter)“, im Prozent-Modus „(%)“). Der Hinweis SHALL in einem Satz erklären, wann ein Schlag als Treffer zählt, dann die gespeicherte Einheit nennen und das auf höchstens eine Nachkommastelle gerundete Äquivalent in der aktiven Anzeige-Einheit angeben, wenn diese abweicht. Die Index-Zusammenfassung SHALL Anzeige-Einheit und Toleranz getrennt ausweisen (z. B. „Yards · Toleranz 5 m“).

#### Scenario: Label und Hinweis erklären die gespeicherte Einheit

- **WHEN** die Anzeige-Einheit Yards ist und Einheit und Schwelle geöffnet wird
- **THEN** lautet das Label „Toleranz (Meter)“, und der Hinweis erklärt den Trefferbegriff, nennt Meter als gespeicherte Einheit sowie das Äquivalent in Yards (5,5 yd)

#### Scenario: Prozent-Modus bleibt bei Prozent

- **WHEN** der Nutzer den Modus prozentual wählt
- **THEN** lautet das Label „Toleranz (%)“, und der Hinweis nennt den Anteil der Ziel-Distanz ohne Distanz-Einheit

#### Scenario: Index trennt Anzeige-Einheit und Toleranz

- **WHEN** der Nutzer den Index mit Anzeige-Einheit Yards und absoluter Toleranz 5 m öffnet
- **THEN** lautet die Zusammenfassung „Yards · Toleranz 5 m“

#### Scenario: Trefferbegriff wird erklärt

- **WHEN** der Nutzer die Unterseite „Einheit und Schwelle“ öffnet
- **THEN** steht im Hinweis ein Satz, der sagt, dass ein Schlag als Treffer zählt, wenn seine Abweichung höchstens der Toleranz entspricht
