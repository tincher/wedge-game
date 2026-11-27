# Tasks

## 1. Einstellungen: Default-Modus und -Wert

- [x] 1.1 `settingsRepo`: neues Feld `thresholdMode` ('absolute' | 'percent', Default 'absolute') ergänzen; `threshold`/`thresholdUnit` bleiben. Verify: vitest – Defaults und Update von `thresholdMode` funktionieren
- [x] 1.2 `configView`: Modus-Auswahl (absolut/prozentual) + Wert-Eingabe; absolut ganzzahlig validieren (Fehlermeldung bei Dezimal), prozentual Dezimalwerte erlauben; Einheit-Anzeige nur im absoluten Modus. Verify: vitest – Moduswechsel, Validierung und Speichern korrekt

## 2. Session-Setup und Datenmodell

- [x] 2.1 `sessionsRepo`/`sessionMachine`: Session-Felder `toleranceMode`, `tolerance`, `toleranceUnit` beim Start speichern; absoluten Default exakt in die Session-Einheit umrechnen (1 yd = 0.9144 m, keine Rundung); prozentual übernimmt den Wert und speichert die Session-Einheit als `toleranceUnit`. Verify: vitest mit fake-indexeddb – Felder korrekt gespeichert, Umrechnung exakt
- [x] 2.2 `setupView`: Schwellen-Override (Modus + Wert, vorbefüllt aus den Settings) im Setup; Änderungen wirken nur auf die Session, nicht auf die Settings. Verify: vitest – Override wird übernommen, Settings bleiben unverändert; ohne Override gilt der Default

## 3. Statistik: modusabhängiger, exakter Check

- [x] 3.1 `logic/stats.js`: `computeStats` erhält die session-eigene Schwelle (Modus, Wert, Einheit); Innerhalb-Check modusabhängig und ohne Rundung (absolute Schwelle exakt in Anzeige-Einheit umrechnen; prozentual gegen Ziel × Wert / 100). Ø-Abweichung bleibt gerundet. Verify: vitest – absolut/percent, Grenzfälle (Abweichung exakt gleich Schwelle), Einheitenwechsel; Beispiel Ziel 80/Ist 74: 10 % innerhalb, 5 yd außerhalb
- [x] 3.2 `statsView`/`app.js`: Statistik nutzt die Schwelle der Session statt der globalen Settings; Anzeige (Treffer-%, Ø) unverändert. Verify: vitest – Session mit abweichender Schwelle zeigt korrekte Prozente; bestehende statsView-Tests grün

## 4. Verifikation

- [x] 4.1 Gesamte App-Suite grün (`npm test`); E2E-Flow: Session mit prozentualer Schwelle starten, Schläge erfassen, Zusammenfassung prüfen. Verify: Suite grün; Trefferanzeige entspricht dem exakten modusabhängigen Check
- [x] 4.2 E2E: `app/e2e/session-tolerance.spec.js` (Playwright) gemäß e2e-tests-Spec-DELTA – Setup-Vorbefüllung, Override nur pro Session, exakte percent/absolute-Auswertung in der Zusammenfassung, Persistenz über Reload. Verify: `npm run test:e2e` grün, inkl. neuer Spec
- [x] 4.3 Manueller iPhone-Test: Setup-Override bedienen, Session beenden, Zusammenfassung offline prüfen. Verify: Schwelle bleibt mit der Session gespeichert und wird korrekt ausgewertet — manueller iPhone-Test vom User gewaived (2026-11-27), automatisiert via 4.2 + offline.spec.js abgedeckt
