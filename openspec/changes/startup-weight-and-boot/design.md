## Context

`app/index.html` liefert nur `<main id="app">` plus `<noscript>`; sichtbar wird etwas erst, wenn `initApp` nach `loadData()`, `closeStaleSessionsSafely()`, `countPendingRecords()` und `router.start()` rendert. `main.js` registriert den Service Worker und fängt nur abgelehnte `initApp`-Promises, nicht ein fehlgeschlagenes Modul-Laden. `app/src/ui/app.js` importiert `voiceInput.js` statisch, das über `asr.js` statisch `vosk-browser` zieht (Dev: 13,2 MB). Der Build precacht `**/*.js` mit `maximumFileSizeToCacheInBytes: 48 MiB` und `inlineWorkboxRuntime` – getrennte Chunks sind also precache-fähig.

`app/index.html` ist die einzige Datei, die in Dev, Preview und Image identisch ausgeliefert wird; `public/` wird unverändert nach `dist/` kopiert.

## Goals / Non-Goals

**Goals:**
- Vom ersten Byte an eine ehrliche Aussage auf dem Screen; kein leerer dunkler Bildschirm.
- Ein Start, der nach 10 s nicht „lädt“ lügt, sondern eine Wiederholen-Aktion anbietet.
- Der Setup-Route lädt den Sprach-Stack nicht; Spracheingabe bleibt offline und gestensicher.

**Non-Goals:**
- Kein Code-Splitting der übrigen Views, kein Router-Umbau, kein SSR.
- Kein Eingriff in Modell-Download, Sync, Statistik oder die Session-Ansicht.
- Keine Änderung an Workbox-Strategie oder Precache-Umfang (nur Verifikation, dass dynamische Chunks enthalten sind).

## Decisions

### 1. Statische Boot-Shell + separates Wachhund-Skript

`index.html` enthält in `#app`:

```html
<div id="boot" role="status" aria-live="polite">
  <p id="boot-text">Wird geladen …</p>
  <button id="boot-retry" type="button" hidden>Erneut laden</button>
</div>
```

`app/public/boot.js` (klassisch, `defer`, keine Importe) startet einen 10-s-Timer und prüft `window.__wedgeBooted`. Ist das Flag nicht gesetzt, setzt es `#boot-text` auf „Die App konnte nicht geladen werden.“, blendet `#boot-retry` ein und lädt bei Klick `location.reload()`. `main.js` setzt `window.__wedgeBooted = true` und dispatcht `wedge:booted` nach dem ersten erfolgreichen Render; `boot.js` räumt den Timer dann auf.

- **Warum nicht inline:** Die CSP verbietet Inline-Skripte; ein separates `public/`-Skript umgeht das und überlebt ohne Bundling.
- **Warum nicht nur `main.js`:** Genau der Fall „Modul lädt nicht“ ist der, den `main.js` nicht behandeln kann.
- **Alternative verworfen:** Endlos-Spinner – lügt bei kaputtem Deploy und lässt den Nutzer ohne Handlung.

### 2. Fehlerfläche statt roher Fehlertext

`main.js` rendert im Catch eine `<section class="boot-error">` mit Überschrift, `err.message` als Textknoten und einem „Erneut laden“-Button. (Der Textknoten ist zugleich die Anforderung aus `untrusted-content-rendering`; dieser Change baut auf dem dort eingeführten `textContent`-Pfad auf und darf erst danach oder gemeinsam mit ihm umgesetzt werden.)

- **Warum:** Ein nacktes `<p class="error">` ohne Aktion ist eine Sackgasse; die Fläche nutzt die vorhandene Fehlerfarbe und den Retry des Wachhunds.

### 3. Voice-Stack: zwei Schnitte statt einem

1. `app/src/voice/asr.js`: `import { createModel } from 'vosk-browser'` wird zu einem memoisierten `const voskPromise = import('vosk-browser')`, awaited in `loadAsrModel()`. Damit zieht schon der Import von `voiceInput.js` das 13-MB-Bündel nicht mehr.
2. `app/src/ui/app.js` lädt `voiceInput.js` nur noch dynamisch über eine kleine Fassade `app/src/voice/voiceRuntime.js` (`loadVoiceRuntime()`, memoisiert). Die winzigen, überall gebrauchten Konstanten (`VOICE_STATES`, `getVoiceStateLabel`) ziehen in `app/src/voice/voiceStates.js` um und bleiben statisch importiert, ebenso `DEFAULT_MODEL`/`ASR_MODELS` (nach `asrModels.js` oder in `voiceStates.js`).

