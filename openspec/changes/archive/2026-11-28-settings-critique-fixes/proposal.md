# Proposal

## Why

Die Impeccable-Kritik der neu gestalteten Einstellungen (`.impeccable/critique/2026-11-28T14-02-55Z__app-src-ui-configview-js.md`) bewertet 27/40; Ziel war 28. Die Richtung stimmt (Index + Unterseiten, Autosave, ruhiges Löschen), aber ein Vertrauensfehler und einige 390-px-Finish-Defekte halten sie unter „Good“:

- **P1:** Der Sync-Schalter sieht gespeichert aus, ist es aber nicht. Nach dem Umlegen gibt es keine Rückmeldung, „Speichern“ liegt 25 px unter der Falz, der Index sagt weiter „Aus“, und beim erneuten Öffnen steht der Schalter durch den Entwurf auf „An“ – während IndexedDB `syncEnabled: false` hält.
- **P2:** `← Zurück` bricht auf drei Screens bei 390 px in zwei Zeilen (Header 75 px statt 57 px, Titel 14,9 px aus der Mitte).
- **P2:** Die beiden Schalter sind 48×28-Checkboxen in 34-px-Zeilen (unter der projekteigenen 44-px-Regel) und melden sich als `checkbox`, nicht als `switch`.
- **P2:** Die absolute Schwelle zeigt `(m)` unter einer Yards-Anzeige, ohne den Bezug zu erklären; der Index fasst das als `Yards · 5 m` zusammen.
- **P2/minor:** Fokus fällt nach Navigation und Speichern auf `<body>`, Escape schließt den Löschdialog nicht, der Dialog koexistiert mit einer offenen Bearbeitung, der Build-Stempel ist 11 px, und die Bearbeiten-Buttons werden durch eine umbrechende Beschriftung 60 px hoch.

Der Change behebt genau diese Punkte – ohne Redesign, ohne Schwellen-Semantik zu ändern und ohne die 42-Feld-Bag-Presets (H7) anzugehen.

## What Changes

- **Sync bleibt explizit gespeichert, aber ehrlich:** Der Speichern-Button sitzt in einer Sticky-Leiste im Viewport (≥44 px), eine `aria-live="polite"`-Zeile zeigt „Ungespeicherte Änderungen“ beim Editieren und „Gespeichert“ nach erfolgreichem Speichern. Der Index fasst weiterhin den **gespeicherten** Zustand zusammen und zeigt zusätzlich „Ungespeicherte Änderung“, wenn ein Sync-Entwurf davon abweicht. `#sync-test-result` wird `role="status"` mit `aria-live="polite"`.
- **Stabiler Header bei 390 px:** Der Zurück-Button wird ein kompakter 44×44-Chevron mit zugänglichem Namen „Zurück“; die Seitenspalten liegen absolut, der Titel bleibt exakt zentriert und einzeilig, die Header-Höhe ist auf allen fünf Screens gleich (57 px).
- **Schalter als Schalter:** Beide Toggle-Zeilen sind mindestens 44 px hoch (ganze Zeile = Trefferfläche), die Checkbox behält ihre visuelle Optik und bekommt `role="switch"` + synchrones `aria-checked`.
- **Schwellen-Grammatik:** Das Label nennt die Einheit ausgeschrieben (`Fehlschlag-Schwelle (Meter)`), der Hinweis erklärt, dass der absolute Wert in dieser Einheit gespeichert und für Sessions in die Anzeige-Einheit umgerechnet wird (inkl. gerundetem Äquivalent in der aktiven Anzeige-Einheit). Die Index-Zusammenfassung trennt Anzeige-Einheit und Toleranz explizit (`Yards · Toleranz 5 m`). Die Semantik (`session-tolerance`) bleibt unverändert.
- **Fokus und Destruktives:** Navigation fokussiert die neue Überschrift; ein Schläger-Speichern fokussiert die gespeicherte Zeile, Sync-Speichern die „Gespeichert“-Zeile, Löschen/Undo die Undo-Aktion bzw. die wiederhergestellte Zeile. Der Löschdialog schließt mit Escape und schließt eine offene Bearbeitung (und umgekehrt), damit nie zwei Schläger gleichzeitig gemeint sind.
- **Feinschliff:** Build-Stempel auf 12 px (weiter leise), Bearbeiten-Aktionen gestapelt (primär unten, volle Breite, je 44 px) statt umbrechender Beschriftung.

## Capabilities

### New Capabilities

- keine

### Modified Capabilities

- `settings-screen`: Sync-Rückmeldung/Dirty-Zustand und Index-Hinweis, stabiler Header mit zentriertem Titel, 44-px-Schalter mit `role="switch"`, Schwellen-Grammatik, Fokus nach Navigation/Speichern, Escape im Löschdialog und dessen Exklusivität, Build-Stempel ≥12 px.
- `club-configuration`: Bearbeiten/Löschen sind exklusive Modi, Escape bricht die Löschbestätigung ab, Fokus nach Speichern auf der Zeile, Bearbeiten-Aktionen einzeilig und ≥44 px. Die Distanz-/Einheiten-Szenarien bleiben unverändert.
- `e2e-tests`: erweiterte Browser-Regression für den Sync-Dirty-/Gespeichert-Pfad, Header-Geometrie bei 390×844, Schalter-Trefferflächen und -Rollen, Escape/Fokus und den Build-Stempel.

`session-tolerance`, `shot-sync`, `session-export` und `server-export` bleiben unberührt.

## Impact

- **App:** `app/src/ui/configView.js` (Header, Sync-Leiste, Dirty-Helfer, Schalter, Schwellen-Text, Fokus-/Escape-Helfer, gestapelte Aktionen), `app/src/ui/app.js` (Fokus nach Navigation/Saves, In-Place-Bestätigung beim Sync-Speichern, Index-Hinweis), `app/src/style.css` (Header-Layout, Sticky-Leiste, Toggle-Zeilen, Build-Stempel, gestapelte Aktionen).
- **Tests:** `app/e2e/settings-index.spec.js`, `app/e2e/bag-screen.spec.js`, `app/e2e/settings-build-stamp.spec.js`; Vitest `app/src/ui/configView.test.js` (Dirty-Ableitung, Schwellen-Text, Fokus-Helfer, Schalter-ARIA).
- **Design:** `DESIGN.md` nur für die präzisierte Navigationszeile (kompakter Zurück-Chevron) – kein neues Token, keine neue Fläche.
- **Out of scope:** Schwellen-Semantik (`session-tolerance`), Sync-/Export-Semantik, Standard-Bag-Presets/Duplikate/Reorder (H7), Vosk-/Secret-Hilfe, Umbau des Daten-Summary, Modal-Umbau des Löschdialogs.
