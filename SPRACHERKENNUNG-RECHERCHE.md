# Recherche-Brief: Spracherkennung im Wedge Game auf dem iPhone

> Stand: 31.10.2026 · Erstellt für Übergabe in einen neuen Chat zur Recherche

---

## 1. Ausgangsproblem

Das Wedge Game (offline-first PWA für Golf-Distanztraining, Zielgerät iPhone/Safari) soll die geschlagene Distanz per Sprache erfassen. Die umgesetzte Lösung mit **Whisper (transformers.js) direkt im Browser** wurde auf einem echten iPhone getestet:

- **Ergebnis: sehr schlecht** – Erkennung unzuverlässig, selbst bei ruhiger Umgebung
- **Performance: übelst langsam** – vermutlich läuft Inferenz in **WASM statt WebGPU** (WebGPU auf dem Gerät nicht verfügbar/freigegeben)
- Auch **Whisper `base` (~75 MB)** war schlecht und sehr langsam → Architektur „kleines Modell im Browser" ist auf iPhone gescheitert

## 2. Kernfrage für die Recherche

> **„Ich glaube, auf den Apple-Service zu wechseln ist besser."** – geht das? Was bedeutet „Apple-Service" konkret im Kontext einer iPhone-PWA, und welche Optionen gibt es wirklich?

## 3. Bisherige Recherche-Ergebnisse (Fakten, Stand Okt 2026)

### 3.1 Web Speech API (`webkitSpeechRecognition`) auf dem iPhone

- Funktioniert in **Safari im normalen Tab** (seit iOS 14.5), **aber NICHT in einer zum Home-Bildschirm hinzugefügten Web-App/PWA**
- Offener WebKit-Bug seit 2022: https://bugs.webkit.org/show_bug.cgi?id=225298 – Apple-Entwickler: *„SpeechRecognition API is not available in SafariViewController and web apps added to Home Screen for now."*
- Bestätigung 2026: https://whatpwacando.today/speech-recognition/ – *„This feature works in Safari on iOS but not (yet) for installed web apps."*
- Selbst im Safari-Tab problematisch:
  - Audio wird an **Apples Server** geschickt (Dictation/Cloud) – **nicht on-device**, braucht Netzwerk
  - On-Device-Dictation muss in den iOS-Systemeinstellungen (Siri/Diktat) extra freigegeben sein
  - `continuous`-Modus auf iOS liefert oft nie ein Endergebnis
  - Feature-Detection meldet API als vorhanden, `start()` tut in PWA aber nichts

### 3.2 Echtes Apple On-Device Speech

- **`SFSpeechRecognizer`** mit `requiresOnDeviceRecognition = true` → echtes On-Device, offline, schnell, Deutsch unterstützt – **aber nur aus nativen Swift-Apps**, nicht aus WebViews/PWAs
- Ab **iOS 26**: **`SpeechAnalyzer`/`SpeechTranscriber`** (Nachfolger von SFSpeechRecognizer, WWDC 2025 Session 277) – on-device, ohne 1-Minuten-Cap, ebenfalls nur nativ
- Erreichbar aus Web-Content nur über **Capacitor/Cordova-Bridge** (natives Plugin ruft SFSpeechRecognizer auf)

### 3.3 Relevante Capacitor-Plugins

- `@capacitor-community/speech-recognition` (v7.0.1)
- Capawesome Speech Recognition (capawesome.io/docs/sdks/capacitor/speech-recognition) – low latency, partial results, native recognizer auf iOS/Android
- Cap-go/capacitor-speech-recognition

## 4. Projekt-Constraints (aus AGENTS.md + OpenSpec)

- **Offline-first PWA** ist Kernanforderung; App-Shell via `vite-plugin-pwa` (generateSW) geprecached
- **Privacy:** Proposal `voice-input-whisper` verlangt explizit *„Audio verlässt niemals das Gerät"*
- Sync läuft gegen Heimserver **FastAPI unter `http://wedge.internal`** (bestehende API, unverändert nutzbar)
- App: Vanilla JS + Vite, kein Framework; IndexedDB (idb) für lokale Daten; State Machine mit `awaiting-result`/`confirming`
- Server: Python via `uv`, SQLite (`server/data/wedge.db`)

## 5. Bereits umgesetzter Stand (Change `voice-input-whisper`, 10/10 Tasks done)

