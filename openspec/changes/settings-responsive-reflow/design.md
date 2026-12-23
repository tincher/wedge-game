# Design

## Context

Siehe `proposal.md` – Why. Die Kritik vom 2026-12-21 belegt für den Settings-Bereich bei 390×844 mit Root 32 px: Index `scrollWidth 588` vs. `390`, Einheit-Zeile 571 vs. 356, Schlägerliste mit Namen `clientWidth 29/11/0/0`, Einheit-`h1` 362 vs. 298, Voice-Modellinfo 115 vs. 87; bei 320×568 läuft das Dokument auf 326 vs. 320 über und der Index-Chevron endet außerhalb der Zeile. Ursache sind feste Pixel-Reservierungen (`@media (max-width: 389.98px)`), `white-space: nowrap` auf Zeilen-Summary und -Namen, starre Flex-Zeilen im Bag sowie absolut positionierte Header-Aktion.

Bestehende Muster im Repo, die dieser Change fortführt: `container-type: inline-size` auf einem Wrapper plus `@container (max-width: 20em)` für die Schuss-Tabelle, `@container (max-width: 15em)` für die Statistik-Karten; das Layout bleibt eine 480-px-Spalte, Trefferflächen ≥44 px, kein Schatten/Gradient, keine neue Media-Query. `DESIGN.md` wird in diesem Change eng begrenzt auf die Header-Layoutregeln aktualisiert, damit das neue Header-Verhalten dauerhaft im Designsystem dokumentiert ist; Control-, Farb- und Token-Regeln bleiben Change 2 vorbehalten.

## Goals / Non-Goals

**Goals:**
- Kein horizontaler Overflow auf Index und allen fünf Einstellungen-Unterseiten bei 320×568 sowie 390×844 mit Root 32 px.
- Lesbare, nicht überdeckte Header-Titel und nicht überlaufende Inhalte (Index-Zeilen, Einheit-Titel, Voice-Modellinfo).
- Schlägernamen im Bag mit sichtbarer Breite > 0, Umbruch/Ellipse und erhaltenem zugänglichem Vollnamen.
- Bestehende 390×844-Normaltext-Garantien bleiben grün: Header 57 px ±1, Titel viewport-zentriert ±1 px, 44×44-px-Chevron, 44-px-Trefferflächen, 12-px-Abstände.
- Ein einheitlicher, `em`-basierter Reflow-Mechanismus ohne neuen Pixel-Breakpoint.

**Non-Goals:**
- Keine Änderung an Copy, Fehlertexten (`errors.json` bleibt englisch), Jargon oder Sync-Disclosure (Changes 2–4).
- Keine Änderung an System-/Control-Farben, Fonts, Schatten- oder Radiusregeln.
- Keine Änderung an Datenmodell, IndexedDB, Sync/Export oder Schwellen-Semantik.
- Keine Mehrspalten-Layouts, keine neue Navigation, keine Control-/Farb-/Token-Änderungen an `DESIGN.md` (die macht Change 2).

## Decisions

1. **Eine `em`-basierte Container-Query auf der Settings-Ansicht (Schwelle `20em`).**
   `.config-view` wird zum Query-Container (`container-type: inline-size`). Die Schwelle `20em` folgt der Root-Schriftgröße: bei 390×844 normal (Inhalt ~358 px / 16 px = 22,4 em) greift sie nicht, bei 320×568 (~288 px / 16 px = 18 em) und bei 390×844 mit Root 32 px (~358 px / 32 px = 11,2 em) greift sie. Das entspricht dem bestehenden `shots-table`-Muster (`max-width: 20em`). Alternative: neue `@media`-Query in px – verworfen, weil DESIGN.md ausdrücklich keinen neuen Breakpoint erlaubt und `em` automatisch mit der Textgröße skaliert. Zusätzlich werden die Basiszustände so gebaut, dass sie auch ohne Container-Query nicht überlaufen (`min-width: 0`, `flex-wrap: wrap`, `overflow-wrap: anywhere`), die Query schaltet nur die komfortablere Stapelung frei.

