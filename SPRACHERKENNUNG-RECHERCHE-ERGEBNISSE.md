# Ergebnisse: Abschnitt 7 beantwortet + weitere Lösungen ohne native App

> Stand: 31.10.2026 · Ergänzung zu `SPRACHERKENNUNG-RECHERCHE.md` (Abschnitt 7)
> Zusätzliche Prämisse des Nutzers: **keine native App** (kein Apple Developer Account, kein $99/Jahr) und **PWA bevorzugt** – Whisper lieferte auf dem Gerät keine brauchbare Qualität.
>
> **Update nach Nutzerfeedback (31.10.2026):** Da Whisper qualitativ gescheitert ist, verschiebt sich die Empfehlung klar auf **grammatik-beschränkte Erkennung** (Vosk + Zahlen-Grammatik, siehe Teil 4). Picovoice scheidet 2026 aus (B2B-only, AccessKey braucht Internet).

---

## Teil 1 – Antworten auf die 6 Fragen aus Abschnitt 7

### Frage 1: Bestes Capacitor-Plugin 2026 für on-device Speech auf iOS

**Empfehlung: Capawesome Speech Recognition** (`@capawesome/capacitor-speech-recognition`, Open Source unter capawesome-team/capacitor-plugins, Basis-Version kostenlos).

- Explizite Unterstützung für **iOS 26 `SpeechTranscriber`** via `useSpeechTranscriber: true` – volles On-Device, **ohne** den „Speech data will be sent to Apple"-Permission-Dialog (nur Mikrofon-Permission nötig).
- `requireOnDeviceRecognition: true` erzwingt On-Device (wirft sonst Fehler statt still an Apple-Server zu senden).
- **`contextualStrings`** – ideal für unseren Use Case: deutsche Zahlenwörter („dreiundsiebzig", „hundertfünf" …) als Recognition-Hints. Auf iOS 26 landen sie in der `AnalysisContext` des SpeechAnalyzer, auf dem Legacy-Pfad in `SFSpeechRecognizer`.
- `getOnDeviceLanguages()` / `downloadOnDeviceLanguage()` / `isAvailable()` – sauberes Modell-Management (offline nach erstem Download).
- Deutsch: `de-DE` wird von beiden Pfaden on-device unterstützt (DictationTranscriber unterstützt dieselben Sprachen wie der On-Device-SFSpeechRecognizer, inkl. Deutsch).

Alternativen:
- **`@capgo/capacitor-speech-recognition`** (kostenlos): default `SFSpeechRecognizer`, `useOnDeviceRecognition: true` schaltet auf iOS 26+ den SpeechAnalyzer-Pfad. Ebenfalls contextualStrings. Qualitativ sehr ähnlich; Capawesome hat die sauberere iOS-26-/SpeechTranscriber-Integration und aktivere Pflege.
- **`@capacitor-community/speech-recognition`** (v7): funktional, aber weniger gepflegt; kein SpeechAnalyzer-Support.
- **Eigenbau**: ~100 Zeilen Swift (SpeechTranscriber + `requiresOnDeviceRecognition`-Äquivalent) – machbar, aber warum, wenn Capawesome es pflegt.

**Wichtig für „Audio verlässt niemals das Gerät":** Immer `requiresOnDeviceRecognition`/`useSpeechTranscriber` setzen **und** vorher `supportsOnDeviceRecognition` bzw. `isOnDeviceRecognitionAvailable()` prüfen – sonst schickt Apple default-mäßig an die Server. Auf manchen Geräten/Locales kann on-device für `de-DE` nicht verfügbar sein → sauberer Fehler statt Datenleck.

### Frage 2: Capacitor + bestehende Vite-PWA – Workflow 2026

Standard-Workflow (offizielle Capacitor-Docs):

```bash
cd app
npm run build            # baut nach app/dist (webDir in capacitor.config)
npx cap sync ios         # kopiert dist + Plugin-Natives ins ios/-Projekt
npx cap open ios         # öffnet Xcode
```

