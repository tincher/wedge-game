# Session Stats Specification

## ADDED Requirements

### Requirement: Session-Identität in der Zusammenfassung

Die Session-Zusammenfassung SHALL direkt unter dem Seitentitel und über der Trefferquote eine Metazeile mit Schläger, Datum und Dauer anzeigen. Die Metazeile SHALL die Form `Schläger · Datum · Dauer` haben, z. B. `7er Eisen · Sa, 28. Nov · 12 min`. Der geteilte Kopf (`app/src/ui/viewHeader.js`) MUST dafür unverändert bleiben: Der Titel bleibt `Session-Zusammenfassung`, einzeilig und ohne zweite Zeile.

Der Schläger SHALL aus dem in der Session gespeicherten `clubName` stammen. Fehlt er oder ist er leer, SHALL `Unbekannter Schläger` erscheinen. Das Datum SHALL aus `startedAt` in der lokalen Zeitzone über `Intl.DateTimeFormat('de-DE')` gebildet werden, mit kurzem Wochentag, Tag und kurzem Monat ohne nachgestellte Punkte (`Sa, 28. Nov`); eine neue Laufzeit-Abhängigkeit MUST NOT eingeführt werden. Die Dauer SHALL aus `startedAt` und `endedAt` als auf ganze Minuten gerundete Differenz erscheinen (`12 min`); liegt die Differenz unter einer Minute, SHALL `unter 1 min` erscheinen. Fehlt `endedAt` oder ist es ungültig oder liegt es vor `startedAt`, MUST das Dauer-Segment vollständig entfallen und insbesondere MUST NOT `0 min` erscheinen. Ist `startedAt` fehlend oder ungültig, MUST das Datum entfallen; die Zeile zeigt dann nur die tatsächlich vorhandenen Segmente. Altdaten MUST NOT durch geschätzte Werte ergänzt werden.

Die Metazeile SHALL umbrechen, statt abgeschnitten zu werden; eine Ellipse MUST NOT verwendet werden. Bei 320 px Breite und bei 200 % Textgröße MUST die Seite ohne horizontalen Überlauf bleiben (`document.scrollWidth === document.clientWidth`) und der Kopf seine bestehende einzeilige Geometrie behalten (keine zweite Zeile, unabhängig von der größeren Schrift). Die Überschrift SHALL über `aria-describedby` mit der Metazeile verbunden sein, sodass sie die Ansicht beschreibt; die Metazeile SHALL als Gruppe eine voll ausgeschriebene Beschreibung tragen (z. B. `7er Eisen, Samstag, 28. November, 12 Minuten`), ohne den sichtbaren abgekürzten Text zusätzlich anzusagen.

#### Scenario: Abgeschlossene Session nennt Schläger, Datum und Dauer

- **WHEN** eine Session mit Schläger `7er Eisen`, Start am Samstag, 28. November, und einer Dauer von 12 Minuten geöffnet wird
- **THEN** steht direkt unter dem Titel `7er Eisen · Sa, 28. Nov · 12 min`, und darunter folgen die Einheitenzeile, die Toleranzzeile und die Trefferquote

#### Scenario: Datum folgt der lokalen Zeitzone

- **WHEN** `startedAt` ein Zeitstempel ist, der in der lokalen Zeitzone auf Samstag, den 28. November fällt
- **THEN** nennt die Metazeile `Sa, 28. Nov`, unabhängig von der UTC-Darstellung des gespeicherten Werts

#### Scenario: Dauer wird auf Minuten gerundet

- **WHEN** zwischen `startedAt` und `endedAt` 12 Minuten und 20 Sekunden liegen
- **THEN** nennt die Metazeile `12 min`; bei 40 Sekunden nennt sie `unter 1 min`

#### Scenario: Offene Session erfindet keine Dauer

- **WHEN** eine Session ohne `endedAt` über `#/statistik/<id>` geöffnet wird
- **THEN** enthält die Metazeile Schläger und Datum, aber kein Dauer-Segment und nirgends `0 min`

#### Scenario: Ungültige Altdaten bleiben ehrlich

- **WHEN** eine Session ohne gültiges `startedAt` geöffnet wird
- **THEN** enthält die Metazeile kein Datum und keine Dauer, sondern nur den Schläger bzw. `Unbekannter Schläger`

#### Scenario: Fehlender Schlägername

- **WHEN** eine Session ohne gespeicherten `clubName` geöffnet wird
- **THEN** beginnt die Metazeile mit `Unbekannter Schläger` und enthält nicht `undefined`

#### Scenario: Lange Schlägernamen brechen um

- **WHEN** eine Session mit einem sehr langen Schlägernamen bei 320 px oder bei 390 px mit 200 % Wurzel-Schrift geöffnet wird
- **THEN** bleibt `document.documentElement.scrollWidth` gleich `clientWidth`, die Metazeile bricht um, und der Kopf bleibt einzeilig ohne zweite Zeile (bei 320 px weiterhin 57 px hoch)

#### Scenario: Screenreader bekommen Kontext ohne Doppelung

- **WHEN** ein Screenreader die Überschrift der Zusammenfassung fokussiert
- **THEN** wird sie über `aria-describedby` mit der Metazeile beschrieben, deren Gruppe die voll ausgeschriebene Form `7er Eisen, Samstag, 28. November, 12 Minuten` trägt, und der sichtbare abgekürzte Text wird nicht zusätzlich angesagt
