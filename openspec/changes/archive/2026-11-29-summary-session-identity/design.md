# Design

## Context

`app/src/ui/statsView.js` rendert die Zusammenfassung aus `session`, `shots` und `settings.unit`. Die Session trägt `clubId`, `clubName`, `startedAt` und `endedAt`; der Verlauf-Hub zeigt daraus bereits Schläger, Datum und Ergebnis. Der geteilte Kopf (`app/src/ui/viewHeader.js`) ist bewusst einzeilig: Er trägt nur den Titel, einen 44-px-Zurück-Pfeil und einen optionalen Slot, und wird auch von allen Einstellungsseiten benutzt. Ein zweiter Kopfinhalt würde dort die Höhe und die Zentrierung verändern.

Die Roadmap (`docs/critique-roadmap.md`, Abschnitt 7) hat die Session-Identität als offene Entscheidung geführt. Der Nutzer hat jetzt die Form gewählt: eine Metazeile im Inhalt, direkt unter dem Titel und über der Trefferquote – keine Änderung am Kopf.

## Goals / Non-Goals

**Goals:**
- Die Zusammenfassung benennt die Session mit Schläger, Datum und Dauer, ohne dass der Nutzer zurück in den Verlauf muss.
- Datum und Dauer sind deutsch, lokal und ohne neue Laufzeit-Abhängigkeit.
- Altdaten und Sonderfälle (fehlender Schläger, fehlende oder unplausible Endzeit) zeigen nur, was tatsächlich gespeichert ist.
- Die Zeile bleibt bei 320 px und 200 % Text vollständig lesbar und erzeugt keinen horizontalen Überlauf.
- Screenreader bekommen einen verständlichen Kontext der Ansicht, ohne doppelte Ansage.

**Non-Goals:**
- Keine Änderung am geteilten Kopf oder an `viewHeader.js`.
- Keine Änderung an Datenmodell, Sync, Export, Routing, `computeStats` oder der Trefferquote.
- Kein Trend-Diagramm, keine „Beenden“-Bestätigung, keine Setup-/Einstellungs-Änderung.
- Keine Umbenennung oder Neuanordnung der bestehenden Kennzahlen, Toleranz- oder Einheitenzeile.

## Decisions

1. **Die Metazeile steht im Inhalt, nicht im Kopf.** Sie ist das erste Element nach `renderViewHeader` und damit direkt unter dem Titel; danach folgen die bestehende Einheitenzeile, die Toleranzzeile und die Trefferquote. Grund: Der Kopf ist geteilt und bewusst einzeilig (57 px, zentrierter Titel, 44-px-Chevron); ein zweiter Kopfinhalt würde die Geometrie aller Einstellungsseiten verändern. *Alternative:* zweizeiliger Kopf – verworfen, weil der Nutzer den Kopf ausdrücklich unverändert lassen will.

2. **Datum über `Intl.DateTimeFormat('de-DE')`, lokal, ohne Jahr.** Die sichtbare Form ist `Sa, 28. Nov`: Wochentag kurz, Tag, Monat kurz, in der lokalen Zeitzone. `formatToParts` entfernt die Punkte, die de-DE an abgekürzte Wochentage und Monate hängt (`Sa.`, `Nov.`), damit die Zeile der gewählten Form `Sa, 28. Nov` entspricht. Kein Jahr: Die Zeile identifiziert die Session, sie archiviert sie nicht; das Jahr steht in der Verlaufszeile, aus der die Session meist geöffnet wird, und ein viertes Segment würde die Zeile bei 320 px nur belasten. *Alternative:* `toLocaleDateString` mit `dateStyle: 'medium'` – verworfen (Punkte, anderes Format); neue Format-Bibliothek – verworfen (keine neue Abhängigkeit).

3. **Dauer aus `startedAt`/`endedAt`, auf ganze Minuten gerundet.** `Math.round((ended − started) / 60000)` ergibt `12 min`; unter einer Minute steht `unter 1 min`, damit eine kurze Session nicht als `0 min` gelesen wird. Fehlt `endedAt` (z. B. eine offene Session, die über `#/statistik/<id>` direkt geöffnet wird), ist es ungültig oder liegt es vor `startedAt`, entfällt das Dauer-Segment vollständig – niemals `0 min` erfinden. Grund: Minuten sind die nützliche Auflösung für eine Trainingseinheit; Sekunden wären Rauschen, und eine fehlende Endzeit ist keine Dauer von null. *Alternative:* Sekunden oder `m:ss` – verworfen; Dauer aus der Schlaganzahl schätzen – verworfen (erfunden).

