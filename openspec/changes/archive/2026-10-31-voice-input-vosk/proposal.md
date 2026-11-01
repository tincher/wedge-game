# Proposal

## Why

Die umgesetzte Spracherkennung mit Whisper (transformers.js) direkt im Browser wurde auf einem echten iPhone getestet und lieferte **unzuverlässige Ergebnisse und inakzeptable Latenz** (Inferenz lief in WASM statt WebGPU). Die Web Speech API steht in der installierten Home-Screen-PWA nicht zur Verfügung (WebKit-Bug 225298), und eine native App/Capacitor-Hülle ist unerwünscht (Apple Developer Account, 7-Tage-Signatur). Gesucht ist eine Lösung, die **in der bestehenden PWA bleibt, vollständig offline/on-device arbeitet und für den engen Use Case (deutsche Zahlen 1–250) zuverlässig ist**.

## What Changes

- **ASR-Backend-Wechsel:** Von Whisper (transformers.js) zu **Vosk** (`vosk-browser`, WebAssembly im Web Worker) in `app/src/voice/` – gleiche Modul-Schnittstelle (`loadAsrModel` / `transcribe` / `getAsrStatus`), `voiceInput.js`, `recorder.js` und UI bleiben unverändert.
- **Grammatik-beschränkte Erkennung:** `Recognizer.setGrammar()` mit der Phrasenliste aller deutschen Zahlenwörter **1–250** plus `[unk]` – dadurch praktisch fehlerfreie Erkennung im engen Vokabular statt freier (fehleranfälliger) Transkription.
- **Zahlenbereich 1–250:** `numberParser.js` wird konsistent von 1–999 auf 1–250 eingeschränkt (Parser + Tests), passend zu den Golf-Distanzen.
- **Modell-Hosting:** Deutsches Vosk-Modell (`vosk-model-small-de-0.15`, ~45 MB) wird aus `app/public/models/` vom eigenen App-Host ausgeliefert und über Service-Worker-Cache offline verfügbar gemacht (statt Download von huggingface.co).
- **Entfallender Whisper-Download:** Die Runtime-Cache-Regel für `huggingface.co` und die transformers.js-Dependency werden entfernt; `@huggingface/transformers` fliegt aus `package.json` raus, `vosk-browser` kommt rein.
- **Fallback-Kette:** Vosk+Grammatik als Default; manuelle Eingabe bleibt gleichwertig. Whisper wird nicht mehr als zweites ASR-Backend geführt.

## Capabilities

### New Capabilities

Keine – die bestehende Capability wird modifiziert.

### Modified Capabilities

- `voice-shot-entry`: Die Erkennung wechselt das Backend (Whisper → Vosk WASM) und nutzt eine grammatik-beschränkte Phrasenliste (Zahlenwörter 1–250); der Zahlenbereich des Parsers wird von 1–999 auf 1–250 geändert; das Modell wird statt von huggingface.co vom eigenen App-Host gecacht. Aufnahme, Offline-/Privacy-Anforderung, Bestätigungsflow und manueller Fallback bleiben unverändert.

## Impact

- `app/package.json`: `- @huggingface/transformers`, `+ vosk-browser`
- `app/src/voice/asr.js` → Umbau auf Vosk (oder neues `voskAsr.js` mit gleicher Schnittstelle); `recorder.js`, `voiceInput.js`, `numberParser.js` (Bereich 1–250), UI unverändert bzw. minimal angepasst
- `app/vite.config.js`: Runtime-Cache-Regel für `/models/*` statt `huggingface.co`
- `app/public/models/`: Vosk-Modell (~45 MB) – Lizenz des small-de-Modells vor Commit klären (Apache 2.0 bevorzugt)
- Tests: `asr.test.js` an Vosk-Mocks anpassen, `numberParser.test.js` auf 1–250, Playwright-E2E mit bestehendem `__E2E_VOICE_MOCK__`
- `openspec/changes/voice-input-whisper/` bleibt als archivierte Historie; `SPRACHERKENNUNG-RECHERCHE-ERGEBNISSE.md` dokumentiert die Entscheidung
- Keine Server-Änderungen
