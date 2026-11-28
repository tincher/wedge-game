# Design

## Context

`app/src/ui/app.js` hält den sichtbaren Screen in `state.view` und leitet ihn im Router aus dem Hash ab. Die vier Flächen sind Setup (`/`), laufende Session (`#/session/<id>`), Zusammenfassung (`#/statistik/<id>`), Sessions-Liste (`#/sessions`) und Einstellungen (`#/einstellungen` plus Unterseiten). Die Einstellungen haben bereits das Zielbild: `settingsHeader` in `configView.js` rendert einen 44×44-Chevron absolut links, einen zentrierten `h1` im Fluss und einen optionalen Header-Aktion absolut rechts; jedes Kind ist 44 px hoch, die Kopfzeile 57 px. Die übrigen Screens nutzen ältere Varianten davon.

Die Navigation ist heute nicht falsch, aber unvollständig: Die Zusammenfassung hat weder Chevron noch Header-Aktion; die Sessions-Liste nutzt einen breiten „← Zurück“-Button; Einstellungen sind von der Liste aus nicht erreichbar. History-Verhalten liegt vollständig in `router.js` (`stack`, `skipPops`, `back(fallbackRoute)`), die Views kennen nur Callbacks.

## Goals / Non-Goals

**Goals:**
- Eine Zurück-Grammatik auf allen Unterseiten: 44-px-Chevron, zentrierter Titel, 57 px, Ursprung statt fester Zielseite.
- Die Sessions-Liste wird der Verlauf-Hub mit ehrlichen Kennzahlen.
- Die Zusammenfassung verliert den doppelten Weg und gewinnt einen echten Zurück-Weg.
- „Beenden“ ist in der laufenden Session vom primären Daumenpfad getrennt.
- Keine neuen Routen, Screens, Abhängigkeiten oder Offline-Änderungen.

**Non-Goals:**
- Tab-Bar, Start-Übersicht oder ein neues Navigationsmodell.
- Per-Schläger-Trends, Diagramme, Filter oder Suche im Verlauf.
- Undo im Hands-Free-Flow erreichbar machen (eigener Change).
- Öffnen/Beenden offener Sessions aus der Liste (eigener Change).

## Decisions

### 1. Ein gemeinsamer Header-Renderer, kein zweiter Header-Stil

`app/src/ui/viewHeader.js` exportiert `renderViewHeader({ title, backId, actionHtml })` und erzeugt exakt das heutige Markup der Einstellungen: `<header class="view-header settings-header">`, Chevron `btn btn-secondary settings-back` mit `aria-label="Zurück"` und `title="Zurück"`, `h1 tabindex="-1"`, rechts `actionHtml` oder ein leerer Spacer. `configView.js` delegiert `settingsHeader` dorthin, sodass die bestehenden Geometrie-Tests der Einstellungen den Refactor absichern; Sessions und Zusammenfassung rufen denselben Renderer auf.

*Alternative:* Drei Kopien des Markups – verworfen, weil genau daraus die drei Muster entstanden sind.

Der Chevron bekommt pro Screen eine eigene ID (`#config-back`, `#back-to-setup`, `#stats-back`), damit E2E-Helfer nicht versehentlich auf dem falschen Screen klicken. Der sichtbare Text bleibt `←`, der zugängliche Name „Zurück“.

### 2. Zurück heißt: Ursprung aus dem Router-Stack

`router.back({ view: 'setup' })` wendet bei vorhandenem internem Vorgänger dessen Route an (`stack[index - 1]`), sonst das Fallback per Replace. Damit braucht die Zusammenfassung keinen eigenen Ursprungszustand: aus der Sessions-Liste geöffnet führt der Chevron zurück in die Liste, nach Session-Ende zum Setup, bei einem Deep-Link per Replace zum Setup. Die Sessions-Liste führt mit demselben Aufruf zum Setup. Der Einstellungs-Index behält `configBackTarget`, weil er aus drei Ursprüngen kommt; er lernt `sessions` als dritten Wert.

*Alternative:* Ein `statsBackTarget` wie bei den Einstellungen – verworfen, weil der Stack die Information bereits hat und ein zusätzliches Feld nur eine zweite Wahrheit schafft.

Die Zusammenfassung verliert dafür „Alle Sessions“ aus dem Fuß. Der Weg zurück ist der Chevron; ein Vorwärts-Weg in die Liste von der Zusammenfassung aus ist nicht nötig, weil die Liste der Ursprung ist.

