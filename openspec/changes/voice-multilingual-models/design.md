## Context

Heute ist genau ein Modell hart verdrahtet: `voice/voiceStates.js` nennt `vosk-model-small-de-0.15`, `voice/asr.js` lädt von `/models/<zip>` (urlPattern-basierter Runtime-Cache `vosk-models`), und `vite.config.js` precached `public/models/*.zip` zusätzlich. `numberParser.js`/`numberWords.js` verstehen ausschließlich deutsche Zahlenwörter 1–250; `app.js` spricht TTS mit `settings.ttsLang` (Default `de-DE`, nirgends im UI änderbar). Die bestehende Spec `voice-shot-entry › Modell-Management` beschreibt bereits den Download vom App-Host auf ausdrücklichen Nutzerwunsch – dieser Change generalisiert sie auf eine Modell-Liste und nimmt das Zip aus dem Precache. Siehe proposal.md – Why.

## Goals / Non-Goals

**Goals:**

- Modell-Liste (de, en) als Single Source of Truth: Registry-Daten, Status, Download, Löschung.
- Erkennungs-/Parsing-/Ansagesprache folgen deterministisch der Regel UI-Sprache → Modell.
- Offline-Regel klar und dokumentiert: Engine aus dem Precache, Modell aus dem Nutzer-Download; AGENTS.md-Regel wird ersetzt.
- Englische Zahlen-Grammatik und -Parsing auf dem Plausibilitätsbereich 1–250.

**Non-Goals:**

- Weitere Modelle (andere Vosk-Varianten, Dialekte), Streaming von Modellteilen, Model-Kompression.
- Änderungen am Session-Flow, an der Push-to-Talk-Entfernung oder am Bestätigungs-Countdown.
- i18n-Mechanik selbst (in `ui-internationalization`), Server-Meldungen (`server-message-localization`).

## Decisions

1. **Registry als Datenstruktur** (`voiceModels` in `voice/voiceStates.js`): Einträge `{ key, lang, url: '/models/<file>.zip', approxSize }`. UI-Liste, Auswahlregel und Download-Code lesen nur die Registry; neue Sprachen = ein Registry-Eintrag + Zip-Datei + Katalogtexte (Grammatik siehe 4). Alternative (Hardcoding je Sprache) verworfen, weil der Nutzer eine Liste als Auswahlfläche will.
2. **Status/Permalink im Settings-Repo**: `settings.voiceModels: string[]` (geladene Keys, Reihenfolge = Reihenfolge der Downloads; „zuletzt geladen" ist das letzte Element) plus `settings.voiceModelOrder` erübrigt sich damit. Das alte `ttsLang`-Feld entfällt als Steuerung (bleibt aber als ignoriertes Altfeld in Altdaten tolerierbar); die TTS-Sprache wird aus der UI-Sprache gemappt (`de → 'de-DE'`, `en → 'en-US'`).
3. **Auswahlregel** (in `voiceRuntime`): `kandidat = registry.find(lang == i18n.language && geladen) ?? settings.voiceModels.at(-1)`; Parsing-Sprache = `lang` des Kandidaten. Kein Modell → die bestehende Fehlerkette der Voice-States wird auf „Modell fehlt, Link zu Einstellungen" verbreitert (kein Auto-Download, kein stummer Erfolg). Der Fehlertext ist immer englisch und steht in `locales/errors.json`; nur der Link/Button zu den Einstellungen ist lokalisiert (verbindliche Nutzerentscheidung zur Fehlersprache).
4. **Grammatik & Parsing**: Die Vosk-Grammatik pro Modell-Sprache wird aus einer Wortliste generiert: deutsch = bestehende 1–250-Wörter; englisch = Kartenzahlenwörter inkl. Compound-Schreibweisen („seventy three“, „one hundred five“) und der idiomatischen Hunderter-Kurzform („two thirty“ = 230; entschieden: nur die übliche Idiomatik Vielfaches von 100 + 10–99, Bereich bleibt 1–250). Parsing in `numberParser.js` sprachagnostisch gemacht: `parseTranscript(text, lang)`; `numberWords.js` um die `en`-Tabelle erweitert.
5. **Download/Löschung** über die bestehenden Mechanismen: Fetch `/models/<zip>` mit `Content-Length`-Fortschritt (Streams via `response.body`), Ablage im Cache `vosk-models`; Löschung = `caches.delete`-Eintrag + Status-Refresh. IndexedDB behält nur die Key-Liste. Der Precache-Glob in `vite.config.js` wird so eingeschränkt, dass `public/models/*.zip` nicht mehr precached wird; die Runtime-Cache-Regel für `/models/` bleibt (NetworkFirst mit Cache-After-DOWNload) und dient nach dem ersten Download als Offline-Pfad.
6. **AGENTS.md/README**: Die PWA-Regel wird umformuliert auf „Engine-Code wird geprecached; Sprachmodelle sind nutzerinitiierte Downloads (Liste in den Einstellungen)“ – als Teil dieses Changes, damit Doku und Spec nicht auseinanderlaufen.

## Risks / Trade-offs

- **Frisch-Installierte haben Voice nicht offline** – bewusst entschiedene Regeländerung (Nutzer-Gutachten in der Planung); Gegenmittel: sichtbarer Link zum Download auf der Fehlermeldung und in den Einstellungen.
- **Plattengröße**: zwei Modelle à ~35–45 MB; Löschfunktion und Größenanzeige Pflichtbestandteil der Liste.
- **Englisches Hunderter-Parsing** („two thirty“) ist mehrdeutig (230 vs. 2+30); Entscheidung: feste Idiomatik 1–250, Zahlen > 250 bewusst abgelehnt; unit-tested gegen die 250-Grenze.
- **EN-Modell im Repo** vergrößert Checkout/Image – Alternative (Download nur vom Server) wurde nicht gewählt, weil der App-Host laut Spec die Modelle liefert und der Web-Container ohnehin `public/` ausliefert.
- **Dreifache Sprachzustände** (UI, Modell, Parsing) können verwirren; die Spec reduziert es auf eine deterministische Regel (Decision 3) und die Settings zeigen den tatsächlichen Zustand pro Modell.
