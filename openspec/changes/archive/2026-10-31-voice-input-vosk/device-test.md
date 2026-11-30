# Device test: voice-input-vosk

Date: 2026-10-31
Device: iPhone (home-screen PWA)
Connection: local WLAN → Mac HTTPS preview (`npm run preview:https`)
Model: `vosk-model-small-de-0.15.zip` (~44 MB)

## Summary

- Model download: works, progress display runs through.
- Recognition: **works and is subjectively very fast** (< 2 s per clip).
- Grammar (number words 1–250 + `[unk]`): works.
- Airplane mode: not explicitly logged, but after a single load the
  model is persisted in the service-worker cache and in the Vosk IDBFS, so
  offline recognition should be possible.

After each recognition the UI shows the measured time below the microphone button
(e.g. „Letzte Erkennung: 0,42 s …“). In addition, the last result is available in
`window.__lastRecognition`.

## Detailed 20-number table

The exact table with 20 random numbers was not captured automatically.
Subjective test result of the user: recognition works reliably and fast.

| # | Spoken | Recognized | Hit | Latency (s) | Note |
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

## Known adjustments during the test

1. `getChannelData` error on iOS: `vosk-browser`'s `acceptWaveform()` internally
   calls `buffer.getChannelData(0)`, which was missing on the iPhone.
   → Use `acceptWaveformFloat(float32Array, sampleRate)`.
2. Strict `instanceof Float32Array` did not work on the iPhone.
   → Duck typing on `typeof audioData.getChannelData === 'function'`.
3. `OfflineAudioContext.startRendering()` sometimes delivered no usable
   `AudioBuffer` on the iPhone.
   → Fallback to manual 16 kHz resampling.
4. Result events of `vosk-browser` are `CustomEvent`s with details in
   `event.detail`.
   → Listeners read `event.detail ?? event`.
