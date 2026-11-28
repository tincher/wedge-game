# Proposal

## Why

Die Impeccable-Kritik der Session-Zusammenfassung (`docs/critiques/2026-11-28-stats.md`, 19/40, „Poor (top edge)“) nennt zwei Vertrauensfehler und drei Finish-Defekte auf dem Screen, dessen einzige Aufgabe ehrliche Daten und ein sicherer Blick auf den einzelnen Schlag sind:

- **P0 – falsche Einheit:** `statsView.js` druckt die gespeicherte Magnitude mit der Anzeige-Einheit (`${shot.targetDistance} ${unit}`). Eine in Metern gespeicherte Session (Ziel 60 m, Ist 70 m) liest sich bei Anzeige-Einheit Yards als `60 yd / 70 yd`, also 5,6 yd zu kurz; die Toleranzzeile rechnet zwar um, rundet aber 5 m → **5 yd** (`Math.round`, exakt 5,47). Drei Zahlen auf einem Screen werden still verfälscht.
- **P0 – Ein-Tipp-Löschen:** 12 × „Löschen“ à 76,9×32 px in `#dc2626`, 4,2 px neben „Bearbeiten“; ein Klick entfernt den Schlag ohne Dialog, ohne Snackbar, ohne Rückweg (`statsView.js:130–132`). Die Trefferquote ändert sich unbemerkt und unwiderruflich.
- **P1 – kein Urteil pro Schlag:** Die Tabelle zeigt nur `# / Ziel / Ist / Aktionen`. Wer wissen will, welche zwei Schläge die 83 % verfehlt haben, rechnet 12 Subtraktionen im Kopf, während „Aktionen“ die fetteste Schrift der Tabelle ist.
- **P1 – Tabelle ohne Design-System:** Für `.shots-table` existiert keine CSS-Regel; gemessen 16 px/700, 1 px Zellenpolster, 36 px Zeilenhöhe. Bei 320 px brechen Ziel/Ist auf 47,8 px und „112 yd“ trennt die Einheit ab; bei 200 % Text wächst das Layout-Viewport auf 634 px (Browser zoomt auf ~0,61×) – die Texteinstellung wird ausgehebelt.
- **P1 – Rohfeld im Editor:** Ein natives `input[type=number]` (weiß, 13,33 px Arial, 21 px hoch, ohne Einheit) wird fokussiert, zoomt iOS heran, wächst auf 68 px Zeilenhöhe und verschiebt die Nachbarzeilen; „Speichern“ ist 32 px hoch, ein leerer oder 0-Wert tut still gar nichts.

Der Change macht aus dem Verwaltungs-View den Payoff-Screen, der er sein soll: **die Zahlen stimmen in jeder Einheit, jeder Schlag trägt sein Urteil, und Löschen ist nicht mehr der lauteste Daumenpfad.** Kein Redesign des restlichen Screens.

## What Changes

