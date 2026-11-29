# Proposal

## Why

Die Session-Zusammenfassung zeigt auf der zweiten Kennzahl-Karte `Innerhalb Schwelle` mit einem Prozentwert, erklärt aber weder den Begriff noch die Schwelle. Der Verlauf-Hub nennt dieselbe Zahl bereits `Trefferquote` und zeigt Basis sowie Schwelle; die Zusammenfassung bleibt damit die einzige Stelle, an der eine Einsteigerin wie Lena eine Zahl ohne Bezug sieht. Die Impeccable-Kritik der Zusammenfassung (`docs/critiques/2026-11-28-stats.md`) hat den Punkt aufgeworfen; `summary-payoff` hat Umbenennen und Erklären ausdrücklich ausgeschlossen. Die Roadmap (`docs/critique-roadmap.md`, Abschnitt 7) führt ihn als offene Produktentscheidung. Der Nutzer hat sie jetzt entschieden und die Form festgelegt.

## What Changes

- **Ein Name für eine Zahl:** Die Karte heißt `Trefferquote` statt `Innerhalb Schwelle` und zieht damit zum Verlauf-Hub nach.
- **Die Schwelle steht auf der Karte:** Der Prozentwert wird durch `innerhalb 5,5 yd` ergänzt, in der aktiven Anzeige-Einheit umgerechnet wie die übrige Anzeige. Im Prozent-Modus lautet die Zeile `innerhalb 10 % der Ziel-Distanz`.
- **Ein Satz, einmal:** Beim ersten Anzeigen der Zusammenfassung erklärt ein einzelner Satz die Zahl in einfacher Sprache. Danach zeigt die Karte nur noch Label, Wert und Schwelle; der Satz bleibt als zugängliche Beschreibung der Karte im DOM und wird von Screenreadern weiterhin angesagt.
- **Altdaten erfinden nichts:** Sessions ohne gespeicherte Schwelle zeigen `–` und `ohne Schwelle` in der bestehenden Wortwahl aus `summary-payoff`; keine 0-%-Quote und keine Erklärzeile ohne Schwelle.
- **Kein Sync, keine Migration:** Der Merker für „schon einmal erklärt“ liegt ausschließlich lokal in `localStorage`; weder Datenmodell noch Server noch Export kennen ihn. Das Löschen der App-Daten setzt ihn zurück.

## Capabilities

### New Capabilities

- keine

### Modified Capabilities

- `session-stats`: Die Trefferquote-Karte der Zusammenfassung trägt den Hub-Namen, nennt die session-eigene Schwelle in der Anzeige-Einheit und erklärt die Zahl beim ersten Mal in einem Satz; der Satz bleibt als `aria-describedby` der Karte zugänglich.
- `e2e-tests`: neue Playwright-Spec `app/e2e/tolerance-explanation.spec.js` für Label, Schwellen-Wortlaut, Erklärung beim ersten Mal, Zustand nach dem ersten Mal und Altdaten.

`session-history` bleibt unverändert: Der Hub nennt die Zahl bereits `Trefferquote` und die Schwelle; eine weitere Anpassung wäre keine Konsistenz, sondern Scope-Ausweitung. `shot-store`, `local-shot-log`, `session-tolerance`, `session-export` und `server-export` bleiben unberührt – keine Schema-, Server-, Sync- oder Schwellen-Semantik-Änderung.

## Impact

- **App:** `app/src/ui/statsView.js` (Karten-Markup, Schwellenzeile, Erklärsatz, ARIA), neu `app/src/ui/firstRunHints.js` (lokaler Merker mit `try/catch`), `app/src/style.css` (Schwellen- und Erklärzeile in der Karte).
- **Tests:** `app/src/ui/statsView.test.js`, neu `app/src/ui/firstRunHints.test.js`, neu `app/e2e/tolerance-explanation.spec.js`; die bestehenden `summary-payoff.spec.js`, `navigation-hub.spec.js`, `session-tolerance.spec.js` und `csv-export.spec.js` bleiben grün.
- **Out of scope:** Trend-Diagramm, Bestätigung für „Beenden“, Session-Identität im Kopf, Setup/Einstellungen, Änderungen am Verlauf-Hub, an `computeStats`/`isWithinTolerance`, am Datenmodell, an Sync/Export sowie jede weitere Erklär- oder Onboarding-Fläche.
