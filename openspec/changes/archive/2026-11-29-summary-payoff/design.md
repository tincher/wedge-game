# Design

## Context

`app/src/ui/statsView.js` rendert die Zusammenfassung aus `session`, `shots` und `settings.unit`. Jeder Schlag trägt seine eigene `unit` und `syncStatus`; `computeStats` und `isWithinTolerance` (`app/src/logic/stats.js`) entscheiden die Treffergüte bereits exakt in der Anzeige-Einheit. Für die Schlagliste gibt es keine CSS-Regel; sie wird vom Browser gerendert. Löschen ruft `deleteShot` direkt, ohne Rückweg. Der Editor ersetzt eine Zelle durch ein natives Zahlenfeld.

Die Kritik vom 2026-11-28 (19/40) belegt drei falsche Zahlen (60 m → „60 yd“, 5 m → „5 yd“), einen 32-px-Ein-Tipp-Löschpfad ohne Undo, ein fehlendes Per-Schlag-Urteil, eine ungestylte Tabelle, die bei 320 px und 200 % Text bricht, und ein Rohfeld mit iOS-Zoom. Dieser Change behebt genau diese Punkte.

## Goals / Non-Goals

**Goals:**
- Jede angezeigte Distanz ist in der Anzeige-Einheit korrekt und als Zahl + Einheit untrennbar; die Toleranz nennt gespeicherten Wert und Anzeige.
- Jeder Schlag trägt sein Urteil (innerhalb/außerhalb, Abweichung, Richtung) – exakt entschieden, lesbar ohne Kopfrechnen.
- Die Schlagliste nutzt die Design-System-Metrik und bleibt bei 320 px und 200 % Text ohne horizontalen Überlauf und ohne Browser-Zoom.
- Bearbeiten ist ein gestalteter Zustand mit Einheit, Validierung und Rückrechnung in die gespeicherte Einheit.
- Löschen ist nicht mehr Ein-Tipp, sondern liegt im Editor und ist ca. 5 s rückgängig zu machen.

**Non-Goals:**
- Kein Redesign des Kopfs, der Karten, der by-Club-Tabelle oder des Fußes.
- Keine Änderung an `computeStats`-Semantik, `session-tolerance` oder den Schwellen-Feldern.
- Kein Server-/Schema-Thema: gelöschte Schläge werden weiterhin nicht zum Server synchronisiert (bestehendes Verhalten), Undo ist rein lokal.

## Decisions

1. **Umrechnung bei der Darstellung, nie bei der Speicherung.** `statsView` formatiert jede Distanz über `displayValue(shot.x, shot.unit, unit)`; `shot.unit`, `targetDistance` und `actualDistance` bleiben unangetastet. Grund: gespeicherte Sessions sind unveränderliche Messdaten, die Anzeige-Einheit ist eine Einstellung – eine Migration würde historische Werte umschreiben und den Export verändern. *Alternative:* Werte beim Speichern in die aktive Einheit normalisieren – verworfen (Datenverlust bei Einheitenwechsel, Export-/Sync-Semantik betroffen).

2. **Ein Formatierer für Nachkommastellen, `displayValue` bleibt der Ganzzahl-Formatierer.** Neu in `logic/units.js`: `formatDistance(value, fromUnit, toUnit, { maxFractionDigits = 1 })` mit `Intl.NumberFormat('de-DE')` (Komma, höchstens eine Stelle, kein `,0`). Die Toleranz nutzt ihn für den gespeicherten Wert **und** das Anzeige-Äquivalent; die Zeilen und die Ø-Abweichung bleiben ganzzahlig (`displayValue`), damit die Tabelle ruhig bleibt. Grund: nur die Toleranz war nachweislich falsch gerundet (5,47 → 5); ein Dezimalwert in jeder Zeile würde die dichteste Fläche der App unlesbar machen.

3. **Die Abweichung wird aus den angezeigten Werten gebildet, das Urteil aus den exakten.** `verdict = isWithinTolerance(shot, …)` (ungerundet); `Δ = displayValue(actual) − displayValue(target)`. Damit addiert sich jede Zeile: 66 yd und 77 yd ergeben „11 yd“, nicht „10,9“. Die Richtung („zu weit“/„zu kurz“) trägt das Vorzeichen, die Zahl bleibt ohne „+“/„−“; ist die exakte Abweichung kleiner als 1 Anzeige-Einheit, wird der Betrag mit einer Nachkommastelle gezeigt (`× 0,4 yd zu kurz`), damit ein Fehlschlag nie als „0 yd“ erscheint. Grund: die Kritik verlangt eine exakte Entscheidung **und** nachvollziehbare Zahlen; die Rundungsdifferenz zur Entscheidung ist nur im Randfall sichtbar und dann ausgeschrieben. *Alternative:* Δ immer mit einer Dezimalstelle – verworfen (Zeilen widersprechen der Subtraktion der beiden sichtbaren Zahlen).

4. **Die Marke trägt das Urteil als Text, Farbe ist Verstärkung.** `✓` (Sight Green, Schrift) bzw. `×` (Flag Shadow) plus screenreader-only „Innerhalb der Schwelle“ / „Außerhalb der Schwelle“; keine zweite Fläche, kein Badge. Grund: Farbe allein ist kein Träger (Kritik/„Sam“), und DESIGN.md erlaubt Grün nur als Schriftfarbe.

