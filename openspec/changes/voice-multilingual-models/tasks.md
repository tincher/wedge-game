## 1. Modell-Registry und Assets

- [x] 1.1 Registry `voiceModels` in `app/src/voice/voiceStates.js` anlegen: Einträge für `vosk-model-small-de-0.15` (de) und `vosk-model-small-en-us-0.15` (en) mit `key`, `lang`, `url` (`/models/…zip`), `approxSize`. Verify: Unit-Test liest die Registry und findet genau die zwei Einträge mit konsistenten URLs
- [x] 1.2 `app/public/models/vosk-model-small-en-us-0.15.zip` bereitstellen (offizielles Vosk-Small-EN-Archiv) und die DE-Zip-Konstante aus dem Festverdrahten lösen (nur noch Registry). Verify: `npm run build` kopiert beide Zips nach `dist/models/`; kein Pfad außer der Registry nennt Modell-Dateinamen
- [x] 1.3 Precache-Glob in `app/vite.config.js` ändern: `public/models/*.zip` aus dem Precache entfernen, Runtime-Cache-Regel `/models/` (Cache `vosk-models`) bleibt. Verify: Der generierte Precache-Manifest (`dist/sw.js`-Inhalt bzw. `generateSW`-Ausgabe) listet keine Modell-Zips mehr; `npm run build` grün

## 2. Settings-Feld und Download-Mechanik

- [x] 2.1 `settingsRepo.js`: `voiceModels: string[]` (geladene Keys in Download-Reihenfolge) ergänzen; `ttsLang` aus der aktiven Steuerung nehmen (Feld in Altdaten tolerieren). Verify: Unit-Test persistiert die Liste; alte Settings ohne Feld funktionieren unverändert
- [x] 2.2 Download-/Löschlogik in `voice/asr.js`/`voiceRuntime.js`: Fetch vom App-Host mit `Content-Length`-Fortschritt in den Cache `vosk-models`, Löschung per Cache-API, Statusabfrage („geladen?“) ohne Netzwerk. Verify: Unit-Tests (fetch-Mock) decken Erfolg, Abbruch, Fehler und Löschen ab

## 3. Auswahlregel und Fehler ohne Modell

- [x] 3.1 Modell-Auswahl implementieren: passendes Modell zur UI-Sprache, sonst zuletzt geladenes, Parsing-Sprache = Sprache des gewählten Modells. Verify: Unit-Tests für die vier Kombinationen (de/de, en/en, en/nur-de, keins)
- [x] 3.2 Fall „kein Modell geladen“ in den Voice-States verdrahten: Mikrofon bleibt aktiv, erste Erkennungs-Nutzung zeigt englischen Fehlertext (aus `errors.json`) mit lokalisiertem Link/Button in die Einstellungen (kein Auto-Download). Verify: `voiceStates`-/`app`-Tests prüfen Meldung und Link, ohne Netzwerkzugriff

## 4. Englisch in Grammatik und Parsing

- [x] 4.1 `numberWords.js` um die englische Zahlenwort-Tabelle 1–250 erweitern (inkl. „two thirty“-Idiomatik für Vielfache von 100 plus 10–99). Verify: Unit-Test durchläuft 1–250 in beiden Sprachen
- [x] 4.2 `numberParser.js` sprachabhängig machen (`parseTranscript(text, lang)`), Grammatik-Erzeugung in `voiceRuntime` aus der Wortliste der Modell-Sprache. Verify: `numberParser.test.js` in de und en grün; Werte > 250/0 werden in beiden Sprachen verworfen

## 5. TTS-Ansagen

- [x] 5.1 `speak()` in `app/src/ui/app.js`: Stimme aus UI-Sprache mappen (`de → de-DE`, `en → en-US`), angesagte Zahl/Einheit über i18n-Kataloge. Verify: Tests mocken `speechSynthesis` und behaupten `utterance.lang` und Text in beiden Sprachen

## 6. Settings-UI (Modell-Liste)

- [x] 6.1 Abschnitt „Sprachmodelle“ in den Einstellungen: Zeile pro Registry-Eintrag mit nativem Sprachnamen, Status (nicht geladen / Fortschritt / geladen + Größe), Primäraktion Herunterladen/Löschen; Autocomplete-Status aus `settings.voiceModels`. Verify: `configView`-/Settings-Tests decken Statuswechsel, Download-UI und Löschung ab

## 7. Tests

- [x] 7.1 `app/e2e/helpers/voiceMocks.js` erweitern: konfigurierbare Liste geladener Modelle + simulierter Download-Fortschritt, ohne echtes Netzwerk. Verify: Bestehende Voice-Specs bleiben grün (Modelle werden nie echt geladen)
- [x] 7.2 Spec `app/e2e/voice-models.spec.js` schreiben: EN-UI mit EN-Modell („seventy three“ → 73), EN-UI mit nur DE-Modell („dreiundsiebzig“ → 73), fehlendes Modell → Fehler mit Link → Einstellungen → simulierter Download. Verify: `cd app && npm run test:e2e` grün (0 failures), inklusive der neuen Spec

## 8. Dokumentation

- [x] 8.1 `AGENTS.md` (PWA-Bullet) und README anpassen: Modell-Zips nicht mehr geprecached; Voice offline erst nach Nutzer-Download; Engine-Code bleibt precached. Verify: Kein Dokument behauptet noch, das Vosk-Modell werde mitinstalliert

## 9. Abnahme

- [ ] 9.1 Manueller Rundlauf auf dem iPhone (HTTPS-Preview): Frische Installation, UI Englisch, Modell-Liste aufrufen, EN-Modell laden, Session sprechen („seventy three“), Flugmodus-Check danach, Modell löschen, Fehlermeldung mit Link prüfen. Verify: Alle Punkte verhalten sich wie spezifiziert; `npm run build` + beide Testsuiten grün