- `app/src/voice/numberParser.js` – deutscher Zahlen-Parser 1–999 + Plausibilitätsfilter (±20 %), 19 vitest-Tests
- `app/src/voice/asr.js` – transformers.js v3, Whisper tiny/base q8, WebGPU→WASM, Pipeline-Cache
- `app/src/voice/recorder.js` – getUserMedia, Resampling 16 kHz mono, Push-to-Talk, 6-s-Auto-Stop
- `app/src/voice/voiceInput.js` – Ende-zu-Ende Aufnahme→Transkript→Zahl
- UI: Mikrofon-Button im `awaiting-result`, TTS-Rückfrage im `confirming`, Einstellungen (Toggle/Modell), SW-Runtime-Caching für huggingface.co + .wasm
- Tests: 53/53 vitest grün, 14/14 Playwright grün (inkl. `e2e/voice-input.spec.js` mit Mocks)
- Verifikation: `npm run build` fehlerfrei; HTTPS-Preview läuft auf `https://192.168.178.116:4173`

## 6. Offene Optionen (Entscheidung steht aus)

| # | Option | On-Device | Offline | PWA-kompatibel | Aufwand |
|---|--------|-----------|---------|----------------|---------|
| A | **Capacitor-Hybrid** (PWA als Web-Content in nativer iOS-Hülle + natives Speech-Plugin mit SFSpeechRecognizer on-device) | ✅ | ✅ | Web-Teil ja | mittel |
| B | Reine native Swift-App mit SpeechAnalyzer (iOS 26) | ✅ | ✅ | nein – kompletter Neuaufbau | hoch |
| C | Bei PWA bleiben, Whisper verbessern (WebGPU erzwingen, größeres Modell, VAD) | ✅ | ✅ | ✅ | gering, aber auf iPhone offenbar gescheitert |
| D | Safari Web Speech API | ❌ (Apple-Server, außer Dictation freigegeben) | ❌ | ❌ in Home-Screen-App gar nicht | – |

**Favorit nach bisheriger Einschätzung: Option A (Capacitor-Hybrid)** – behält die bestehende PWA, holt aber echtes Apple On-Device Speech über die native Brücke; Sync gegen `wedge.internal` bleibt unverändert.

## 7. Konkrete Recherche-Fragen für den neuen Chat

1. Bestes Capacitor-Plugin 2026 für **on-device** Speech auf iOS (SFSpeechRecognizer `requiresOnDeviceRecognition` vs. SpeechAnalyzer iOS 26): Capawesome vs. `@capacitor-community/speech-recognition` vs. Eigenbau – deutsches On-Device-Modell zuverlässig? Offline-Garantie?
2. Capacitor + bestehende Vite-PWA: empfohlener Workflow 2026 (Build nach `app/dist`, `npx cap sync`, Xcode-Projekt, Live-Reload auf Gerät)? Lizenz/Store-Thema (kein App-Store-Publish nötig, nur lokal auf dem eigenen iPhone via Xcode/Developer-Modus)?
3. Funktioniert **IndexedDB + Service Worker + getUserMedia** zuverlässig in der Capacitor-WebView auf iOS 26? Bekannte Einschränkungen?
4. Alternative: **WhisperKit** (Apple Neural Engine, on-device, offline) nativ – besser als SFSpeechRecognizer für kurze deutsche Zahlen? Oder SpeechAnalyzer direkt?
5. Falls Hybrid: saubere Trennschicht im Web-Code – `nativeAsr.js` (Capacitor-Bridge) mit Fallback auf bestehendes Whisper im reinen Browser; TTS bleibt `speechSynthesis`.
6. Was kostet der Umstieg realistisch: Xcode installiert? Apple Developer Account für Geräte-Test nötig oder reicht kostenloser Account / TestFlight-lokal?

## 8. Relevante Links

- WebKit-Bug (SpeechRecognition nicht in Home-Screen-Apps): https://bugs.webkit.org/show_bug.cgi?id=225298
- whatpwacando.today Speech Recognition: https://whatpwacando.today/speech-recognition/
- Apple WWDC 2025 Session 277 (SpeechAnalyzer): https://developer.apple.com/videos/play/wwdc2025/277/
- SFSpeechRecognizer Doku: https://developer.apple.com/documentation/speech/sfspeechrecognizer
- Capawesome Speech Recognition: https://capawesome.io/docs/sdks/capacitor/speech-recognition/
- @capacitor-community/speech-recognition: https://www.npmjs.com/package/@capacitor-community/speech-recognition
- Picovoice „iOS Speech Recognition in 2026": https://picovoice.ai/blog/ios-speech-recognition/
- MDN SpeechRecognition: https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition

## 9. Repo-Lage

```
/Users/joelewig/projects/wedge_game/
├── app/                          # Vite-PWA (aktuell laufend: https://192.168.178.116:4173)
│   └── src/voice/                # asr.js, recorder.js, numberParser.js, voiceInput.js (+ Tests)
│   └── e2e/voice-input.spec.js   # Playwright mit __E2E_VOICE_MOCK__
├── server/                       # FastAPI-Sync-Backend (unverändert)
└── openspec/changes/voice-input-whisper/   # Change-Artefakte, model-comparison.md, offline-verification.md
```
