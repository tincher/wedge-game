# Design

## Context

Siehe `proposal.md` für die Motivation. Heute ist der Sprach-Input Push-to-Talk: `recorder.js` nimmt bis zu 6 Sekunden auf, `voiceInput.js` ruft die ASR einmalig auf und liefert ein Ergebnis. Der State-Machine kennt nur die Zustände `announcing`, `awaiting-result`, `confirming` und `session-ended`. Der Nutzer muss jeden Schritt aktiv durch Tippen vorantreiben.

## Goals / Non-Goals

**Goals:**
- Volle Hands-free-Eingabe nach Session-Start: Ziel ansagen → zuhören → Wert verstehen → 3 Sekunden warten → Bestätigen → nächstes Ziel.
- Manuelle Eingabe bleibt erhalten und hat immer Vorrang.
- TTS-Ausgaben der App werden nicht als Nutzer-Eingabe erkannt.
- Nach Session-Ende können Schläge in der Übersicht korrigiert/gelöscht werden.

**Non-Goals:**
- Wake-Word oder Sprachbefehle wie "korrigieren" / "beenden".
- Hintergrund-Erkennung bei geschlossener App.
- Adaptive Zielvorschläge durch ML (dafür gibt es andere Changes).

## Decisions

### 1. Streaming-Recorder mit kurzen Chunks

Statt einer einzelnen 6-Sekunden-Aufnahme liefert der Recorder einen kontinuierlichen Stream von Audio-Chunks (z. B. 500 ms). Jeder Chunk wird an die ASR übergeben. Das ermöglicht:
- Erkennung während des Sprechens (partial results für Live-Feedback).
- Erkennung von Phrasenenden (final results) für den Start der 3-Sekunden-Phase.

**Alternative:** Web Speech API (`SpeechRecognition` mit `continuous: true`). Abgelehnt, weil wir offline-first bleiben wollen und Vosk bereits lokal läuft.

**Aufbau:**
- `recorder.js` bekommt `startStreamingRecording({ onChunk, onError })`.
- `MediaRecorder` sammelt weiterhin Blobs, ruft aber `onChunk` auf, sobald ein Chunk vorliegt (z. B. `requestData()` im Intervall oder `ondataavailable` mit `timeslice`).
- Das Stream-Objekt und der Recorder bleiben so lange aktiv, bis Session beendet oder Fehler auftritt.

### 2. Vosk-ASR im Streaming-Modus

Vosks `KaldiRecognizer` unterstützt Streaming via `acceptWaveformFloat` plus Events `partialresult` und `result`. Wir nutzen:
- `partialresult`: Anzeige "Hört zu …" und optional Live-Transkript im Debug-Bereich.
- `result`: Finalisierte Phrase. Daraus wird ein Wert extrahiert und die 3-Sekunden-Phase gestartet.

**Wichtig:** Der Vosk-Recognizer bleibt während der gesamten Session aktiv. Nach einem `result` wird kein neuer Recognizer erstellt – Vosk beginnt automatisch die nächste Phrase zu erkennen.

### 3. State-Machine-Erweiterung

Der neue Zustand `confirming-countdown` wird eingeführt:

```
announcing ──startSession/auto──> awaiting-result
awaiting-result ──voice/manual input──> confirming-countdown
confirming-countdown ──new voice value──> confirming-countdown (reset timer)
confirming-countdown ──manual input──> confirming-countdown (reset timer)
confirming-countdown ──3s timeout──> announcing (next target)
confirming-countdown ──correctShot──> awaiting-result
confirming-countdown ──endSession──> session-ended
```

`confirming` bleibt als reiner Bestätigungszustand optional erhalten, falls später wieder eine manuelle Bestätigung gewünscht wird. Für diesen Change wird er aber durch `confirming-countdown` ersetzt.

### 4. Countdown-Steuerung

Die 3-Sekunden-Phase wird in `app.js` über einen `setTimeout` realisiert. Bei jeder neuen Eingabe (Sprache oder manuell) wird der Timer zurückgesetzt. Der Timer wird ebenfalls zurückgesetzt, wenn der Nutzer während der TTS-Ansage war (siehe Decision 5).

### 5. TTS-Stummschaltung

