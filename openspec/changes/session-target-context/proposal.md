# Proposal

## Why

Die Kritik (22/40) benennt einen Defekt: **Ziel und Ergebnis sind nie gleichzeitig da, und ein gespeicherter Schlag ist weder beurteilbar noch rücknehmbar.**

- **P1:** Der erste Zifferntipp ersetzt das vorbelegte Ziel; im Countdown fehlt es ganz (kein Ziel-Knoten, 400 px Leerraum), und die 80-px-Zahl ist unbeschriftet (`labels: []`).
- **P1:** `.voice-status` ist der letzte DOM-Knoten (y 808, 14 px) und liegt bei 375×667 und 320×568 unter der Falz.
- **P1:** Nach dem Speichern ändert sich nur `0 Schläge` → `1 Schläge`; es gibt kein Urteil und kein Undo nach dem 3-Sekunden-Fenster.
- **P2:** „Weiter“ endet bei 375×667 auf y 715 (Viewport 667), bei 200 % Text auf y 897 (Viewport 844).

Der Change macht Ziel und Ergebnis immer sichtbar und jeden gespeicherten Schlag beurteilbar und rücknehmbar — ohne Redesign, ohne neue Screens, ohne Semantikänderung.

## What Changes

- **Zwei feste Slots statt einer wechselnden Zahl.** Über der großen Zahl steht in jedem erfassenden Zustand dauerhaft eine kleine Ziel-Zeile: `Ziel 76 yd` (Label, Wert, Session-Einheit). Die große Zahl zeigt ausschließlich die Ist-Distanz und trägt ein eigenes Label: `Ist` in der Eingabe, `Erkannte Distanz`/`Eingegebene Distanz` im Countdown. Tippen, `⌫`, `C` und der Countdown ändern die Ziel-Zeile nie.
- **Die Vorbelegung wird benannt.** Solange die Eingabe unverändert dem Ziel entspricht, steht darunter `Ziel übernommen`; die erste Änderung entfernt den Hinweis. `C` leert die Ist-Eingabe (Anzeige `0`, „Weiter“ gesperrt) und stellt das Ziel nicht mehr wieder her — die Referenz bleibt ohnehin sichtbar.
- **Voice-Status wandert in den Display-Block.** Direkt unter der großen Zahl, 1rem, mit `role="status"`/`aria-live="polite"` und einem pulsierenden Punkt als zweitem Cue (keine Animation bei `prefers-reduced-motion: reduce`). Zustände: `Hört zu …`, `Erkennt …`, `Modell wird geladen …`, `Fehler`; bei aktivierter, aber ruhender Aufnahme `Sprache bereit` (unterscheidet „aus“ von „an, aber idle“). Die Zeile hat in jedem Zustand reservierte Höhe und liegt bei 375×667 und 320×568 ohne Scrollen im Viewport.
- **Urteil und Rückgängig nach jedem Speichern.** Unter der Zahl erscheint für genau diesen Schlag `✓ Innerhalb · 2 yd` bzw. `– 7 yd daneben` (Abweichung |Ist − Ziel|, gerundet; Trefferentscheidung exakt nach Session-Schwelle) als Live-Region, daneben `Rückgängig` (`#undo-shot`, ≥44 px). Beide bleiben sichtbar, bis der nächste Schlag gespeichert oder die Session beendet wird — kein 3-Sekunden-Fenster. „Rückgängig“ löscht genau den letzten Schlag (auch in IndexedDB), zählt den Kopf zurück, lässt die Session offen und zeigt wieder das Ziel des gelöschten Schlags mit der gelöschten Ist-Distanz als Vorbelegung; dieses Ziel wird erneut angesagt, ein neues Ziel erst beim nächsten Speichern gezogen.
- **Layout-Vertrag für die Schlag-Schleife.** Die große Zahl wird gegen die Viewport-Höhe gedeckelt, das Numpad bekommt eine maximale Höhe statt eines festen Seitenverhältnisses, und die primäre Aktion („Weiter“/„Bestätigen“) bleibt oberhalb von `env(safe-area-inset-bottom)` vollständig im Viewport — auch bei 375×667, 320×568 und 200 % Wurzel-Schriftgröße, ohne horizontalen Überlauf. Ziel-Zeile und Voice-Status bleiben ohne Scrollen sichtbar; nur der Inhalt dazwischen darf scrollen.

## Capabilities

### New Capabilities

- keine

### Modified Capabilities

- `practice-session`: Ziel-/Ist-Slots in jedem Zustand, benannte Vorbelegung, Voice-Status im Display-Block, Schlag-Urteil und Rückgängig bis zum nächsten Schlag, Layout-Vertrag für primäre Aktion und kleine Viewports.
- `e2e-tests`: neue Playwright-Spec `app/e2e/session-target.spec.js` für Ziel-Kontext, Urteil, Rückgängig und Viewport-Geometrie; die Verlauf-Hub-Anforderung wird ersetzt, weil ihr Szenario „kein `#undo-shot`“ mit dem neuen Schlag-Rückgängig nicht mehr gilt (OpenSpec erlaubt das Streichen einzelner Szenarien aus einer MODIFIED-Anforderung nicht).

`voice-shot-entry` bleibt inhaltlich unberührt: Die Erkennungs-, Bestätigungs- und TTS-Regeln ändern sich nicht, nur die Platzierung der Statuszeile (in `practice-session` spezifiziert). `session-tolerance`, `session-stats`, `shot-sync` und `session-export` bleiben unverändert.

## Impact

- **App:** `app/src/ui/sessionView.js` (Ziel-Zeile, Display-Label, `Ziel übernommen`, Urteil/Undo, Voice-Zeile im Display-Block, `C` leert), `app/src/ui/app.js` (letzter gespeicherter Schlag, Urteilsberechnung über `isWithinTolerance`, `#undo-shot`-Handler mit Löschen und Ziel-Wiederherstellung, In-Place-Updates), `app/src/state/sessionMachine.js` (Event zum Wiederherstellen von Ziel und Vorbelegung), `app/src/style.css` (Ziel-Zeile, Urteil, Undo, Voice-Punkt, Höhen-Deckelung, Numpad-Max-Höhe, verankerte primäre Aktion).
- **Tests:** neue `app/e2e/session-target.spec.js`; Anpassung von `app/e2e/navigation-hub.spec.js` (Undo-Assertion), `app/e2e/session-input.spec.js` (Ziel-Zeile und `C`), ggf. Kommentar/Assertions in `app/e2e/session-flow.spec.js`; Vitest `app/src/ui/sessionView.test.js`, `app/src/state/sessionMachine.test.js`, `app/src/ui/app.test.js`.
- **Design:** `DESIGN.md` präzisiert die Display-Regel (zwei Slots statt „genau eine Zahl pro Ansicht“) und die Position des Voice-Status; kein neues Token.
- **Out of scope:** Bestätigung für „Beenden“ (der eigene Undo-Pfad löst den gemeldeten Fehler, die Abruptheit bleibt offen), Plural `1 Schläge`, Verb „Weiter“, `aria-label` für `⌫`/`C`, nächster-Schritt-Text bei Voice-Fehler, visueller Countdown-Balken, Änderungen an Setup, Statistik/Bearbeiten-Tabelle, Toleranz-/Sync-/Export-Semantik und der Font-Befund (`overused-font`, Arial vs. `system-ui`).
