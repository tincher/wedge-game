# Design

## Context

`app/src/ui/app.js` hält den sichtbaren Screen in `state.view` und leitet ihn im Router aus dem Hash ab. Die fünf Flächen sind Setup (`/`), laufende Session (`#/session/<id>`), Zusammenfassung (`#/statistik/<id>`), Sessions-Liste (`#/sessions`) und Einstellungen (`#/einstellungen` plus Unterseiten). Die Einstellungen haben bereits das Zielbild: `settingsHeader` in `configView.js` rendert einen 44×44-Chevron absolut links, einen zentrierten `h1` im Fluss und einen optionalen Header-Aktion absolut rechts; jedes Kind ist 44 px hoch, die Kopfzeile 57 px. Die übrigen Screens nutzen ältere Varianten davon.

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
- In-Session-Undo wieder einführen: Die nicht erreichbare Aktion wird entfernt; Korrekturen bleiben in der Zusammenfassung.
- Automatisch geschlossene Sessions wieder öffnen oder ihre Historie umschreiben.
- Öffnen/Beenden offener Sessions aus der Liste, solange sie jünger als 24 Stunden sind (eigener Change).
- Änderungen am Inhalt, an der Gruppenstruktur, am Autosave oder an den Meldungen der Einstellungen.

## Ziel-Navigation

Jeder Weg, den die App nach diesem Change anbietet – und die Wege, die sie bewusst nicht anbietet:

| Von | Nach | Weg |
| --- | --- | --- |
| Start (Setup) | Laufende Session | „Session starten“ |
| Start | Sessions / Verlauf | Kopf-Aktion „Sessions“ |
| Start | Einstellungen | Kopf-Aktion „Einstellungen“ |
| Sessions | Start | 44-px-Chevron links |
| Sessions | Session-Zusammenfassung | Tipp auf eine Session-Zeile |
| Sessions | Einstellungen | sekundäre Fußaktion |
| Session-Zusammenfassung | Sessions oder Start | 44-px-Chevron links (Ursprung aus dem Router-Stack; nach Session-Ende und bei Deep-Link Start) |
| Session-Zusammenfassung | Einstellungen | sekundäre Fußaktion |
| Session-Zusammenfassung | Start | primäre Aktion „Neue Session“ |
| Laufende Session | Session-Zusammenfassung | „Beenden“ im Kopf |
| Einstellungen (Index) | Ursprung | 44-px-Chevron links (Start, Sessions oder Zusammenfassung) |
| Einstellungen (Unterseite) | Einstellungs-Index | 44-px-Chevron links |

**Bewusste Nicht-Wege:**
- Die laufende Session hat **kein In-App-Zurück und keine Navigationsziele** (keine Einstellungen, keine Sessions-Liste). Wer sie verlässt, tut das über Browser-Zurück (die Session bleibt offen und wird beim Reload fortgesetzt) oder über „Beenden“ im Kopf. Ein Chevron würde einen halbfertigen Zustand suggerieren.
- Die laufende Session hat **kein Undo**. Eine falsch bestätigte Distanz wird in der Zusammenfassung korrigiert oder gelöscht.
- Das Setup hat keinen Chevron: Es ist die Wurzel.
- Die Zusammenfassung hat keinen Vorwärts-Weg in die Liste; die Liste ist ihr Ursprung, der Chevron führt dorthin.
- Keine Tab-Bar, kein Menü, kein aktiver Navigationspunkt.

## Scope-Guard

Die Einstellungen sind das Referenzbild und bleiben inhaltlich unangetastet: gleiche Gruppen, gleiche Reihenfolge, gleiches Autosave, gleiche Rückmeldungen, gleiche Fußzeile. Geändert werden nur zwei Dinge: `settingsHeader` delegiert an den gemeinsamen Renderer (identisches Markup, identische Klassen) und der Zurück-Ziel-Merker des Index kennt zusätzlich die Sessions-Liste als Ursprung.

## Planungsentscheidungen (verbindlich)

Diese Entscheidungen wurden in der Planungssitzung getroffen und sind nicht mehr offen:

