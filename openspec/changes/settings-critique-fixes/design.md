# Design

## Context

Die Einstellungen sind seit `settings-redesign` ein Index mit fünf Unterseiten (`app/src/ui/configView.js`, Dispatcher über `screen`). Einheit, Schwelle und Sprache speichern per Autosave mit „Gespeichert“-Rückmeldung; Sync speichert nur explizit (archivierte Anforderung „Sync speichert nur explizit“). Der Entwurfsschutz (`configDraft.js`, `settingsDraftStorage.js`) hält Eingaben über Renders und Seitenwechsel. Die Impeccable-Kritik vom 2026-11-28 (27/40) bestätigt die Struktur und nennt Finish-Defekte: der Sync-Schalter kommuniziert seinen ungespeicherten Zustand nicht, der Header bricht bei 390 px, die Schalter sind zu klein, der Schwellen-Hinweis nennt eine fremde Einheit ohne Erklärung, der Fokus geht verloren, Escape schließt den Löschdialog nicht.

## Goals / Non-Goals

**Goals:**
- Der Sync-Zustand ist auf jedem Screen ehrlich: gespeicherter Wert im Index, ungespeicherter Entwurf sichtbar markiert, erfolgreiches Speichern bestätigt und angekündigt.
- Header-Geometrie bei 390×844 stabil (57 px) und Titel exakt zentriert – auf allen fünf Screens.
- Schalter erfüllen die eigene 44-px-Regel und melden sich als `switch`.
- Der Schwellen-Hinweis erklärt die gespeicherte Einheit, ohne die Semantik zu ändern.
- Fokus landet nach Navigation und Speichern an einem sinnvollen Ziel; der Löschdialog ist mit Escape schließbar und nie gleichzeitig mit einer Bearbeitung offen.

**Non-Goals:**
- Kein Redesign, keine neuen Screens, keine neuen Tokens.
- Keine Änderung an `session-tolerance` (absolute Schwelle bleibt in `thresholdUnit` gespeichert, Sessions rechnen exakt um) und keiner Sync-/Export-Semantik.
- Keine Bag-Presets, Duplikate oder Reorder (H7, bewusst offen).
- Kein echter Modal-Umbau des Löschdialogs (`aria-modal`/Focus-Trap); die Exklusivität plus Escape löst den gemeldeten Fehler ohne die restliche Seite inert zu legen.

## Decisions

1. **Dirty-Zustand wird aus einem Vergleich mit den gespeicherten Werten abgeleitet, nicht aus „ein Feld wurde angefasst“.** `syncValuesDiffer(stored, values)` vergleicht Toggle, URL (getrimmt), Secret, Speichermodus und Frist; `hasSyncDraft(settings, draftFields)` bildet den app-weiten Entwurfsspeicher (`state.configDraft.fields`) auf dieselbe Form ab. Grund: `render()` captured bei jedem Aufbau alle Felder, auch unveränderte – bloße Anwesenheit im Entwurf wäre ein falsch-positiver Hinweis. Der Vergleich ist rein und unit-testbar. *Alternative:* ein `dirty`-Flag im State – verworfen (muss bei jedem Render/Restore nachgezogen werden, driftet).

2. **Zwei Orte, ein Signal: Sticky-Leiste im Sync-Screen, Hinweis an der Index-Zeile.** Im Screen zeigt eine `role="status" aria-live="polite"`-Zeile in der Sticky-Speicherleiste „Ungespeicherte Änderungen“ bzw. nach dem Speichern „Gespeichert“. Der Index bleibt bei der gespeicherten Zusammenfassung (`An`/`Aus`) und ergänzt „Ungespeicherte Änderung“ nur, wenn der Entwurf abweicht. Grund: die Kritik verlangt beides – der Index darf nicht lügen, und der ungespeicherte Zustand muss vor dem Verlassen sichtbar sein. Die gespeicherte Zusammenfassung bleibt die Wahrheit über die Persistenz.

3. **Der Sync-Speichern-Button sitzt in einer Sticky-Leiste am unteren Viewport-Rand (`position: sticky; bottom: 0`), nicht in einem zweiten Fix-Footer.** Grund: der Button war 25 px unter der Falz; Sticky hält ihn ohne zusätzlichen Layout-Container im Blick und scrollt am Formularende natürlich mit. Die Leiste ist opak (`--surface`) mit 1px `--border`-Oberkante, der Button ist 44 px hoch. *Alternative:* `position: fixed` über der gesamten App – verworfen (überdeckt Inhalt dauerhaft, kollidiert mit der 480-px-Spalte).

4. **Erfolgreiches Sync-Speichern rendert nicht neu, sondern bestätigt in-place.** `handleUpdateSettings` schreibt `state.settings`, leert die gespeicherten Entwurfsfelder und ruft `el.markSyncSaved(state.settings)`: Baseline aktualisieren, „Gespeichert“ setzen, `#sync-now`-Disabled-Zustand nachziehen, Fokus auf die Statuszeile. Grund: ein Full-Render würde die soeben bestätigte Statuszeile ersetzen, den Fokus erneut verlieren und die Live-Region neu einhängen (unzuverlässige Ansage). Die Index-Zusammenfassung liest beim nächsten Render den neuen Zustand. *Alternative:* Render mit `syncJustSaved`-Flag – verworfen (Fokus-/Ansage-Problem bleibt).

