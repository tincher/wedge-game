# Session Stats Specification

## ADDED Requirements

### Requirement: Trefferquote-Karte in der Zusammenfassung

Die zweite Kennzahl-Karte der Session-Zusammenfassung SHALL `Trefferquote` heißen und den Anteil der Schläge innerhalb der session-eigenen Schwelle als Prozentwert zeigen. Unmittelbar unter dem Wert SHALL die Karte die Schwelle in der aktiven Anzeige-Einheit nennen: im absoluten Modus `innerhalb <Wert> <Einheit>` (z. B. `innerhalb 5,5 yd`, Umrechnung über `formatDistance`, höchstens eine Nachkommastelle mit deutschem Dezimalkomma), im Prozent-Modus `innerhalb <Wert> % der Ziel-Distanz` ohne Distanz-Einheit. Stimmen gespeicherte Schwelle und Anzeige-Einheit überein, MUST kein zweiter Wert erscheinen. Fehlt der Session eine gespeicherte Schwelle (Altdaten), SHALL der Wert `–` lauten und die Zeile `ohne Schwelle`; eine 0-%-Quote MUST NOT erscheinen.

Beim ersten Anzeigen der Zusammenfassung SHALL genau ein Satz die Zahl in einfacher Sprache erklären („Sie zählt die Schläge, die innerhalb der Schwelle am Ziel liegen.“). Nach dem ersten Anzeigen MUST der Satz visuell nicht mehr erscheinen; die Karte SHALL dann nur noch Label, Wert und Schwelle zeigen. Der Satz MUST als zugängliche Beschreibung der Karte erhalten bleiben: Die Karte trägt `role="group"`, wird über das Label benannt und über `aria-describedby` mit dem Satz verbunden, der nach dem ersten Mal in einem `sr-only`-Element steht. Ohne gespeicherte Schwelle MUST weder der Satz erscheinen noch der Merker gesetzt werden. Der Merker SHALL ausschließlich lokal (`localStorage`) liegen, MUST NOT synchronisiert werden und MUST durch das Löschen der App-Daten zurücksetzbar sein.

#### Scenario: Karte heißt Trefferquote und nennt die Schwelle

- **WHEN** eine Session mit absoluter Schwelle 5 m bei Anzeige-Einheit Yards geöffnet wird
- **THEN** heißt die zweite Karte `Trefferquote`, zeigt den Prozentwert und darunter `innerhalb 5,5 yd`

#### Scenario: Gleiche Einheit ohne zweiten Wert

- **WHEN** eine Session mit absoluter Schwelle 5 yd bei Anzeige-Einheit Yards geöffnet wird
- **THEN** lautet die Schwellenzeile `innerhalb 5 yd` und enthält keine weitere Zahl

#### Scenario: Prozentuale Schwelle nennt keine Distanz

- **WHEN** eine Session mit prozentualer Schwelle 10 % geöffnet wird
- **THEN** lautet die Schwellenzeile `innerhalb 10 % der Ziel-Distanz` und enthält keine Distanz-Einheit

#### Scenario: Erster Besuch erklärt die Zahl

- **WHEN** die Zusammenfassung zum ersten Mal geöffnet wird und der lokale Merker noch nicht gesetzt ist
- **THEN** erscheint unter der Schwellenzeile sichtbar genau der Satz „Sie zählt die Schläge, die innerhalb der Schwelle am Ziel liegen.“

#### Scenario: Nach dem ersten Mal nur Label, Wert und Schwelle

- **WHEN** die Zusammenfassung nach dem ersten Anzeigen erneut geöffnet oder neu geladen wird
- **THEN** ist der Satz visuell nicht mehr sichtbar, die Karte zeigt nur Label, Wert und Schwelle, und der Satz steht als `sr-only`-Ziel von `aria-describedby` weiterhin im DOM

#### Scenario: Screenreader erreichen die Erklärung weiterhin

- **WHEN** ein Screenreader die Trefferquote-Karte als Gruppe ansteuert
- **THEN** wird sie über `Trefferquote` benannt und über `aria-describedby` mit dem Erklärsatz beschrieben, auch wenn dieser visuell ausgeblendet ist

#### Scenario: Gelöschte App-Daten setzen den Hinweis zurück

- **WHEN** der lokale Merker gelöscht wird und die Zusammenfassung erneut geöffnet wird
- **THEN** erscheint der Erklärsatz wieder sichtbar

#### Scenario: Altdaten ohne Schwelle erfinden keine Quote

- **WHEN** eine Session ohne gespeicherte Schwelle geöffnet wird
- **THEN** zeigt die Karte `Trefferquote`, den Wert `–` und die Zeile `ohne Schwelle`, aber keinen Erklärsatz und keine 0-%-Quote

#### Scenario: Karte bleibt im schmalen Layout lesbar

- **WHEN** die Zusammenfassung bei 320 × 568 oder bei 390 px mit 200 % Wurzel-Schrift geöffnet wird
- **THEN** bleibt `document.documentElement.scrollWidth` gleich `clientWidth`, und Label, Wert, Schwelle und Erklärsatz brechen innerhalb der Karte um, statt die Seite zu verbreitern