- **Modell B – Verlauf mit Kennzahlen.** Die bestehenden Screens und Routen bleiben; die Sessions-Liste wird der Verlauf-Hub mit drei Kennzahlen. Modell A (nur Konsistenz) und Modell C (neue Start-Übersicht) wurden verworfen; eine Tab-Bar widerspricht `DESIGN.md`.
- **„Beenden“ in den Session-Kopf.** Nicht im unteren Aktionsblock, keine zusätzliche Rückfrage.
- **Einstellungen bleiben inhaltlich unverändert.** Sie liefern nur das Header-Muster; angepasst wird ausschließlich das Zurück-Ziel (Sessions als Ursprung).
- **Keine neuen Routen, Screens oder Abhängigkeiten.** Die Zusammenfassung bleibt `#/statistik/<id>`, die Liste `#/sessions`.
- **Ehrliche Kennzahlen.** Keine Ø-Abweichung über Sessions hinweg, keine Trefferquote über Sessions ohne gültige Schwelle.
- **Copy bleibt „Sessions“.** Die Liste heißt weiter „Deine Sessions“, der Kopf-Button weiter „Sessions“; „Verlauf“ bleibt die Beschreibung des Modells, nicht ein neuer Begriff in der UI.
- **Tote Undo-UI entfernen, nicht neu verdrahten.** Die „Rückgängig“-Aktion wird im laufenden Flow nie gerendert; sie wird samt Handler und Maschinen-Event entfernt. Korrekturen bleiben in der Zusammenfassung.
- **Verwaiste Sessions nach 24 Stunden schließen.** Beim App-Start und vor dem Laden der Sessions-Übersicht werden offene Sessions, deren letzte Aktivität länger als 24 Stunden zurückliegt, mit `endedAt` = letzter Aktivität geschlossen – nicht mit dem Zeitpunkt des App-Starts.

## Decisions

### 1. Ein gemeinsamer Header-Renderer, kein zweiter Header-Stil

`app/src/ui/viewHeader.js` exportiert `renderViewHeader({ title, backId, actionHtml })` und erzeugt exakt das heutige Markup der Einstellungen: `<header class="view-header settings-header">`, Chevron `btn btn-secondary settings-back` mit `aria-label="Zurück"` und `title="Zurück"`, `h1 tabindex="-1"`, rechts `actionHtml` oder ein leerer Spacer. `configView.js` delegiert `settingsHeader` dorthin, sodass die bestehenden Geometrie-Tests der Einstellungen den Refactor absichern; Sessions und Zusammenfassung rufen denselben Renderer auf.

*Alternative:* Drei Kopien des Markups – verworfen, weil genau daraus die drei Muster entstanden sind.

Der Chevron bekommt pro Screen eine eigene ID (`#config-back`, `#back-to-setup`, `#stats-back`), damit E2E-Helfer nicht versehentlich auf dem falschen Screen klicken. Der sichtbare Text bleibt `←`, der zugängliche Name „Zurück“. Der `h1` trägt wie in den Einstellungen `tabindex="-1"`, damit `focusViewHeading` nach jeder Navigation die neue Überschrift fokussiert – auch auf Sessions und in der Zusammenfassung.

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

Ohne abgeschlossene Session entfällt die Kennzahlenzeile vollständig; die Liste und ihr Leerzustand bleiben unverändert. Die Karten werden bei jedem Betreten der Sessions-Route aus IndexedDB berechnet. Wer in der Zusammenfassung einen Schlag korrigiert oder löscht und zurückgeht, sieht dadurch automatisch aktualisierte Kennzahlen – ohne zusätzliche Invalidierung.

### 4. Einstellungen im Fuß, nicht im Kopf

Die Sessions-Liste bekommt „Einstellungen“ als sekundäre Aktion in ihrem bestehenden Fuß (`stats-actions`, `margin-top: auto`), direkt unter „Neue Session“. Die Zusammenfassung behält „Einstellungen“ im Fuß und verliert nur „Alle Sessions“. Grund: Ein Textbutton „Einstellungen“ im Kopf würde bei 390 px den zentrierten Titel „Deine Sessions“ bzw. „Session-Zusammenfassung“ überdecken; der Kopf bleibt der Zurück-Grammatik vorbehalten. Der Fuß ist heute schon der Ort für sekundäre Aktionen.

### 5. „Beenden“ in den Kopf, Trefferzahl bleibt

Der Session-Kopf wird eine Zeile mit drei Elementen: links `Schläger · Modus` (flexibel, bei Platzmangel mit Ellipse gekürzt), Mitte/rechts die Trefferzahl (`N Schläge`, unverändert als zweites `.session-meta`, damit Vorlesereihenfolge und bestehende Tests erhalten bleiben) und ganz rechts `Beenden` (`#end-session`, sekundär, min. 44 px). Der Kopf behält 57 px Höhe. Die Trefferzahl bleibt sichtbar, weil sie im Hands-Free-Flow die einzige laufende Rückmeldung ist.

Unten bleiben nur die Aktionen der Schlag-Schleife (`Weiter`, `Bestätigen`/`Korrigieren`); der `secondary-actions`-Block enthält kein „Beenden“ mehr.

**Kein In-Session-Undo.** Die „↩ Rückgängig“-Aktion existierte nur im `announcing`-Zweig, den kein Flow rendert (Session-Start und jeder bestätigte Schlag wechseln vor dem Rendern nach `awaiting-result`). Sie wird daher samt `#undo-shot`, `onUndoShot`, `handleUndoShot` und dem `undoShot`-Event der Maschine entfernt; auch `lastShot` im Maschinen-Kontext hatte keinen anderen Leser. Korrekturen bleiben in der Zusammenfassung (Bearbeiten/Löschen einzelner Schläge).

