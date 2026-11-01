# Design

## Context

Bestehender Stand: `voice-input-whisper` (archiviert) implementierte ASR via transformers.js/Whisper im Browser. Auf einem echten iPhone war die Qualität unzuverlässig und die Inferenz langsam (WASM statt WebGPU). Web Speech API ist in der Home-Screen-PWA nicht verfügbar (WebKit-Bug 225298). Native App/Capacitor ist ausgeschlossen (kein Apple Developer Account gewünscht). Constraints: offline-first PWA, Audio verlässt niemals das Gerät, Vanilla JS + Vite, Sync gegen `wedge.internal` unverändert. Recherche-Ergebnisse siehe `SPRACHERKENNUNG-RECHERCHE-ERGEBNISSE.md`.

## Goals / Non-Goals

**Goals:**
- Zuverlässige Erkennung kurzer deutscher Zahlenäußerungen (1–250) in der bestehenden PWA, auch in der installierten Home-Screen-App
- Vollständig on-device und offline nach einmaligem Modell-Download, keine externen Accounts/Keys
- Minimale Änderung der bestehenden Architektur: `voiceInput.js`, `recorder.js`, UI und Bestätigungsflow bleiben unverändert
- Modell klein genug für SW-Cache (~45 MB statt 74 MB Whisper base)

**Non-Goals:**
- Freie Transkription beliebiger Sprache (nur Zahlen 1–250)
- Streaming/Partial Results in Echtzeit (Push-to-Talk mit End-Ergebnis reicht, wie bisher)
- Native App oder Capacitor-Hülle
- Server-seitige ASR (verletzt Privacy/Offline)
- Whisper als zweites Backend behalten

## Decisions

1. **Vosk (`vosk-browser`, WASM) statt Whisper.** Kaldi-basiert, Apache-2.0, läuft als WebAssembly im Web Worker – kein `SpeechRecognition`-API nötig, damit kein WebKit-Bug 225298, funktioniert in der Home-Screen-PWA. Kein Account, keine Online-Key-Validierung (Picovoice scheidet 2026 deshalb aus: B2B-only + AccessKey braucht Internet). Alternative considered: Whisper+WebGPU (auf Gerät gescheitert), Web Speech API (nicht in PWA), Picovoice Leopard (Lizenz/Key), Moonshine/Parakeet (English-only), Capacitor (native Hülle unerwünscht).
2. **Grammatik-beschränkung via `setGrammar`.** Phrasenliste = deutsche Zahlenwörter 1–250 + `[unk]` (JSON-Array, z. B. `["eins",…,"zweihundertfünfzig","[unk]"]`). Bei so kleinem Vokabular ist die Erkennung praktisch fehlerfrei – das löst das Whisper-Qualitätsproblem architektonisch statt über Modellgröße. `numberParser.js` bleibt als deterministischer Post-Process und wird auf 1–250 begrenzt.
3. **Modell vom eigenen Host, nicht von alphacephei.com/huggingface.co.** `vosk-model-small-de-0.15` (~45 MB) liegt in `app/public/models/` und wird beim Build mit ausgeliefert; SW precacht ihn. Das garantiert Offline nach erstem Load und macht die App unabhängig von externen Modell-Hosts. Lizenz vor Commit klären (Apache 2.0 bevorzugt; CC-BY-NC-SA für privates Training akzeptabel, aber dokumentieren).
4. **Gleiche Modul-Schnittstelle.** `asr.js` behält `loadAsrModel(modelKey, onProgress)`, `transcribe(audioData, sampleRate)`, `getAsrStatus()` – intern Vosk statt transformers.js. `recorder.js` liefert bereits Float32Array 16 kHz mono; Konvertierung zu Int16-PCM (~5 Zeilen). `voiceInput.js` inkl. `__E2E_VOICE_MOCK__` bleibt unangetastet.
5. **WASM-Cache-Regel bleibt, HF-Regel fliegt raus.** `vite.config.js`: Runtime-Cache für `*.wasm` bleibt (Vosk-WASM), neue CacheFirst-Regel für `/models/*`; die `huggingface.co`-Regel und `@huggingface/transformers` werden entfernt.

## Risks / Trade-offs

- [Vosk small-de WER (~13–14 % auf Testsets) ist schlechter als große Modelle] → Mitigation: Grammatik auf 251 Phrasen reduziert den Suchraum massiv; Gerätetest mit 20 Zufallszahlen 1–250 muss ≥ 95 % Treffer liefern, sonst Lizenz/Modell-Alternative (`uhh-lt/vosk-model-tuda-de`) prüfen.
- [small-de-Modell-Lizenz könnte CC-BY-NC-SA statt Apache 2.0 sein] → Mitigation: vor Commit verifizieren; für privates Training ok, im Design dokumentieren; Fallback auf Apache-lizenziertes Modell.
- [`setGrammar` erwartet Wörter im Modell-Vokabular] → Mitigation: Zahlenwörter 1–250 sind im deutschen Modell enthalten; `[unk]` als Catch-all; Test deckt Grenzfälle ab (z. B. „hundertfünfzig“).
- [WASM-Speicher auf iOS (~300 MB RAM erwartet)] → Mitigation: Modell nach Erkennung nicht aggressiv entladen (Folgeschläge schnell), RAM im Gerätetest beobachten.
- [iOS evictet große Caches] → Mitigation: Modell liegt im SW-Precache (robuster als Runtime-Cache); bei Eviction erneuter Download mit Fortschrittsanzeige.
- [Homophone/ undeutliche Aussprache bei Wind] → Mitigation: Bestätigungspflicht + Plausibilitätsfilter (±20 %) + sofortiger Retry bleiben bestehen.

## Migration Plan

1. `npm i vosk-browser`, `@huggingface/transformers` entfernen
2. Modell nach `app/public/models/vosk-model-small-de-0.15/` entpacken, Lizenz dokumentieren
3. `asr.js` auf Vosk umbauen, Grammatik-Generator (1–250) als `numberWords.js`
4. `numberParser.js` auf 1–250 begrenzen + Tests
5. `vite.config.js`: Cache-Regeln anpassen
6. Tests (vitest + Playwright) grün, dann Gerätetest auf dem iPhone (HTTPS-Preview) mit 20 Zufallszahlen 1–250

Rollback: Branch des Changes revertieren – die UI/State-Machine-Integration ist unverändert, Whisper-Code bleibt im Git-Verlauf.

## Open Questions

- Exakte Lizenz von `vosk-model-small-de-0.15` (Apache 2.0 vs. CC-BY-NC-SA) – vor Commit klären; beeinflusst nur Dokumentation, nicht Architektur.
- Reicht `vosk-model-small-de-0.15` auf dem Platz (Wind) mit Grammatik, oder braucht es `uhh-lt/vosk-model-tuda-de`? – entscheidet der Gerätetest; Architektur bleibt gleich.