- **Dev/Live-Reload:** `capacitor.config.ts` mit `server: { url: 'https://192.168.178.116:4173', cleartext: true }` – WebView lädt dann den Vite-Dev-Server statt des Bundles (nur für Dev, vor Release entfernen).
- **Kosten/Store:** Für reines Testen auf dem **eigenen iPhone reicht eine kostenlose Apple-ID** („Personal Team") in Xcode – **kein $99-Account nötig**, kein App-Store-Publish. Aber: Provisioning-Profile läuft nach **7 Tagen ab**, max. **3 Apps** gleichzeitig. Workarounds: SideStore/AltStore mit on-device Background-Refresh (VPN-basiert, auto re-sign), oder manuelles Re-Sign alle 7 Tage. → Genau der Grund, warum der Nutzer „keine native App" will.

### Frage 3: IndexedDB + Service Worker + getUserMedia in der Capacitor-WebView (iOS 26)

- **IndexedDB:** persistent und zuverlässig (WKWebView nutzt standardmäßig einen persistenten Data Store). Storage-Eviction durch iOS bleibt ein generelles iOS-Thema, kein Capacitor-spezifisches.
- **Service Worker:** **registrieren sich auf `capacitor://localhost` NICHT** (bekanntes Capacitor-Issue #7069 – SW auf custom scheme nicht erlaubt). Konsequenz: Der `generateSW`-Precache ist im Hybrid-Modus **überflüssig** – Offline kommt aus dem nativen Bundle (alles lokal ausgeliefert). Die PWA bleibt parallel im Browser voll funktionsfähig.
- **getUserMedia:** funktioniert in der WKWebView; `NSMicrophoneUsageDescription` in `Info.plist` nötig (Capacitor setzt die Keys automatisch, wenn das Plugin Permissions deklariert).
- **Capacitor 8.x braucht Xcode 26 / iOS-26-SDK** (seit 28.04.2026 Pflicht für Store-Uploads; lokal auf eigenem Gerät mit Personal Team ebenfalls Xcode 26 empfohlen).

### Frage 4: WhisperKit vs. SFSpeechRecognizer vs. SpeechAnalyzer für kurze deutsche Zahlen

Benchmarks 2026 (LibriSpeech, clean/noisy WER):

| Engine | clean WER | noisy WER |Anmerkung |
|---|---|---|---|
| SpeechAnalyzer (iOS 26) | **2.12 %** | **4.56 %** | ~3,5–4× besser als legacy SFSpeechRecognizer; ~2× schneller als Whisper large-v3-turbo; Modell kommt mit dem OS (kein Download) |
| WhisperKit small | 3.74 % | 7.95 % | Argmax, MIT, breiteste Sprachabdeckung, aber große Modelle (~hundreds MB) |
| Whisper base | 5.42 % | 12.51 % | |
| Whisper tiny | 7.88 % | 17.04 % | unser gescheitertes Browser-Modell |
| SFSpeechRecognizer (legacy, on-device) | 9.02 % | 16.25 % | **aber: einziger mit Custom Vocabulary / contextualStrings** |

Für **kurze deutsche Zahlen (1–999)**:
1. **SpeechTranscriber (iOS 26) via Capawesome** – beste rohe Accuracy, kein Permission-Dialog, kein Modell-Download. Aber: **kein Custom Vocabulary** (Argmax-Benchmark: bei Keyword-Erkennung schlägt legacy SFSpeechRecognizer mit Custom Vocabulary den SpeechAnalyzer).
2. **SFSpeechRecognizer mit `contextualStrings` = alle Zahlenwörter 1–999** – die hints sind genau unser Vorteil; 1-Minuten-Cap stört nicht (Clips ≤ 6 s). Auf iOS 26 evtl. `preferLegacyRecognizer` nötig, wenn SpeechAnalyzer-Pfad die Hints ignoriert.
3. **WhisperKit** – overkill für Zahlen, riesige Modelle; nur wenn freie Transkription gewünscht wäre. Nicht empfohlen hier.

Praxis-Tipp: Beide Pfade über das Plugin testen (`useSpeechTranscriber` an/aus), mit den 5 Testdistanzen aus `model-comparison.md` messen.

### Frage 5: Trennschicht im Web-Code

Ja, sauber machbar – bestehende Struktur `app/src/voice/` erweitern:

```
app/src/voice/
├── voiceInput.js        # Orchestrierung (unverändert): Aufnahme → ASR → numberParser → confirming
├── nativeAsr.js         # NEU: Capacitor.isNativePlatform() → Capawesome SpeechRecognition (de-DE, on-device, contextualStrings)
├── asr.js               # bestehend: transformers.js Whisper (Fallback reiner Browser)
├── recorder.js          # getUserMedia (funktioniert in beiden Welten)
└── numberParser.js      # unverändert (Post-Processing)
```

Logik: `voiceInput.js` wählt zur Laufzeit `Capacitor.isNativePlatform() ? nativeAsr : asr`. **TTS bleibt `speechSynthesis`** – funktioniert in WKWebView und Safari-PWA gleichermaßen. Tests: `nativeAsr` per Mock (analog `__E2E_VOICE_MOCK__`) abdecken.

### Frage 6: Realistische Kosten des Umstiegs

- **Xcode:** kostenlos, braucht aber einen Mac (Heimserver ist macOS → vorhanden).
- **Apple Developer Account:** für reines Sideloading auf das eigene iPhone **nicht nötig** – kostenlose Apple-ID/Personal Team reicht. Einschränkungen: 7-Tage-Signatur (SideStore/AltStore auto-refresh oder manuell), max. 3 sideload-Apps, ~10 App-IDs/Woche.
- **Capawesome-Plugin:** Basis Open Source/kostenlos.
- **Zeit:** `cap init` + `cap add ios` + erstes `pod install` + Xcode-Erstbuild ca. 1–2 h; danach pro Änderung nur `npm run build && npx cap sync`.

---

## Teil 2 – Weitere Lösungen OHNE native App (Nutzerwunsch: kein Dev Account)

Da Capacitor technisch doch eine native Hülle ist (mit 7-Tage-Signatur-Zirkus beim kostenlosen Account), hier die reinen Web-/PWA-Optionen, priorisiert:

### Option W1: Whisper in der PWA – aber wirklich mit WebGPU (iOS 26) ⭐ zuerst testen

Der bisherige Fehlschlag („WASM statt WebGPU") ist sehr wahrscheinlich ein **Geräte-/OS-Problem, kein Architekturproblem**: **WebGPU ist seit iOS 26 / Safari 26 stable auf dem iPhone verfügbar** (Metal-backed, laut web.dev „Safari: WebGPU in iOS 26“). Auf iOS ≤ 25 oder ohne freigeschaltetes WebGPU fällt transformers.js auf WASM zurück → „übelst langsam".

- Auf dem Ziel-iPhone prüfen: iOS 26+? Safari → WebGPU verfügbar (`navigator.gpu`)? Ggf. Einstellungen → Safari → Erweitert → Experimentelle Features.
- Dann in `app/src/voice/asr.js`: `device: 'webgpu'` hart forcieren, wenn `navigator.gpu` vorhanden; Modell-Empfehlung mit WebGPU: **Whisper base q8 (~74 MB)** oder sogar **small q8** – deutlich bessere deutsche Zahlen als tiny. Caveat: onnxruntime-web meldet GPU-Process-Crashes in Safari bei sehr großen Single-Pass-Workloads (Issue #33753) → tiny/base sind safe, small testen.
- Bleibt 100 % PWA, offline, on-device, funktioniert auch in der Home-Screen-App (kein WebKit-SpeechRecognition involviert).
- **Aktion:** `model-comparison.md` auf dem Gerät mit iOS 26 + WebGPU erneut ausfüllen (tiny vs. base vs. small, Inferenzzeit pro Clip).

### Option W2: **Vosk (Apache 2.0) im Browser + Zahlen-Grammatik** ⭐ stärkster reiner PWA-Kandidat

- **Warum das Whisper-Qualitätsproblem löst:** Statt freier Transkription nutzt man `Recognizer.setGrammar(JSON)` mit einer **Phrasenliste der deutschen Zahlenwörter 1–250** (plus `[unk]`) – laut Nutzer sind nur Distanzen 1–250 relevant (Golf-Wedge-Bereich). Grammatik-beschränkte Erkennung ist bei so begrenztem Vokabular praktisch fehlerfrei – das ist genau unser Use Case. Vosk/Kaldi ist dafür gebaut („reconfigurable vocabulary for best accuracy", „grammar restricts recognition to a predefined set of phrases, dramatically improving accuracy for command-driven interfaces").
- **Läuft als WASM im Browser** (`vosk-browser` npm-Package, WebAssembly + Web Worker + Web Audio) – kein `SpeechRecognition`-API, damit **kein WebKit-Bug 225298**, funktioniert auch in der **installierten Home-Screen-PWA**, komplett offline, on-device, **Apache-2.0-lizenziert, kein Account, keine Key-Validierung**.
- **Deutsches Modell:** `vosk-model-small-de-0.15` (~45 MB, small-Modelle sind für Smartphones gemacht, ~200–300 MB RAM zur Laufzeit). Lizenz: Modelle meist Apache 2.0 (de-0.21 big ist Apache 2.0; small-de-0.15 prüfen – einige kleine Modelle sind CC-BY-NC-SA; für privates Training ok, sonst big-Modell-Alternative `uhh-lt/vosk-model-tuda-de`).
- **Latenz:** Kaldi ist streaming-fähig, auf dem iPhone RTF < 1 erwartet; mit Grammar sogar schneller (solyarisoftware/voskJs: partial latency „few msecs" mit Grammar).
- **Modell-Caching:** Modell-Datei (~45 MB) einmalig laden und im Service Worker / IndexedDB cachen (wie bisher für Whisper geplant) → danach offline.
- **Integration:** neues `app/src/voice/voskAsr.js` hinter derselben Trennschicht; `numberParser.js` bleibt als Fallback (z. B. für „3 und 70"-Formulierungen, die die Grammatik nicht abdeckt).
- **Fallback-Kette in der PWA:** Vosk+Grammar → (optional) Whisper base mit WebGPU → manuelle Eingabe.

> ~~Picovoice Leopard~~: 2026 **ausgeschlossen** – Picovoice ist B2B-only („no dedicated free or paid plans for personal or non-commercial use", FAQ 2026), Preise ab $899/Monat, und der AccessKey muss **online validiert** werden („You would need internet connectivity to validate your AccessKey … even though the voice recognition is running 100% offline"). Beides widerspricht den Projekt-Constraints. (Leopard wäre technisch gut: Deutsch, 37 MB Modell, German WER 14.5 % vs. Whisper tiny 33.7 % – aber Lizenz/Key machen es unbrauchbar.)

### Option W3: Siri-Shortcut „Dictate Text" (on-device) → URL-Callback in die PWA

- Shortcuts-Aktion **„Dictate Text"** läuft mit aktiviertem On-Device-Dictation (Einstellungen → Allgemein → Tastatur → Diktat) **on-device und offline**, auch für Deutsch.
- Shortcut hängt das Ergebnis als Query-Parameter an eine URL: `webapp://https://<host>/?shot=<text>` – seit iOS 26 öffnet `webapp://` gezielt die **installierte Home-Screen-Web-App** (bestätigt in iOS-26-Community-Reports). Fallback: normale https-URL mit Parameter.
- Die PWA liest `?shot=` beim Start, schickt es durch den bestehenden `numberParser` → `confirming`-Flow.
- Kosten: 0 €, keine native App, on-device, offline. **Nachteil:** Einmaliges manuelles Einrichten des Shortcuts durch den Nutzer, UX-Bridge (App-Wechsel), kein Push-to-Talk inside der App. Eher Fallback/Ergänzung als Hauptlösung.

### Option W4: Web Speech API im normalen Safari-Tab (nicht installiert)

- `webkitSpeechRecognition` funktioniert im **Safari-Tab** (seit iOS 14.5); mit aktiviertem **On-Device-Dictation** sogar on-device/offline. Aber: **weiterhin nicht in Home-Screen-PWAs** (WebKit-Bug 225298: Status „RESOLVED LATER", letzter Kommentar März 2025 – 2026 weiter ungelöst; whatpwacando.today bestätigt „works in Safari on iOS but not (yet) for installed web apps").
- Ohne On-Device-Dictation schickt Apple Audio an seine Server → widerspricht der Privacy-Anforderung.
- → Nur gangbar, wenn man auf „Zum Home Screen hinzufügen" verzichtet. Widerspricht dem App-Anspruch. Nicht empfohlen.

### Option W5: ASR auf dem Heimserver (`wedge.internal`) – spec-widersprüchlich, nur als Fallback

- Technisch attraktiv: `faster-whisper` (small, int8) auf dem Mac-Heimserver transkribiert 2–4-s-Clips in Echtzeit (RTF ≪ 0.1 auf M4), Endpoint z. B. `POST /api/asr` im bestehenden FastAPI.
- **Aber:** widerspricht zwei Kernanforderungen aus `voice-input-whisper/proposal.md`: „Audio verlässt niemals das Gerät" und Offline-first (auf dem Platz ist `wedge.internal` ohne Hotspot nicht erreichbar).
- Nur akzeptabel, wenn die Privacy-/Offline-Anforderung bewusst gelockert wird. Nicht empfohlen.

### Verworfen

- **Moonshine (Useful Sensors):** optimiert für kurze Clips, aber die nicht-streaming Modelle sind **English-only** (andere Sprachen unter Non-Commercial-Lizenz, unklar für Deutsch) → für deutsche Zahlenwörter nicht zuverlässig.
- **Parakeet TDT (NVIDIA):** english-only → für Deutsch ungeeignet.
- **Reine native Swift-App (Option B):** vom Nutzer ausgeschlossen (Dev-Account-Kosten-Thema – wobei auch hier kostenlos ginge, siehe Frage 6; grundsätzlich aber „keine native App" gewünscht).

---

## Teil 3 – aktualisierte Optionen-Tabelle

| # | Option | On-Device | Offline | Installierte PWA | Dev-Account nötig | Aufwand | Empfehlung |
|---|--------|-----------|---------|------------------|-------------------|---------|------------|
| **W2** | **Vosk WASM + Zahlen-Grammatik (`setGrammar`) in bestehender PWA** | ✅ | ✅ | ✅ | ❌ | mittel | **1. umsetzen** |
| W1 | Whisper + WebGPU (iOS 26) in bestehender PWA | ✅ | ✅ | ✅ | ❌ | gering | nur als Fallback (Qualität auf Gerät gescheitert) |
| W3 | Siri-Shortcut Dictate → `webapp://`-Callback | ✅ | ✅ | ✅ (als Callback-Ziel) | ❌ | gering, UX holprig | nutzer-eingerichteter Fallback |
| W4 | Web Speech API im Safari-Tab (nicht installiert) | ⚠️ nur mit On-Device-Dictation | ⚠️ | ❌ (WebKit-Bug 225298) | ❌ | gering | nicht empfohlen |
| W5 | faster-whisper auf `wedge.internal` | ❌ (Audio verlässt Gerät) | ❌ (braucht Netz zum Server) | ✅ | ❌ | mittel | nur bei Spec-Änderung |
| ~~W6~~ | ~~Picovoice Leopard Web~~ | ✅ | ❌ (AccessKey-Validierung braucht Netz) | ✅ | ❌ | – | **2026 ausgeschlossen: B2B-only, ab $899/Monat** |
| A | Capacitor + Capawesome Speech (SpeechTranscriber + contextualStrings) | ✅ | ✅ | Web-Teil ja | ❌ (kostenlose Apple-ID, 7-Tage-Refresh) | mittel | letzte Eskalation |
| B | Reine native Swift-App | ✅ | ✅ | nein | ❌ für eigenes Gerät, $99 nur für Store | hoch | ausgeschlossen |

## Empfohlene Reihenfolge (angepasst nach Nutzerfeedback: PWA bevorzugt, Whisper-Qualität unzureichend)

1. **W2 – Vosk + Grammar (Hauptlösung):** `vosk-browser` (WASM) in die bestehende PWA, `vosk-model-small-de-0.15` (~45 MB) über SW-Cache laden, Recognizer mit `setGrammar(JSON.stringify([…alle Zahlenwörter 1–999…,'[unk]']))`. Misst sich praktisch fehlerfrei, weil die Grammatik den Suchraum auf 1000 erlaubte Phrasen einschränkt. 100 % PWA, offline, on-device, Apache 2.0, kein Account, kein Dev-Account.
2. **W1 – Whisper+WebGPU** nur als sekundärer Fallback im selben `asr.js` (wenn z. B. die Grammatik-Phrase nicht greift und freies Transkript nötig ist).
3. **W3 – Siri-Shortcut** als dokumentierter nutzer-eingerichteter Fallback (z. B. falls WASM auf einem alten Gerät Probleme macht).
4. **A – Capacitor/Capawesome** nur wenn W2 auf dem Gerät scheitert – dann kostenlose Apple-ID + SideStore, kein $99 nötig.

## Teil 3a – Passt Vosk in die bestehende Architektur? Ja – reines JS/WASM

- **`vosk-browser` (npm)** ist ein JavaScript-Package: Vosk als **WebAssembly**, lauffähig in einem **Web Worker**, Audio rein über die Web Audio API. Kein `SpeechRecognition`-API → WebKit-Bug 225298 irrelevant → funktioniert auch in der installierten Home-Screen-PWA.
- **Schnittstelle zur bestehenden Architektur ist minimal:**
  - `recorder.js` liefert bereits **Float32Array, 16 kHz mono** – genau das, was Vosk braucht (nur Float32→Int16-PCM konvertieren, ~5 Zeilen, siehe `createPlaybackUrl` in `recorder.js` für das umgekehrte WAV-Encoding).
  - `asr.js` ist das **einzige Modul, das ausgetauscht/erweitert** wird: gleiche Signatur `loadAsrModel()` / `transcribe(audioData, sampleRate)` / `getAsrStatus()` – nur das Backend wechselt von transformers.js zu `vosk-browser` + `setGrammar(…)`.
  - `voiceInput.js` bleibt **unverändert** (inkl. `__E2E_VOICE_MOCK__`-Hook für Playwright), `numberParser.js` bleibt als Post-Processing/Fallback.
- **PWA/Caching:** `vite.config.js` hat bereits eine Runtime-Cache-Regel für `*.wasm` (CacheFirst, 1 Jahr). Das Vosk-Modell (~45 MB, `public/models/vosk-model-small-de-0.15/…`) kommt in `globPatterns` bzw. eine eigene CacheFirst-Regel für `/models/` – dann ist nach erstem Laden alles offline.
- **Voraussetzungen auf dem iPhone:** WASM-SIMD (Safari unterstützt das seit Jahren), Web Worker in der Home-Screen-PWA (funktioniert), getUserMedia (funktioniert, HTTPS-Preview vorhanden). Kein WebGPU nötig – Vosk läuft auf CPU/WASM, auf dem iPhone RTF < 1 erwartet.
- **Einschränkung:** `setGrammar` erwartet beim small-de-Modell, dass die Wörter im Modell-Vokabular existieren – deutsche Zahlenwörter 1–999 sind im deutschen Modell enthalten; `[unk]` als Catch-all. Lizenz des small-de-Modells vor Commit prüfen (Apache 2.0 vs. CC-BY-NC-SA).

## Teil 4 – Konkreter Umsetzungsplan für W2 (Vosk + Grammar in der PWA)

1. **Grammatik generieren:** Deutsche Zahlenwörter **1–250** als Phrasenliste (zur Build-Zeit oder lazy im Client generiert – dieselben Wörter, die `numberParser.js` kennt: eins, zwei, … hundertfünfzig, … zweihundertfünfzig). JSON: `["eins","zwei",…,"zweihundertfünfzig","[unk]"]` – nur 251 Einträge statt 1000, entsprechend kleinerer/schnellerer Dekodier-Graph.
2. **Modul `app/src/voice/voskAsr.js`:** `vosk-browser` einbinden (Web Worker), Modell von eigenem Host/`public/models/` laden (nicht von alphacephei.com zur Laufzeit – SW-Precache/own hosting für Offline), `createModel` + `KaldiRecognizer` + `setGrammar`. Aufnahme unverändert über bestehenden `recorder.js` (getUserMedia, 16 kHz mono PCM) → `recognizer.acceptWaveform`.
3. **Trennschicht:** `voiceInput.js` wählt Backend: Vosk+Grammar als Default, Whisper (`asr.js`) als Fallback, manuelle Eingabe bleibt.
4. **Caching:** Modell (~45 MB) + `.wasm` in den `generateSW`-Precache bzw. Runtime-Cache legen (analog bisherigem Whisper-Ansatz, jetzt deutlich kleiner).
5. **Tests:** vitest mit gemocktem Vosk (analog `__E2E_VOICE_MOCK__`), Playwright-E2E mit Mock; Gerätetest mit den 5 Distanzen aus `model-comparison.md` (dort Vosk-Spalte ergänzen).
6. **Lizenz-Check vor Commit:** small-de-Modell-Lizenz verifizieren (CC-BY-NC-SA wäre für privates Training ok; Apache 2.0 bevorzugt – `vosk-model-de-0.21` big ist Apache 2.0, aber 1,9 GB; Alternative `uhh-lt/vosk-model-tuda-de`).

## Offene Punkte fürs nächste Gerätetest

- [ ] Vosk WASM auf dem Ziel-iPhone in der installierten PWA: Modell laden, `setGrammar`, 20 Zufallszahlen 1–250 sprechen → Trefferquote + Latenz messen
- [ ] `numberParser.js` von 1–999 auf 1–250 einschränken (Parser + Tests), damit Grammar und Plausibilitätsfilter denselben Bereich abdecken
- [ ] iOS-Version + `navigator.gpu` notieren (nur für Whisper-Fallback relevant)
- [ ] Lizenz von `vosk-model-small-de-0.15` klären (Apache 2.0 vs. CC-BY-NC-SA); ggf. `uhh-lt/vosk-model-tuda-de` testen
- [ ] RAM-Verbrauch während Erkennung auf dem iPhone beobachten (~300 MB erwartet)
- [ ] Capawesome-Plugin nur anfassen, falls W2 auf dem Gerät scheitert