### 3. Kennzahlen nur, wo sie vergleichbar sind

Der Verlauf zeigt drei Karten:

| Karte | Wert | Regel |
| --- | --- | --- |
| Sessions | Anzahl | nur Sessions mit `endedAt` |
| Schläge | Summe | Schläge dieser abgeschlossenen Sessions |
| Innerhalb Schwelle | Prozent | gewichteter Anteil der Schläge, die gegen die Schwelle **ihrer** Session innerhalb liegen |

Jeder Schlag wird gegen `session.toleranceMode`/`session.tolerance`/`session.toleranceUnit` seiner Session geprüft (`isWithinTolerance`/`computeStats` aus `logic/stats.js`), nie gegen die aktuelle Einstellung. Die Trefferquote wird als `round(innerhalb / bewertbare Schläge × 100)` über alle bewertbaren Schläge gewichtet, nicht als Mittel der Session-Prozente.

Sessions ohne gültige Schwelle (Altdaten) zählen bei „Sessions“ und „Schläge“ mit, aber nicht in der Quote. Nur wenn solche Schläge existieren, erscheint unter den Karten der leise Hinweis „Altdaten ohne Schwelle zählen nur bei den Schlägen.“ Ohne bewertbare Schläge zeigt die dritte Karte `–` statt `0 %`.

Eine Ø-Abweichung über Sessions hinweg wird bewusst nicht angezeigt: Sie mischt Schläger, Ziele und Einheiten und wäre eine Zahl ohne Bedeutung. Die Karten zeigen keine primäre Aktion und stehen in derselben `stats-cards`-Geometrie wie die Zusammenfassung (3 Spalten, 12 px).

Ohne abgeschlossene Session entfällt die Kennzahlenzeile vollständig; die Liste und ihr Leerzustand bleiben unverändert.

### 4. Einstellungen im Fuß, nicht im Kopf

Die Sessions-Liste bekommt „Einstellungen“ als sekundäre Aktion in ihrem bestehenden Fuß (`stats-actions`, `margin-top: auto`), direkt unter „Neue Session“. Die Zusammenfassung behält „Einstellungen“ im Fuß und verliert nur „Alle Sessions“. Grund: Ein Textbutton „Einstellungen“ im Kopf würde bei 390 px den zentrierten Titel „Deine Sessions“ bzw. „Session-Zusammenfassung“ überdecken; der Kopf bleibt der Zurück-Grammatik vorbehalten. Der Fuß ist heute schon der Ort für sekundäre Aktionen.

### 5. „Beenden“ in den Kopf, Trefferzahl bleibt

Der Session-Kopf wird eine Zeile mit drei Elementen: links `Schläger · Modus` (flexibel, bei Platzmangel mit Ellipse gekürzt), Mitte/rechts die Trefferzahl (`N Schläge`, unverändert als zweites `.session-meta`, damit Vorlesereihenfolge und bestehende Tests erhalten bleiben) und ganz rechts `Beenden` (`#end-session`, sekundär, min. 44 px). Der Kopf behält 57 px Höhe. Die Trefferzahl bleibt sichtbar, weil sie im Hands-Free-Flow die einzige laufende Rückmeldung ist.

Unten bleiben nur die Aktionen der Schlag-Schleife (`Weiter`, `Bestätigen`/`Korrigieren`); der `secondary-actions`-Block enthält kein „Beenden“ mehr. Im transienten `announcing`-Zustand bleibt „Rückgängig“ dort, wo es heute ist.

*Alternative:* „Beenden“ unten lassen und nur mit Rückfrage sichern – verworfen, weil ein zweiter Tipp mitten im Flow mehr stört als ein erreichbarer Kopf-Button und die Rückfrage das Sessionende nur verlangsamt.

### 6. Keine Routen- oder Datenänderung

Die Routen bleiben unverändert. `loadSessions` lädt weiterhin Sessions und alle Schläge; zusätzlich berechnet `computeHistoryStats(sessions, shots, displayUnit)` die Kartenwerte. Die Funktion ist rein und wird in `logic/historyStats.js` unit-getestet. Nach Rückkehr aus der Zusammenfassung wendet der Router die Sessions-Route erneut an, sodass die Kennzahlen ohne zusätzliche Invalidierung frisch sind.
