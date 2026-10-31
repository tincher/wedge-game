# Tasks

## 1. Setup & Abhängigkeiten

- [ ] 1.1 `vosk-browser` in `app/package.json` installieren und `@huggingface/transformers` entfernen; Verifikation: `npm install` läuft fehlerfrei und `npm ls vosk-browser` zeigt das Paket
- [ ] 1.2 Vosk-Modell `vosk-model-small-de-0.15` (~45 MB) herunterladen, Lizenz verifizieren (Apache 2.0 bevorzugt, CC-BY-NC-SA dokumentieren) und nach `app/public/models/vosk-model-small-de-0.15/` entpacken; Verifikation: Modellverzeichnis liegt im Build (`npm run build` listet die Dateien im dist-Output)

## 2. Grammatik-Generator (Zahlenwörter 1–250)

- [ ] 2.1 `app/src/voice/numberWords.js` erstellen: generiert die Phrasenliste aller deutschen Zahlenwörter 1–250 + `[unk]` (gleiche Wörter wie `numberParser.js`); Verifikation: `numberWords.test.js` (vitest) prüft Länge = 251, Enthaltensein von Grenzfällen (eins, neun, zehn, elf, zwölf, zwanzig, einundzwanzig, hundert, hundertfünf, zweihundertfünfzig) und JSON-Serialisierbarkeit
- [ ] 2.2 `numberParser.js` von 1–999 auf 1–250 begrenzen (Parser + FILLERS/Plausibilität); Verifikation: `numberParser.test.js` angepasst und grün – Werte > 250 und 0 liefern `null`

## 3. ASR-Modul auf Vosk umbauen

- [ ] 3.1 `app/src/voice/asr.js` auf `vosk-browser` umbauen: gleiche exports `loadAsrModel(modelKey, onProgress)`, `transcribe(audioData, sampleRate)`, `getAsrStatus()`, `resetAsrForTests()`; intern Web Worker + `setGrammar(numberWords)`; Float32→Int16-PCM-Konvertierung; Verifikation: `asr.test.js` mit gemocktem Vosk grün (Load, Transcribe, Status, Fehlerpfad)
- [ ] 3.2 Modell-Laden aus `public/models/` mit Fortschritts-Callback (Progress über Fetch-Stream); Verifikation: Unit-Test mit gemocktem Fetch meldet progress 0→1 und state `ready`
- [ ] 3.3 `voiceInput.js` und `recorder.js` nicht verändern (Schnittstelle kompatibel); Verifikation: bestehende vitest-Suite für `voiceInput`/`recorder` bleibt grün ohne Änderungen

## 4. Service-Worker-Cache

- [ ] 4.1 `app/vite.config.js`: Runtime-Cache-Regel für `huggingface.co` entfernen, CacheFirst-Regel für `/models/*` (1 Jahr, ~10 Entries) ergänzen; `*.wasm`-Regel bleibt; Verifikation: `npm run build` erzeugt SW mit der neuen Regel (dist/sw.js prüfen)

## 5. UI & Einstellungen

- [ ] 5.1 Einstellungs-View: Modell-Label von „Whisper tiny/base" auf „Vosk de (1–250)“ umstellen, Modellwahl-Dropdown entfernen falls nur ein Modell; Verifikation: `npm run build` fehlerfrei, Einstellungen rendern
- [ ] 5.2 Status-Texte in `voiceInput.js` (`getVoiceStateLabel`) bleiben; ggf. „Modell wird geladen …“ beibehalten; Verifikation: Playwright-E2E `e2e/voice-input.spec.js` mit `__E2E_VOICE_MOCK__` grün (14/14)

## 6. Tests & Verifikation

- [ ] 6.1 Alle Unit-Tests grün: `cd app && npm test`; Verifikation: 0 fehlgeschlagene Tests (inkl. neuer numberWords/asr-Tests)
- [ ] 6.2 `npm run build` fehlerfrei; Verifikation: dist-Build ohne Fehler, Modell-Dateien im dist-Verzeichnis
- [ ] 6.3 E2E: `cd app && npm run test:e2e`; Verifikation: alle Playwright-Tests grün
- [ ] 6.4 Gerätetest auf dem iPhone (HTTPS-Preview `npm run preview:https`): 20 Zufallszahlen 1–250 sprechen, Trefferquote ≥ 95 % und Latenz < 2 s pro Clip messen, Flugmodus-Test (Modell gecacht → Erkennung ohne Netzwerk) durchführen; Verifikation: Protokoll in `openspec/changes/voice-input-vosk/device-test.md` mit Tabelle der 20 Zahlen

## Workflow follow-up

- Change nach erfolgreichem Gerätetest archivieren (`/opsx-archive`).
- `SPRACHERKENNUNG-RECHERCHE-ERGEBNISSE.md` bleibt als Entscheidungsdokument im Repo.
