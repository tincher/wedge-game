## Why

Nach `ui-internationalization` ist die Oberfläche zweisprachig, aber die Sprachfunktion ist es nicht: Es existiert genau ein fest verdrahtetes Vosk-Modell (`vosk-model-small-de-0.15`), der Zähler-Parser versteht nur deutsche Zahlenwörter, und das Modell ist in `vite.config.js` in den Service-Worker-Precache aufgenommen. Nutzer sollen selbst entscheiden, welche Sprachmodelle auf das Gerät gehören (keines, eines, mehrere), und sprechen sollen können, was die aktive UI-Sprache ist.

## What Changes

- **Modell-Liste statt Einzelfall:** Eine datengetriebene Liste verfügbarer Voice-Modelle (zunächst Deutsch `vosk-model-small-de-0.15`, Englisch `vosk-model-small-en-us-0.15`) mit Status, Größe und Download/Löschung in den Einstellungen. Downloads erfolgen ausschließlich auf ausdrücklichen Klick, mit Fortschritt, vom eigenen App-Host (`/models/`) und werden persistent gecacht (Cache `vosk-models`).
- **Kein Modell mehr im Precache** (**BREAKING**): Die Modell-Zips werden aus dem Precache-Glob entfernt. Eine frisch installierte App hat damit **kein** geladenes Modell; Spracherkennung funktioniert offline erst nach einem Download. Die AGENTS.md-Regel „Vosk-Modell wird geprecached" wird durch diesen Change ausdrücklich ersetzt (vom Nutzer bestätigt). Der `vosk-browser`-Code (WASM) bleibt wie bisher im Precache.
- **Modellwahl folgt der UI-Sprache:** Ist das zur UI-Sprache passende Modell geladen, wird es verwendet; andernfalls wird ein beliebiges geladenes Modell verwendet (Präferenz: zuletzt geladenes), und das Zahlen-Parsing folgt der Sprache des tatsächlich verwendeten Modells. Ist gar kein Modell geladen, bleibt das Mikrofon aktiv; die erste Nutzung zeigt eine Fehlermeldung (Text immer englisch aus `errors.json`) mit einem lokalisierten Link/Button zu den Einstellungen.
- **Englisches Zahlen-Parsing:** Erkennungsgrammatik (Zahlenwörter 1–250 + `[unk]`) und Parser erhalten die englischen Zahlenwörter („seventy three", „one hundred five", „two thirty" als 230, Ziffern wie bisher).
- **TTS folgt der UI-Sprache:** Ansagetexte (Zahl + Einheit) werden über die i18n-Kataloge lokalisiert und mit passender Stimme gesprochen (`de` → `de-DE`, `en` → `en-US`); das interne `ttsLang`-Feld entfällt als separate, nie sichtbare Einstellung.

## Capabilities

### New Capabilities

Keine.

### Modified Capabilities

- `voice-shot-entry`: Modell-Management wird zur Modell-Liste (kein Precache, Auswahl none/one/multiple, Löschung); Erkennungsgrammatik und Zahlen-Parsing werden sprachabhängig; die Sprachwahl-Regel (UI-Sprache → Modell, sonst beliebiges geladenes Modell, sonst Fehler mit Link) und TTS-Sprache werden spezifisiert.
- `settings-screen`: Neuer Abschnitt „Sprachmodelle" in den Einstellungen mit Status, Größe, Download (Fortschritt) und Löschung je Modell.
- `e2e-tests`: Die Voice-Mocks simulieren Modell-Status deterministisch ohne Netzwerk; neue Szenarien für Sprachwechsel mit Modell (EN-UI + EN-Transkript) und Fehler ohne Modell.

## Impact

- **`app/`**: `vite.config.js` (Precache-Glob ohne `public/models/*.zip`), `src/voice/voiceStates.js`/`asr.js`/`voiceRuntime.js` (Modell-Registry, Download/Löschung, Auswahlregel), `src/voice/numberWords.js`/`numberParser.js` (EN), `src/ui/configView.js` oder Einstellungsseite (Modell-Liste), `src/ui/app.js` (`speak()`-Sprache, Fehlermeldung ohne Modell), `src/repos/settingsRepo.js` (`voiceModels`-Liste statt `ttsLang`).
- **Assets**: `app/public/models/vosk-model-small-en-us-0.15.zip` (~35–45 MB) wird neu ins Repo-/Image-Angebot aufgenommen; Download-Größen und Disk-Freigabe (Löschung) betreffen das Deployment-Image des `web`-Containers.
- **Doku**: `AGENTS.md` (PWA-Regel), README-Abschnitt Sprache.
- **Reihenfolge**: Baut auf `ui-internationalization` auf (Kataloge, Umschaltmechanik, `language`-Settingsfeld).