5. **Löschen wandert in den Editor; Undo statt Modal.** In der Ruhezeile bleibt genau eine leise Aktion („Bearbeiten“, 44 px, zugänglicher Name „Schlag 4 bearbeiten“). Der Editor bietet „Speichern“ (primär), „Abbrechen“ und „Löschen“ (Gefahr) in einer eigenen Unterzeile. Nach dem Löschen erscheint die bestehende `.undo-snackbar` mit ca. 5 s Fenster und stellt den **gemerkten Datensatz** per `restoreShot` (db.put, gleiche ID, gleicher `syncStatus`) wieder her. Grund: die Kritik verlangt „weg von der roten Spalte, Undo statt Modal“; ein Schlag ist ein Messwert, kein Stammdatum – der Bestätigungsdialog der Schläger-Seite wäre hier ein zweiter Klick für denselben Schutz, den Undo billiger gibt. *Alternative:* Bestätigungsdialog wie bei Schlägern – verworfen (Modal für 12 Zeilen, kein Rückweg nach Bestätigung).

6. **Editor als Unterzeile, nicht als Zellersatz.** Beim Bearbeiten erscheint eine zweite Zeile (`<tr class="shot-edit-row">`) unter der Datenzeile mit Feld + Einheiten-Suffix, darunter die drei Aktionen. Die Datenzeile bleibt sichtbar; ihre Höhe und die der Nachbarzeilen ändert sich nicht. Grund: der gemeldete Fehler ist genau der Reflow (36 → 68 px, Nachbarzeilen umbrechen), den ein Zellersatz erzeugt. Das Feld nutzt den `input-field`-Token (1 rem ⇒ kein iOS-Zoom) und ist ≥44 px.

7. **Speichern rechnet zurück, Validierung statt stiller No-Op.** Der Editor zeigt die Anzeige-Einheit; `statsView` konvertiert den eingegebenen Wert mit `convert(value, displayUnit, shot.unit)` und übergibt ihn an `onUpdateShot` (ungerundet; bestehende `updateShot`-Semantik setzt `syncStatus: 'pending'`). Leer, 0, negativ oder nicht numerisch: kein Schreibvorgang, `role="alert"`-Fehler, `aria-invalid="true"`, Fokus bleibt im Feld. Grund: ein Wert, der in der Tabelle „77 yd“ heißt, darf nicht als 77 m gespeichert werden; ein abgelehnter Save muss sichtbar sein.

8. **Reflow über eine Container-Query in `em`, nicht über eine px-Media-Query.** Die Tabelle liegt in `.shots-table-wrap { container-type: inline-size }`; unterhalb von ca. 20 em (320 px bei 16 px Wurzel, 390 px bei 200 % Text) wird jede Zeile zweizeilig („Ziel → Ist“, darunter „Ergebnis + Aktion“). Eine px-Media-Query würde bei 200 % Text nicht greifen – genau der gemeldete Fehler (Layout wächst auf 634 px, Browser zoomt auf 0,61×). Zahl und Einheit stehen in einem `nowrap`-Span, damit „112 / yd“ nicht mehr trennt. *Alternative:* Umbau auf Karten/Grid in JS – verworfen (Tabellensemantik und Spaltenköpfe bleiben erhalten).

9. **Keine Zählspalte `#` mehr.** Die Zeilennummer lebt nur noch im zugänglichen Namen („Schlag 4 bearbeiten“) und in der Undo-Meldung („„Schlag 4“ gelöscht.“). Grund: die Kritik nennt die Nummer als verschwendete Spalte; die Reihenfolge ist keine Golf-Information. Die Meldung bleibt trotzdem eindeutig, weil sie den Zeitpunkt des Löschens nennt.

## Risks / Trade-offs

- **Zweizeiliger Reflow bei 390 px und 200 % Text:** Die Tabelle wird höher; das ist gewollt (Text wächst, statt zu schrumpfen) und kostet Scrollen.
- **Δ aus angezeigten Werten:** Bei 0,5er-Rändern kann die angezeigte Abweichung um 1 von der exakten abweichen; die Trefferentscheidung bleibt exakt, und der Randfall unter 1 Einheit wird dezimal ausgeschrieben.
- **Undo-Fenster ist rein im Speicher:** Ein Reload innerhalb der 5 s verliert die Rückgängig-Möglichkeit (wie bei den Schlägern). Der Schlag ist dann endgültig gelöscht; das ist die bewusste Grenze.
- **Kein Server-Undo:** War der Schlag bereits `synced`, bleibt er auf dem Server; `restoreShot` schreibt `syncStatus` unverändert zurück, damit Undo keinen zweiten Upload erzeugt. Das Server-Verhalten ist unverändert und nicht Teil dieses Changes.
- **Container-Query:** setzt einen modernen Browser voraus (iOS 16+, Chromium 105+); die App läuft ohnehin als PWA auf aktuellen Geräten, der Fallback ist die vier-spaltige Tabelle.