*Alternative:* „Beenden“ unten lassen und nur mit Rückfrage sichern – verworfen, weil ein zweiter Tipp mitten im Flow mehr stört als ein erreichbarer Kopf-Button und die Rückfrage das Sessionende nur verlangsamt.

### 6. Keine Routen- oder Datenänderung

Die Routen bleiben unverändert. `loadSessions` lädt weiterhin Sessions und alle Schläge; zusätzlich berechnet `computeHistoryStats(sessions, shots, displayUnit)` die Kartenwerte. Die Funktion ist rein und wird in `logic/historyStats.js` unit-getestet. Nach Rückkehr aus der Zusammenfassung wendet der Router die Sessions-Route erneut an, sodass die Kennzahlen ohne zusätzliche Invalidierung frisch sind.

### 7. Das Setup ist die Wurzel, kein vierter Unterseiten-Kopf

Das Setup behält seinen Titel und seine zwei Kopf-Aktionen („Sessions“, „Einstellungen“); es bekommt keinen Chevron. Weil zwei Textaktionen rechts keinen viewport-zentrierten Titel zulassen, bleibt der Titel im Fluss zwischen den Aktionen und wird strikt einzeilig: `.view-header h1` erhält `min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;`, die Kopfzeile `min-height: 57px`. Bei 390 px steht „Neue Session“ vollständig; bei 320 px kürzt die Ellipse den sichtbaren Text, während beide Aktionen vollständig sichtbar bleiben und der zugängliche Name „Neue Session“ unverändert ist. Ein Umbruch in zwei Zeilen – heute wächst der Kopf dadurch auf 75 px – ist damit ausgeschlossen.

*Alternativen:* Eine Aktion in den Fuß verschieben (kostet Sichtbarkeit für den Erststart-Hinweis „Lege in den Einstellungen …“) oder einen Icon-Button einführen (es gibt keine Icon-Sprache im System) – beide verworfen. Die Ellipse betrifft nur Geräte unter 360 px; das Design-Ziel bleibt 390 px.

### 8. Verwaiste Sessions schließen, aber ehrlich

Eine Session entsteht mit `endedAt: null` beim Start; nur „Beenden“ setzt `endedAt`. Browser-Zurück, ein geschlossener Tab, ein App-Kill oder ein Absturz lassen sie bewusst offen, damit ein Reload sie fortsetzen kann. Auf der Sessions-Liste erscheinen diese Zeilen deshalb als scheinbar normale Einträge.

Der Change schließt sie nach 24 Stunden ohne Aktivität:

- **Zeitpunkt:** `endedAt` wird auf die letzte Aktivität gesetzt – den spätesten `createdAt` der Schläge, ersatzweise `startedAt` –, nicht auf den Zeitpunkt des App-Starts. Eine vor drei Tagen abgebrochene Session landet damit an ihrem tatsächlichen Tag, nicht heute.
- **Auslöser:** beim App-Start vor dem Anwenden der ersten Route und vor jedem Laden der Sessions-Übersicht (idempotent). So sieht auch ein lange laufender Tab keine veraltete offene Session im Hub.
- **Grenze:** genau 24 Stunden; jüngere offene Sessions bleiben unverändert und per Deep-Link/Reload fortsetzbar.
- **Ungültige Daten:** Sessions ohne verwertbaren Zeitstempel bleiben unangetastet; Schläge ohne gültiges `createdAt` werden ignoriert.
- **Folgen:** Die Session wird wie eine regulär beendete behandelt (`syncStatus: 'pending'`, Statistik, Export, Kennzahlen). Ein Deep-Link auf `#/session/<id>` leitet danach auf die Zusammenfassung um. Es gibt keinen separaten „abgebrochen“-Status und keine Rückgängig-Funktion.
- **Sync:** Eine Session kann bereits als offen synchronisiert worden sein (z. B. wenn die App nach einem Abbruch mit pending-Daten geöffnet wurde). Damit ihr nachgereichtes `endedAt` den Server erreicht, upsertet der Server Sessions künftig statt sie mit `INSERT OR IGNORE` zu verwerfen: `ended_at = COALESCE(excluded.ended_at, sessions.ended_at)`. Andere Session-Felder bleiben unverändert, ein späterer Batch ohne `endedAt` löscht kein gespeichertes Ende.
- **Keine Notifications:** Der Nutzer sieht das Ergebnis beim nächsten Blick auf den Verlauf; die App unterbricht nichts.

*Alternative:* Offene Sessions aus der Liste ausblenden – verworfen, weil die Session samt Schlägen weiterhin existiert und der Verlauf dann lügt. *Alternative:* `endedAt = jetzt` – verworfen, weil es die Historie auf den App-Start verschiebt.