Vorwärmen: Ist `settings.voiceEnabled` beim App-Start true, ruft `initApp` `loadVoiceRuntime()` ohne await auf. `startVoiceCaptureIfEnabled` wird intern async (Feuer-und-vergessen mit `state.voiceStarting`-Guard): Ansage läuft zuerst, danach wird das Modul erwartet und die Aufnahme gestartet. `stopContinuousVoiceCapture` wird zur No-op, wenn das Modul nie geladen wurde; `isContinuousVoiceCaptureActive` liefert dann false.

- **Warum zwei Schnitte:** Schnitt 1 allein entfernt das Gewicht schon im Default-Zustand (Sprache aus), Schnitt 2 vermeidet zusätzlich das Laden von `voiceInput.js`, wenn Sprache nie benutzt wird. Schnitt 1 ist der Pflichtteil, Schnitt 2 die Kür mit klarer Grenze.
- **Alternative verworfen:** Nur den Modell-Download verzögern (ist bereits so) – löst das 13-MB-Problem nicht.

### 4. Gesten-Reihenfolge bleibt unverändert

`handleStartSession` spricht zuerst (`announceTarget`) und wartet nicht auf einen Import. Erst nach der Ansage und nach dem Session-Anlegen startet die Aufnahme; dort ist ein `await loadVoiceRuntime()` erlaubt, weil die Geste bereits verbraucht ist und die Aufnahme ohnehin nach TTS beginnt (iOS-Audiokonflikt, siehe `announceWhileMuted`).

- **Warum:** Ein `await import()` vor `speechSynthesis.speak()` kann die iOS-Geste verlieren und die Ansage stumm machen.

### 5. Precache unverändert, aber geprüft

Die bestehenden `globPatterns` (`**/*.{js,…}`) und das 48-MiB-Limit decken den dynamischen Chunk ab. Der Change fügt keine Workbox-Regel hinzu, sondern verifiziert im Build, dass `dist/sw.js` den `vosk-browser-*.js`-Chunk listet, und lässt `offline.spec.js` als Gate laufen.

## Risks / Trade-offs

- **Dynamischer Import verliert die iOS-Geste** → Ansage bleibt vor jedem `await`; der Test `voice-session.spec.js` und ein manueller iPhone-Lauf prüfen die Reihenfolge.
- **Der Vosk-Chunk landet nicht im Precache** → Build-Task prüft `dist/sw.js` auf den Chunk-Namen; `offline.spec.js` (Flugmodus) bleibt Gate.
- **Chunk-Name/Hash ändert sich pro Build** → die Prüfung sucht nach dem Präfix `vosk-browser-` und einer `.js`-Endung, nicht nach einem festen Hash.
- **`boot.js` wird von der CSP blockiert** → es liegt unter `self` und ist ein klassisches Skript ohne Inline-Code; der Startup-Spec prüft, dass es ausgeführt wird (Retry sichtbar).
- **Zwei Changes fassen `main.js` an** (`escape-untrusted-strings` und dieser)** → der Escaping-Change wird zuerst umgesetzt; dieser baut auf `textContent` auf. Ist die Reihenfolge umgekehrt, bleibt der Textknoten trotzdem korrekt, nur der gemeinsame Helfer fehlt.
- **Vitest-Mocks für `vosk-browser`** → `vi.mock('vosk-browser')` greift auch bei dynamischem Import; die bestehenden `asr.test.js`-Fälle bleiben unverändert grün.

## Migration Plan

Keine Datenmigration. Ausrollen mit dem nächsten Build; Rollback ist ein Revert von `index.html`, `boot.js` und der Import-Umstellung. Offline-Verhalten ändert sich nicht, solange der Precache-Check grün ist.

## Open Questions

Keine. Die 10-s-Wartezeit ist ein Designwert und in der Spec als „etwa 10 s“ festgehalten; sie darf ohne Spec-Änderung feinjustiert werden.
