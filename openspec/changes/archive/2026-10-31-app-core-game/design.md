# Design

## Context

Baut auf `setup-project` auf (Vite + Vanilla JS, vite-plugin-pwa). Zielgerät ist Safari auf dem iPhone; die App muss komplett offline laufen. Siehe proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Ein einfacher, robuster State-Machine-basierter Spielflow, bedienbar mit einer Hand auf dem Platz
- Verlustfreie lokale Persistenz als alleinige Wahrheit bis zum Sync (Change `server-sync`)
- Testbare Logik-Module (Zufallsziehung, Statistik, Umrechnung) getrennt von der UI

**Non-Goals:**
- Spracheingabe (kommt in `voice-input-whisper`, nutzt aber den hier gebauten Bestätigungsflow)
- Sync/Upload (kommt in `server-sync`); der Sync-Status wird hier nur als Datenfeld geführt
- Mehrbenutzer, Historie über Session-Grenzen hinaus, Trend-Auswertung

## Decisions

1. **State Machine für den Spielflow.** Zustände: `setup` (Schläger/Range/Modus) → `announcing` (Ziel ansagen) → `awaiting-result` (Eingabe) → `confirming` (Bestätigung) → zurück zu `announcing`; dazu `session-ended` (Statistik) und Undo aus `confirming`/`announcing`. Explizite Zustände statt verstreuter Event-Handler, damit der Bestätigungsflow in `voice-input-whisper` sauber wiederverwendet werden kann. Alternative: komponentenfreies Event-Wirrwarr – verworfen.

2. **IndexedDB über die Mini-Bibliothek `idb`.** Native IndexedDB ist das Ziel, aber deren Callback/API-Boilerplate fehleranfällig; `idb` (~1 kB) ist ein dünner Promise-Wrapper und ändert nichts am Speichermodell. Alternative Dexie: verworfen (mehr Magie als nötig).
   Schema (Object Stores):
   - `clubs`: `{ id, name, minDistance, maxDistance, unit }`
   - `settings`: `{ id: "global", unit: "yd"|"m", threshold: 5, thresholdUnit, ttsLang: "de-DE", serverUrl }`
   - `sessions`: `{ id, clubId, clubName, mode, rangeMin, rangeMax, unit, startedAt, endedAt, syncStatus }`
   - `shots`: `{ id, sessionId, clubId, targetDistance, actualDistance, unit, mode, createdAt, syncStatus: "pending" }` (Indizes: `bySession`, `bySyncStatus`)
   `clubName` wird denormalisiert mitgespeichert, damit gelöschte Schläger in Stats/Upload lesbar bleiben.

3. **Einheitentreue nach außen, Umrechnung nur im View-Layer.** Faktor 0,9144 m/yd; Anzeige ganzzahlig gerundet. Statistik rechnet Schwelle und Abweichungen in die aktive Einheit um; innerhalb einer Session ist die Einheit ohnehin konstant.

4. **Zufallsziehung mit `crypto.getRandomValues`** (uniformer Integer in [min, max] via Rejection Sampling gegen Modulo-Bias). `Math.random` wäre ausreichend, aber crypto ist genauso einfach und sauberer.

5. **TTS über `speechSynthesis`, deutsche Stimme bevorzugen, visuelle Ansage ist Primärquelle.** iOS erfordert eine User-Geste vor der ersten Audio-/TTS-Ausgabe → der "Session starten"-Knopf initialisiert den TTS-Kontext (leere/stille Ansage). Vor jeder neuen Ansage laufende Ansagen abbrechen (`cancel()`), damit keine Schlange entsteht.

6. **Eingabe-UI:** große on-screen Zifferntastatur (Touch-tauglich), Schnell-Buttons ±1/±5 auf den zuletzt eingegebenen Wert, Bestätigungs-View mit großer Zahl + "Bestätigen"/"Korrigieren". Dieser View ist die spätere Anlaufstelle für spracherkannte Werte.

## Risks / Trade-offs

- iOS kann IndexedDB bei langem Nicht-Gebrauch der PWA evicten → Hinweis in den Einstellungen anzeigen ("regelmäßig synchronisieren"); echte Mitigation kommt mit `server-sync`.
- TTS-Stimmen und -Verfügbarkeit variieren auf iOS → Sprachausgabe ist Best-Effort, visuelle Anzeige führt; kein harter Abhängigkeitsfehler.
- `clubName`-Denormalisierung kann bei Schläger-Umbenennung divergieren → akzeptiert (Historie soll den damaligen Namen zeigen); Umbenennung aktualisiert optional offene, nicht beendete Sessions nicht.
- Undo ist auf den letzten Schlag der laufenden Session begrenzt → bewusst simpel; tiefere Editier-Historie bewusst nicht vorgesehen.