2. **Header: Titel darf bei Platzmangel umbrechen, Aktion rutscht in eine eigene Zeile.**
   Der 44×44-px-Chevron bleibt absolut am linken Rand und wird nicht mitskaliert; die Titelreservierung wird in `em`/`rem` statt in festen Pixelwerten der Media-Query ausgedrückt, damit sie mit der Root-Schriftgröße wächst und der Titel nie unter dem Chevron liegt. Die bisherige `@media (max-width: 389.98px)`-Sonderregel entfällt zugunsten einer `em`-basierten Reservierung. Im Normalzustand (> 20em, 390×844) bleibt der Titel einzeilig, zentriert und der Kopf 57 px hoch. In der Container-Query wird der Titel umbrechbar (`white-space: normal`, `overflow-wrap: anywhere`, zentriert), der Kopf wächst auf Inhaltshöhe, und eine vorhandene Aktion (`.settings-header > :last-child`, z. B. `#add-club`) verlässt ihre absolute Position und wird als volle Breite in eine eigene Zeile unter dem Titel gesetzt (Flex-Spalte bzw. Grid mit `grid-template-areas`). Alternative: Titel weiter mit Ellipse kürzen – verworfen, weil „Einheit und Schwelle“ bei 200 % sonst abgeschnitten bleibt; Alternative: Schrift verkleinern – verworfen (Lesbarkeit, iOS-Zoom). Die `.settings-header .btn`-Regel behält `white-space: nowrap`, die Aktion ist in der eigenen Zeile aber ohnehin voll breit. Diese dauerhafte Layoutentscheidung wird in `DESIGN.md` (Layout-/Header-Sektion) nachgeführt: Titelreservierung in `em`, Titelumbruch und Header-Wachstum bei 320 px/200 %, Header-Aktion in eigener Zeile unter dem Titel, 390×844-Normalzustand unverändert 57 px/zentriert; keine Control-/Farb-/Token-Änderungen.

3. **Index-Zeile als zweispaltiges Grid mit Text-Wrapper.**
   `configIndexView.js` kapselt Label, Zusammenfassung und Unsaved-Marker in einen `.settings-row-text`-Span; der Chevron bleibt Geschwister mit fester Spalte. Die Zeile wird `display: grid; grid-template-columns: minmax(0, 1fr) auto;`. Innerhalb des Wrappers stehen Label und Zusammenfassung in einer Flex-Zeile mit `flex-wrap: wrap` und `min-width: 0`; die Zusammenfassung verliert ihr hartes `white-space: nowrap` (ersetzt durch `white-space: normal; overflow-wrap: anywhere`). In der Container-Query wird der Wrapper zur Spalte: Label zuerst, Zusammenfassung (und ggf. „Ungespeicherte Änderung“) darunter, Chevron bleibt in seiner Spalte innerhalb der Zeile. Der zugängliche Name des Buttons bleibt unverändert (Textinhalt). Alternative: `flex-wrap` ohne Wrapper – verworfen, weil der Chevron sonst in die zweite Zeile rutschen oder außerhalb der Zeile enden kann.

4. **Bag-Zeile: Name hat Vorrang, Range und Löschen rücken in die zweite Zeile.**
   In `configBagView.js` wird die Range aus dem Edit-Button heraus in ein Geschwister-Element der Zeile verschoben (`li`: `.club-row-main` mit Name + Chevron, `.club-row-range`, `.club-row-delete`). Normal (> 20em, 390×844) bleibt die visuelle Reihenfolge Name · Range · Löschen, der Name kürzt wie bisher mit Ellipse (`white-space: nowrap; overflow: hidden; text-overflow: ellipsis`), damit die bestehende Bag-Spec (`scrollWidth > clientWidth`, `textOverflow: ellipsis`, 44 px, 12 px Abstand) unverändert grün bleibt. In der Container-Query wird die Zeile zum Grid mit zwei Zeilen: oben der Edit-Button über die volle Breite (Name darf zweizeilig umbrechen, `white-space: normal; overflow-wrap: anywhere`, Chevron rechts), unten Range links und Löschen rechts, beide ≥44×44 px mit 12 px Abstand. Der zugängliche Name enthält weiterhin den vollständigen Clubnamen (Textinhalt nicht per `aria-hidden` entfernt; `aria-label` des Löschens nutzt den vollen Namen). `.club-row-name` erhält `flex: 1 1 auto; min-width: 0`, aber nie eine feste Breite, sodass kein 0-px-Klipping entsteht. Alternative: Name weiter einzeilig in der Restbreite – verworfen, weil bei 200 % selbst kurze Namen auf <30 px schrumpfen.