4. **Altdaten und gelöschte Schläger bleiben ehrlich.** Jede Session speichert `clubName` als Kopie; das Löschen des Schlägers löscht den Namen der vergangenen Session nicht. Fehlt der Name trotzdem (Altdaten oder manipulierte Daten), steht `Unbekannter Schläger` – dieselbe Wortwahl wie im Verlauf-Hub. Fehlt oder bricht `startedAt`, entfällt das Datum; die Zeile zeigt dann nur die vorhandenen Segmente (mindestens den Schläger). Es wird nie `Ungültiges Datum` oder `0 min` geraten.

5. **Umbruch statt Ellipse.** Die Zeile ist Identität: Eine Ellipse würde bei einem langen Schlägernamen zuerst das Ende des Namens und danach Datum/Dauer verstecken – genau die Information, die die Zeile liefern soll. Deshalb bricht die Zeile um (`overflow-wrap: anywhere` für den Schlägernamen), Datum und Dauer bleiben als ganze Segmente zusammen (`white-space: nowrap`), und der Trenner `·` hängt über ein geschütztes Leerzeichen am vorherigen Segment, damit keine Zeile mit einem Punkt beginnt. Bei 320 px und 200 % Text wächst die Zeile vertikal, nie horizontal; der Kopf und die Karten bleiben unverändert. *Alternative:* Ellipse/Clamp – verworfen (versteckt die Identität, kein Aufklapp-Affordance vorhanden).

6. **Die Überschrift beschreibt die Ansicht, die Metazeile wird nicht doppelt angesagt.** `statsView` setzt nach dem Rendern `aria-describedby="summary-identity"` am bestehenden `h1` (ohne `viewHeader.js` zu ändern). Die Metazeile ist eine `role="group"` mit einer voll ausgeschriebenen `aria-label` (`7er Eisen, Samstag, 28. November, 12 Minuten`); der sichtbare abgekürzte Text ist für Screenreader ausgeblendet. So hört man beim Fokus auf die Überschrift „Session-Zusammenfassung, 7er Eisen, Samstag, 28. November, 12 Minuten“, und beim normalen Lesen wird die Gruppe einmal mit derselben Beschreibung angesagt – nicht zusätzlich der abgekürzte Text. Es gibt keine Live-Region und keine zweite Statusmeldung. *Alternative:* sichtbaren Text unverändert für Screenreader lassen und daneben ein `sr-only`-Datum – verworfen (doppelte Datumsansage).

7. **Alles ist eine Ableitung, nichts wird gespeichert.** Schläger, Datum und Dauer kommen aus der bereits geladenen Session; es gibt kein neues Feld, keine Migration und keinen Sync. Damit bleibt die Änderung rein lokal und offline-first.

## Risks / Trade-offs

- **Kein Jahr:** Eine sehr alte Session wirkt ohne Jahr wie die aktuelle. Das ist der Preis der kompakten, vom Nutzer gewählten Form; die Verlaufszeile nennt das vollständige Datum, und die Dauer-/Datumsableitung bleibt korrekt.
- **`aria-label` auf einer Gruppe:** Die voll ausgeschriebene Beschreibung hängt an der Unterstützung von `role="group"` plus `aria-label`; moderne Browser und Screenreader unterstützen das. Fällt die Beschreibung aus, bleibt die sichtbare Zeile lesbar und die Überschrift behält ihren Namen.
- **Rundung:** 1:29 min zeigt `1 min`, 1:31 min `2 min`; unter 30 s `unter 1 min`. Die Grenze ist bewusst die Minute, nicht die Sekunde.
- **Lange Schlägernamen:** Die Zeile wird höher. Das ist gewollt (Identität bleibt vollständig) und kostet vertikalen Platz, keinen horizontalen Überlauf.
- **Geöffnete Session über Direktlink:** `#/statistik/<id>` kann eine Session ohne `endedAt` zeigen; dann fehlt die Dauer. Das ist ehrlicher als eine geschätzte Zahl.
