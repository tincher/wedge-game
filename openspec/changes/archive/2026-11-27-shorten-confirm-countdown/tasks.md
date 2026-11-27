# Tasks: shorten-confirm-countdown

## 1. Implementierung

- [x] 1.1 `CONFIRM_DELAY_MS` in `app/src/ui/app.js` von `5000` auf `3000` ändern und `5000`-Konstante im File-Header-Kontext prüfen (keine weiteren countdown-bezogenen 5-s-Hardcodes in `app.js`). Verify: `grep -n "CONFIRM_DELAY_MS" app/src/ui/app.js` zeigt `= 3000`; Kommentarstellen, die „5 Sekunden" nennen, auf „3 Sekunden" aktualisiert.

## 2. Unit-Tests anpassen

- [x] 2.1 `app/src/ui/app.test.js` auf 3-Sekunden-Countdown umstellen: Vorwärtsläufe für volle Countdowns (`advanceTimersByTimeAsync(5100)` → `3100`, `8600` → `6600`), „not yet saved"-Assertions (z. B. Zeile ~281 und der 1500+1500-Grenzfall in „manual input überschreibt Sprache") auf 3 s neuberechnen, Testbeschreibungen und Kommentare („after 5 seconds" etc.) anpassen. Verify: `cd app && npm test` grün; kein Test hängt mehr an oder erwartet einen 5000-ms-Confirm-Delay.
- [x] 2.2 Prüfen, dass `app/src/ui/sessionView.test.js` und `app/src/state/sessionMachine.test.js` unverändert bleiben (View-Test rendert nur ein übergebenes `countdownRemaining: 4500`, der Machine-Test behandelt das Timeout-Ereignis abstrakt). Verify: `cd app && npm test` grün ohne Änderungen an diesen Dateien.

## 3. Abgleich mit E2E-Planung

- [x] 3.1 Im Change `update-e2e-specs-hands-free` die Textreferenzen auf `CONFIRM_DELAY_MS = 5000` bzw. „5 s Countdown" in `design.md`, `proposal.md` und `tasks.md` auf 3000 ms / 3 s aktualisieren; die dort geplanten großzügigen Playwright-Warte-Timeouts (15 000 ms) bleiben als Puffer bestehen. Verify: `grep -rn "5000\|5 s" openspec/changes/update-e2e-specs-hands-free` liefert keine countdown-bezogenen Alt-Werte mehr.

## 4. Verifikation

- [x] 4.1 `openspec validate --change "shorten-confirm-countdown"` (bzw. `openspec validate "shorten-confirm-countdown"`) läuft fehlerfrei.
- [x] 4.2 Manueller Smoke-Test der App (`cd app && npm run dev`): Session starten, Zahl sprechen oder im Numpad eingeben – die Auto-Bestätigung erfolgt nach 3 Sekunden Stille (Countdown-Text zählt 3 → 1), Ansage und TTS-Abschnitt bleiben korrekt abgewartet.