5. **Header: absolute Seitenspalten, kompakter 44×44-Zurück-Chevron, Titel als einziges In-Flow-Element.** Ein 206 px breiter Titel („Einheit und Schwelle“) lässt bei 390 px nur ~76 px pro Seite; „← Zurück“ braucht ~103 px und kann mit einem zentrierten Titel nicht koexistieren (`white-space: nowrap` würde überlappen statt umbrechen). Deshalb wird die Beschriftung zum Chevron mit `aria-label="Zurück"` und `title="Zurück"`; die Kopfzeile behält `min-height: 57px`. Grund: iOS-Konvention, stabile Höhe, exakte Zentrierung. *Alternative:* Titel kürzen oder verkleinern – verworfen (ändert die Benennung der Gruppe bzw. die Title-Typografie). Die Navigationszeile in `DESIGN.md` wird entsprechend präzisiert.

6. **Schalter bleiben native Checkboxen, bekommen aber `role="switch"` und synchrones `aria-checked`; die Zeile wird die Trefferfläche.** `label.toggle-row` erhält `min-height: 44px`, die Checkbox bleibt 48×28 (visuelle Optik, `accent-color`). `aria-checked` wird im Change-Handler und nach jedem Draft-Restore (`refreshSwitchStates`) nachgezogen, weil `restoreConfigDraft` nur `.checked` setzt. Grund: kein eigenes Schalter-Widget mit Tastatur-/Pointer-Logik, aber korrekte Rolle und 44-px-Ziel. *Alternative:* `role="switch"` auf einem `<button>` – verworfen (mehr Code, Fokus-/Label-Semantik neu bauen).

7. **Schwellen-Einheit: erklären statt umdeuten.** Das absolute Limit bleibt in `thresholdUnit` (Default Meter) gespeichert; Sessions rechnen exakt in ihre Einheit um (`session-tolerance`). Das Label schreibt die Einheit aus („Meter“), der Hinweis nennt die gespeicherte Einheit und das gerundete Äquivalent in der aktiven Anzeige-Einheit; der Index trennt „Yards“ und „Toleranz 5 m“. Grund: die Hauptspezifikation (`club-configuration`) nennt die aktive Anzeige-Einheit, die archivierte Semantik speichert aber `thresholdUnit` – eine Umdeutung wäre ein Semantikwechsel und ist ausgeschlossen. Die Erklärung macht den Wert beurteilbar, ohne ihn zu verändern.

8. **Fokus wird explizit nach der Aktion gesetzt, nicht bei jedem Render.** `focusViewHeading`, `focusClubRow`, `markSyncSaved` und die Undo-Aktion setzen den Fokus nur in Reaktion auf Navigation/Speichern/Löschen. Hintergrund-Renders (Auto-Sync, Download-Fortschritt) dürfen den Fokus nicht stehlen. Die Überschriften tragen `tabindex="-1"`. *Alternative:* ein generischer Focus-Manager im Render-Pfad – verworfen (würde auch asynchrone Renders fokussieren).

9. **Löschdialog und Bearbeitung sind exklusiv; Escape bricht ab.** `askDelete` schließt das Formular und hebt die Zeilenhervorhebung auf; `openAdd`/`openEdit` schließen den Dialog. Escape auf dem View-Element ruft `cancelDelete`, das den Fokus auf den Löschen-Button der betroffenen Zeile zurückgibt. Grund: eine destruktive Bestätigung darf genau einen Gegenstand haben; der Fokus-Rückweg hält die Tastaturbedienung zusammen.

10. **Bearbeiten-Aktionen stapeln statt umzubrechen.** `.club-form-actions.stacked` legt „Abbrechen“ über „Änderungen speichern“ (beide volle Breite, 44 px, primär unten). Grund: die Beschriftung „Änderungen speichern“ passt bei 390 px nicht in eine halbe Zeile; Stapeln folgt der Design-Regel „primäre Aktion unten, voll breit“ und lässt die Beschriftung unangetastet (Hauptspezifikation nennt sie wörtlich). Die Löschbestätigung behält die Zeile aus zwei kurzen Buttons.

## Risks / Trade-offs

- **Zurück-Chevron ohne Wort:** Die sichtbare Beschriftung entfällt; der zugängliche Name bleibt „Zurück“, der 44×44-Zielbereich und die iOS-Konvention tragen. Auf dem iPhone-Test einmal gegenprüfen.
- **Sticky-Leiste:** Auf iOS-Safari kann `position: sticky` innerhalb eines Formulars mit Tastatur-Insets springen; der Button bleibt am Formularende erreichbar, die Leiste ist nur eine Bequemlichkeit.
- **Dirty-Vergleich:** Das Secret liegt nur im Speicher-Entwurf (nie in `sessionStorage`); nach einem Reload kann ein geänderter Secret-Entwurf nicht mehr als „ungespeichert“ erkannt werden – das ist die bewusste Sicherheitsregel, kein Rückschritt.
- **Fokus auf die „Gespeichert“-Zeile:** Screenreader lesen die Live-Region und den fokussierten Text eventuell doppelt; die Ansage ist wichtiger als die Doppelung.
- **Kein `aria-modal`:** Der Dialog bleibt ein In-App-Panel; die restliche Seite ist nicht inert. Das ist die bewusst kleine Lösung gegen den gemeldeten Fehler.