5. **Einheit und Spracheingabe: Titelumbruch und stapelnde Modellzeile.**
   Der Einheit-Titel profitiert vom Header-Umbruch (Entscheidung 2). Die Voice-Modellzeile wird `flex-wrap: wrap` mit `.voice-model-info { flex: 1 1 100%; min-width: 0 }` in der Container-Query; Status/Name nutzen `overflow-wrap: anywhere`. Download-Button bzw. Fortschrittsbalken stehen dann in einer eigenen Zeile darunter, statt die Info-Spalte auf 87 px zu drücken. Trefferflächen und Progress-Breite bleiben unverändert.

6. **Keine Verhaltensänderungen außerhalb des Layouts.**
   Autosave, Validierung, Drafts, Fokusziele, Fehlermeldungen und ARIA-Zustände bleiben unverändert; die Markup-Anpassungen in Index/Bag erhalten alle bestehenden IDs, Rollen und Datenattribute, damit `settings.js`-Helfer und bestehende Specs weiter greifen.

## Risks / Trade-offs

- **[Header wächst bei 200 %/320 px]** → Bewusst akzeptiert (DESIGN.md: „Bei 200 % Text wächst der Kopf auf Inhaltshöhe“). Das bestehende 57-px-Testfenster gilt nur bei 390×844 Normalschrift; die neue Spec prüft beide Zustände getrennt.
- **[Bag-Markup-Änderung bricht bestehende Selektoren]** → `.club-row-main`, `.club-row-name`, `.club-row-range`, `.club-row-delete` und `data-id` bleiben erhalten; `bag-screen.spec.js` und `helpers/settings.js` werden vor dem Umbau gelesen und nach dem Umbau mit `npm run test:e2e` verifiziert.
- **[Container-Query-Unterstützung auf älteren iOS-Versionen]** → Basiszustände sind bereits ohne Query umbruchfähig (`min-width: 0`, `flex-wrap: wrap`); die Query verbessert nur die Anordnung, statt Funktion zu tragen.
- **[Wortumbruch sprengt lange deutsche Komposita]** → `overflow-wrap: anywhere` plus `hyphens: auto` nur innerhalb der gestapelten Zeilen; Zahlen und Einheiten bleiben `tabular-nums` und brechen nicht unnötig.
- **[Aktionsbutton in eigener Header-Zeile verändert die 390-px-Optik]** → Greift erst unter 20em, also nicht im 390×844-Normalzustand; die bestehende Header-Spec bleibt unverändert grün.

## Migration Plan

Rein UI-seitiger Change ohne Daten- oder Schema-Migration. Rollback ist das Zurücknehmen der CSS-/Markup-Änderungen und das Entfernen von `app/e2e/settings-responsive.spec.js`. Verifikation: `cd app && npm test`, `cd app && npm run test:e2e`, `openspec validate settings-responsive-reflow --strict`.

## Open Questions

Keine offenen Systemfragen zum Header-Layout: Die dauerhafte Entscheidung wird in diesem Change in `DESIGN.md` dokumentiert (siehe Decisions). Build-Stempel und Copy im Footer (Kritik-Punkte 4/8) bleiben außerhalb dieses Changes (Change 4).

## Spätere Migration (Change 4)

Change 4 (`settings-copy-and-spec`) benennt die Gruppe „Einheit und Schwelle“ in „Einheit und Toleranz“ um. Dieser Change nutzt bewusst den heutigen Titel in Specs, Tests und Header-Dokumentation; Change 4 migriert die hier neu angelegten Test-/Spec-Referenzen auf den neuen Namen.
