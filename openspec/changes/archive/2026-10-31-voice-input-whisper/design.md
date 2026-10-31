# Design

## Context

Baut auf `app-core-game` auf (State Machine, Bestätigungs-View, Einstellungen). Zielgerät: Safari auf iPhone. Kernanforderung: offline, privat (kein Audio verlässt das Gerät), kostenlos. Siehe proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Brauchbare Erkennung kurzer, deutscher Zahl-Äußerungen ("dreiundsiebzig") komplett lokal
- Saubere Integration in den bestehenden Bestätigungsflow (erkannte Zahl = Vorschlag, nie Auto-Save)
- Modell einmal herunterladen, danach dauerhaft offline

**Non-Goals:**
- Freie Sprachbefehle oder Dialogführung (nur Distanz-Zahlen)
- Streaming-Erkennung in Echtzeit
- Sprachkommandos für Navigation (z. B. "ja" als Bestätigung) – Bestätigung bleibt bewusst ein Knopfdruck

## Decisions

1. **`@huggingface/transformers.js` (v3) mit multilingual Whisper tiny (quantisiert, q8) als Default.** Klein (~40 MB), erprobt im Browser, deutsches Zahlenmaterial reicht für den engen Use Case. Alternative `base` (~75 MB, etwas genauer): als Konfigurationsoption evaluieren, Default bleibt tiny. Alternative Web Speech API: verworfen (serverbasiert, nicht offline, Privacy).

2. **Backend-Auswahl zur Laufzeit: WebGPU wenn verfügbar, sonst WASM.** Safari unterstützt WebGPU auf aktuellen iPhones; der Fallback muss ohnehin funktionieren, deshalb werden beide Pfade in den Smoke-Test aufgenommen.

3. **Aufnahme via `getUserMedia` + `AudioContext`-Resampling auf 16 kHz mono**, fester Clip (max. 6 s, Auto-Stop), kein Voice-Activity-Detection in v1. Kurze Clips halten Latenz und Speicherbedarf auf dem iPhone klein; VAD wäre Komplexität ohne Mehrwert für Push-to-Talk.

4. **Zahlen-Parsing als deterministischer Post-Processing-Schritt statt Modell-Magie.** Normalisierung des Transkripts (Kleinschreibung, Filler entfernen), Parser für deutsche Zahlenwörter 1–999 und Ziffern, Auswahl der ersten plausiblen Zahl; Plausibilitätsfilter gegen die aktive Range (großzügig: erweiterte Range ±20 %, damit leichte Ausreißer nicht blockiert werden – der Nutzer bestätigt ohnehin). Alternative Constrained Decoding im Modell: verworfen (Komplexität, schlechter Support in transformers.js).

5. **Caching der Modell-Dateien über Runtime-Caching im Service Worker** (Cache-First-Regel für den Modell-Host / transformers.js-Cache) plus expliziter "Sprachmodell laden"-Schalter in den Einstellungen mit Fortschritt. Der `generateSW`-Service-Worker aus `setup-project` wird dafür um eine Runtime-Route erweitert; falls das an Grenzen stößt, Wechsel auf `injectManifest` im selben Change.

6. **UI-Integration:** Mikrofon-Button neben der Zifferntastatur im `awaiting-result`-Zustand; Statusanzeige (lädt Modell / hört zu / erkennt); erkannte Zahl springt in den `confirming`-Zustand der bestehenden State Machine – dadurch gelten Bestätigung, Undo und Speicherung unverändert.

## Risks / Trade-offs

- Erkennungsqualität von tiny bei Wind/Umgebungslärm auf dem Platz → Bestätigungspflicht + Plausibilitätsfilter + sofortiger Retry; base-Modell als dokumentierte Ausweichoption.
- ~40–80 MB Download und mehrere hundert MB RAM während Inferenz → Download nur explizit, Hinweis auf WLAN; Modell wird nach Inferenz nicht aggressiv entladen, damit Folgeschläge schnell sind (Speicherdruck auf iOS beobachten).
- Erststart-Latenz (Modell in WASM/WebGPU kompilieren) kann mehrere Sekunden dauern → Status "Modell wird geladen" anzeigen; Modell beim Öffnen des Ergebnis-Schritts vorwärmen.
- Safari-Caches können große Dateien evicten → nach Eviction lädt die App das Modell erneut (Funktion bleibt erhalten, nur Download nötig); Hinweis in den Einstellungen.

## Open Questions

- Erreicht tiny in der Praxis genügende Zahlen-Trefferquote auf dem Platz, oder muss base zum Default werden? (Evaluierung in Task 2.3 des Trainings-freien Umsetzungsschritts bzw. Task der Integrationsgruppe; Entscheid ändert nur Konfiguration, nicht Architektur.)