- **Einheiten-Wahrheit:** Jede Distanz in der Schlagliste läuft durch `displayValue(shot.x, shot.unit, unit)`; die absolute Toleranz zeigt ihren gespeicherten Wert mit höchstens einer Nachkommastelle **und** die umgerechnete Anzeige (`Toleranz: ±5 m · 5,5 yd`, bei gleicher Einheit nur `±5 yd`, im Prozent-Modus `Toleranz: 10 % der Ziel-Distanz`). Die Anzeige-Einheit wird genau einmal genannt (`Entfernungen in Yards`).
- **Verdikt statt Verwaltung:** Die `#`-Spalte entfällt; die Schlagliste wird `Ziel · Ist · Ergebnis · Aktion`. „Ergebnis“ trägt Marke (`✓`/`×`), Betrag der Abweichung und Richtung (`✓ 2 yd zu kurz`, `× 8 yd zu weit`); die Entscheidung kommt exakt aus `isWithinTolerance`, nie aus der gerundeten Anzeige.
- **Tabelle im System:** `.shots-table` erbt die `stats-table`-Metriken (0,9375 rem, 10×8 px, Haarlinie, gedämpfte 500er-Köpfe), `tabular-nums`, ≥44 px Aktionen mit ≥12 px Abstand und die „Unit Stays Attached“-Regel. Unterhalb von vier Spalten (320 px bzw. 200 % Text) wird die Zeile zweizeilig statt abgeschnitten oder gezoomt.
- **Editor als eigener Zustand:** Der Bearbeiten-Klick öffnet eine Editor-Unterzeile mit `input-field`-Token (Night Turf, 1 px, 10 px Radius, 1 rem, ≥44 px), sichtbarem Einheiten-Suffix und feststehender Zeilenhöhe. „Speichern“ konvertiert die Eingabe aus der Anzeige- in die gespeicherte Einheit; leer/0/negativ schreibt nichts, sondern zeigt `Bitte eine Distanz größer als 0 eingeben.` (`role="alert"`, `aria-invalid`).
- **Löschen hinter dem Editor, mit Rückgängig:** In der Ruhezeile steht genau eine leise 44-px-Aktion („Bearbeiten“); „Löschen“ lebt im Bearbeitungszustand. Nach dem Löschen erscheint die vorhandene `.undo-snackbar` („„Schlag 4“ gelöscht.“ + „Rückgängig“, ca. 5 s, `role="status"`), die den Datensatz mit derselben ID und demselben Sync-Status wiederherstellt.

## Capabilities

### New Capabilities

- keine

### Modified Capabilities

- `session-stats`: Einheiten-Korrektheit in der Schlagliste und Toleranzzeile, Per-Schlag-Verdikt, Tabellen-Metrik und Reflow, Editor-Zustand mit Validierung und Einheiten-Rückrechnung, sicheres Löschen mit Rückgängig; die Kennzahlen-Semantik (`Treffergüte-Metriken`) bleibt unverändert.
- `e2e-tests`: neue Playwright-Spec `app/e2e/summary-payoff.spec.js` für Metern-in-Yards-Anzeige, Verdikt, Lösch-/Undo-Pfad, Editor und 320 px/200 %-Text.

`shot-store`, `local-shot-log`, `session-tolerance`, `session-export` und `session-history` bleiben unberührt: keine Schema-, Server- oder Schwellen-Semantik-Änderung. Das lokale Undo schreibt den gemerkten Datensatz mit derselben ID zurück und berührt keine anderen Datensätze – genau, was `local-shot-log` bereits zusichert.

## Impact

- **App:** `app/src/ui/statsView.js` (Einheiten, Verdikt, Spalten, Editor-Unterzeile, Lösch-/Undo-Markup), `app/src/logic/units.js` (Formatierung mit höchstens einer Nachkommastelle, deutsches Komma), `app/src/logic/stats.js` (Per-Schlag-Abweichung/Urteil), `app/src/repos/shotsRepo.js` (`restoreShot`), `app/src/ui/app.js` (Lösch-Snapshot, Undo, Fokus), `app/src/style.css` (`.shots-table`, Editor, Snackbar-Anbindung).
- **Tests:** `app/src/logic/units.test.js`, `app/src/logic/stats.test.js`, `app/src/ui/statsView.test.js`, `app/src/repos/repos.test.js`, `app/src/ui/app.test.js`, neu `app/e2e/summary-payoff.spec.js`.
- **Design:** `DESIGN.md` präzisiert die Schlagliste als Verdikt-Liste (vier Spalten, `Ergebnis`-Anatomie, zweizeiliger Reflow) – kein neues Token, keine neue Fläche.
- **Out of scope:** Vergleich mit der letzten Session (Frage 3 der Kritik, gehört zur Sessions-Übersicht), Sortieren/Filtern/Bulk-Löschen, Session-Identität im Kopf (Datum/Schläger/Dauer), Umbenennen der Kennzahl „Innerhalb Schwelle“ oder eine Erklärzeile für Einsteiger, Leerzustand und CSV-Button bei leerer Session, Redundanz der by-Club-Tabelle, Umpositionierung der Toleranzzeile, Sync einer Schlag-Löschung zum Server, Restyling der übrigen Screens, Änderung an `session-tolerance` oder den Statistik-Kennzahlen.
