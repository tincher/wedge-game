# Tasks

## 1. Deutsches Zahlen-Parsing

- [x] 1.1 Modul `numberParser.js`: deutsche Zahlenwörter 1–999 (inkl. zusammengesetzter Formen wie "dreiundsiebzig", "hundertfünf") und Ziffern aus beliebigem Transkript extrahieren; Normalisierung (Kleinschreibung, Füllwörter entfernen). Verify: vitest-Tests mit ≥ 30 Beispiel-Transkripten (korrekt, verschachtelt, unbrauchbar) grün
- [x] 1.2 Plausibilitätsfilter: Wert muss in der erweiterten Range (±20 %) liegen, sonst `null` zurückgeben. Verify: vitest-Tests für Randwerte und Ablehnung grün

## 2. ASR-Pipeline

- [x] 2.1 `@huggingface/transformers` (v3) als Dependency hinzufügen; Modul `asr.js`: Laden von Whisper tiny (q8) mit Backend-Auswahl WebGPU→WASM, Fortschritts-Callback, einmalige Initialisierung mit Wiederverwendung der Pipeline. Verify: `npm run build` fehlerfrei; im Browser meldet das Modul Lade-Fortschritt
- [x] 2.2 Aufnahme-Modul `recorder.js`: `getUserMedia`, Resampling auf 16 kHz mono, Push-to-Talk Start/Stopp, Auto-Stop nach 6 s, Fehlerbehandlung bei verweigerter Berechtigung. Verify: Aufnahme auf dem iPhone liefert verwendbaren Audio-Buffer (Debug-Wiedergabe)
- [x] 2.3 Inferenz-Ende-zu-Ende: Aufnahme → Transkript → `numberParser` → Zahl oder Fehlermeldung; dabei tiny gegen base auf dem iPhone vergleichen (5 gesprochene Testdistanzen) und Default dokumentieren. Verify: kurzes Protokoll des Vergleichs liegt im Change-Ordner (oder Kommentar im Code), Default-Modell begründet

## 3. UI-Integration

- [x] 3.1 Mikrofon-Button im `awaiting-result`-Zustand mit Statusanzeige (lädt Modell / hört zu / erkennt); erkannte Zahl übergibt an den bestehenden `confirming`-Zustand. Verify: manueller Test – gesprochene Zahl erscheint im Bestätigungs-View und wird erst nach "Bestätigen" gespeichert
- [x] 3.2 TTS-Rückfrage im `confirming`-Zustand für spracherkannte Werte ("73 – bestätigen?"). Verify: Ansage hörbar auf dem iPhone
- [x] 3.3 Einstellungen: Schalter "Sprachmodell laden/Status" mit Fortschrittsanzeige und Hinweis auf Downloadgröße; Zustand (geladen/nicht geladen) sichtbar. Verify: Download startet nur nach Aktivierung, Status überlebt Reload

## 4. Offline-Caching & Verifikation

- [x] 4.1 Service-Worker-Runtime-Caching für die Modell-Dateien (Cache-First) konfigurieren; bei Bedarf von `generateSW` auf `injectManifest` umstellen. Verify: nach einmaligem Laden zeigt der Netzwerk-Tab keine Modell-Downloads mehr; `npm run build` fehlerfrei
- [x] 4.2 End-to-End im Flugmodus auf dem iPhone: Modell vorab geladen → Session starten → 3 Distanzen sprechen → bestätigen → Schläge gespeichert. Verify: kompletter Ablauf ohne Netzwerk, Audio verlässt das Gerät nicht (Netzwerk-Tab bleibt leer)
