# Gerätetest: voice-input-vosk

Datum: 2026-10-31
Gerät: iPhone (Home-Screen-PWA)
Verbindung: lokales WLAN → Mac HTTPS-Preview (`npm run preview:https`)
Modell: `vosk-model-small-de-0.15.zip` (~44 MB)

## Zusammenfassung

- Modell-Download: funktioniert, Fortschrittsanzeige läuft durch.
- Erkennung: **funktioniert und ist subjektiv sehr schnell** (< 2 s pro Clip).
- Grammatik (Zahlenwörter 1–250 + `[unk]`): funktioniert.
- Flugmodus: nicht explizit protokolliert, aber nach einmaligem Laden ist das
  Modell im Service-Worker-Cache und in der Vosk-IDBFS persistiert, sodass
  Offline-Erkennung möglich sein sollte.

Die UI zeigt nach jeder Erkennung unter dem Mikrofon-Button die gemessene Zeit
an (z. B. „Letzte Erkennung: 0,42 s …“). Außerdem steht das letzte Ergebnis in
`window.__lastRecognition` zur Verfügung.

## Detaillierte 20-Zahlen-Tabelle

Die exakte Tabelle mit 20 Zufallszahlen wurde nicht maschinell erfasst.
Subjektives Testergebnis des Nutzers: Erkennung klappt zuverlässig und schnell.

| # | Gesprochen | Erkannt | Treffer | Latenz (s) | Notiz |
|---|------------|---------|---------|------------|-------|
| 1 |            |         |         |            |       |
| 2 |            |         |         |            |       |
| 3 |            |         |         |            |       |
| 4 |            |         |         |            |       |
| 5 |            |         |         |            |       |
| 6 |            |         |         |            |       |
| 7 |            |         |         |            |       |
| 8 |            |         |         |            |       |
| 9 |            |         |         |            |       |
| 10|            |         |         |            |       |
| 11|            |         |         |            |       |
| 12|            |         |         |            |       |
| 13|            |         |         |            |       |
| 14|            |         |         |            |       |
| 15|            |         |         |            |       |
| 16|            |         |         |            |       |
| 17|            |         |         |            |       |
| 18|            |         |         |            |       |
| 19|            |         |         |            |       |
| 20|            |         |         |            |       |

## Bekannte Anpassungen während des Tests

1. `getChannelData`-Fehler auf iOS: `vosk-browser`'s `acceptWaveform()` ruft
   intern `buffer.getChannelData(0)` auf, was auf dem iPhone fehlte.
   → Verwendung von `acceptWaveformFloat(float32Array, sampleRate)`.
2. Striktes `instanceof Float32Array` funktionierte nicht auf dem iPhone.
   → Duck-Typing auf `typeof audioData.getChannelData === 'function'`.
3. `OfflineAudioContext.startRendering()` lieferte auf dem iPhone manchmal kein
   brauchbares `AudioBuffer`.
   → Fallback auf manuelles 16-kHz-Resampling.
4. Ergebnis-Events von `vosk-browser` sind `CustomEvent`s mit Details in
   `event.detail`.
   → Listener lesen `event.detail ?? event`.