Während die App spricht, dürfen erkannte Werte nicht verarbeitet werden. Wir setzen einen `isSpeaking`-Flag:
- Vor `speechSynthesis.speak()` → `isSpeaking = true`.
- Im `onend`-Event des Utterance → `isSpeaking = false`.
- Während `isSpeaking === true` werden ASR-`result`-Events ignoriert (nicht gespeichert, kein Timer-Start).
- Optional: Mikrofon während TTS stummschalten (gain auf 0), um Rückkopplungen zu vermeiden. Das ist bevorzugt, solange es nicht zu Hörbarkeits-Lücken führt.

### 6. Manuelle Eingabe gewinnt

Wenn der Nutzer im Numpad tippt, wird `inputValue` sofort gesetzt und der Countdown-Timer neu gestartet. Jeder folgende Sprach-`result` überschreibt `inputValue` nur, wenn seit dem letzten manuellen Tipp mindestens ein kurzer Zeitraum vergangen ist (z. B. 500 ms) oder wenn der manuelle Wert nicht aktiv verändert wurde. Einfacher: Jede manuelle Aktion setzt ein Flag `manualOverride = true`; der nächste Sprach-`result` wird ignoriert, solange das Flag steht, und erst nach Ablauf des Countdowns gelöscht.

Tatsächlich einfacher und robuster: Der zuletzt gesetzte Wert gewinnt, egal ob Sprache oder manuell. Der Countdown startet bei jeder Wert-Änderung neu. So verhält sich die App konsistent.

### 7. Audio-Feedback

- Erkannter Wert: TTS-Ansage des Werts (z. B. "73 Yards").
- Auto-Bestätigung: Kurzer tiefer Ton über Web Audio API (`OscillatorNode` mit niedriger Frequenz, kurzer Dauer).
- Nächstes Ziel: TTS-Ansage der neuen Ziel-Distanz.

### 8. Post-Session Editing

- `shotsRepo.js` bekommt `updateShot(id, updates)` und `deleteShot(id)` (letzteres existiert bereits).
- `statsView.js` zeigt pro Schlag eine Editier-/Lösch-Option.
- Nach Bearbeiten/Löschen werden die Metriken neu berechnet und die Ansicht aktualisiert.

## Risks / Trade-offs

- **[Performance]** Dauerhaftes Aufnehmen und Streamen belastet Akku und CPU auf dem iPhone. → Mitigation: Recorder läuft nur innerhalb der Session; iOS schaltet den Prozessor nicht ab, solange `MediaRecorder` aktiv ist.
- **[Falscherkennung]** Hintergrundgeräusche, Wind oder Gespräche können als Zahl erkannt werden. → Mitigation: Grammatik bleibt auf 1–250 beschränkt; plausibler Range-Filter bleibt; manuelle Eingabe kann korrigieren; nach Session kann der Nutzer Schläge editieren/löschen.
- **[TTS-Rückkopplung]** Die App könnte ihre eigene Ansage als Eingabe erkennen. → Mitigation: `isSpeaking`-Flag ignoriert Ergebnisse während TTS; optional Mikrofon-Stummschaltung.
- **[iOS-Berechtigung]** Audio-Aufnahme erfordert weiterhin einen User Gesture zum Starten. → Mitigation: Session-Start-Button dient als User Gesture; Mikrofon wird direkt danach initialisiert.
- **[ASR-Streaming mit Vosk]** Vosk im Browser ist für das Projekt neu im Streaming-Betrieb; es könnte Latenz oder Memory-Probleme geben. → Mitigation: Chunk-Größe iterativ anpassen; Fallback auf Push-to-Talk könnte später wieder aktiviert werden.

## Migration Plan

- Dies ist eine reine App-Änderung; keine Server-Migration oder Datenbank-Schema-Änderung nötig.
- `deleteShot` existiert bereits; `updateShot` muss hinzugefügt werden.
- Für bestehende Nutzer ändert sich das Verhalten der Spracheingabe; das ist beabsichtigt (siehe Proposal).

## Open Questions

- Soll die App während der Korrektur-Phase visuell einen Countdown anzeigen (z. B. "Speichere in 3…2…1") oder reicht der Bestätigungston?
- Soll es eine Einstellung geben, um die Auto-Bestätigungszeit zu verändern (z. B. 2 s, 5 s)?
