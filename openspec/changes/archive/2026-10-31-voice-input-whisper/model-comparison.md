# Whisper tiny vs. base – comparison log

## Goal

Check on the target device (iPhone, Safari) for 5 typical training distances whether `Whisper tiny` recognizes German numbers reliably enough, or whether `base` is needed as the default.

## Device & Conditions

- Device: iPhone (Safari)
- Model backend: WebGPU if available, otherwise WASM/CPU
- Environment: golf-course-like volume, no headset

## Test distances

| # | Spoken distance | Expected value | tiny transcript | tiny recognized | base transcript | base recognized |
|---|---------------------|-----------------|-----------------|--------------|-----------------|--------------|
| 1 | fünfundsiebzig      | 75              |                 |              |                 |              |
| 2 | dreiundsiebzig      | 73              |                 |              |                 |              |
| 3 | hundertfünf         | 105             |                 |              |                 |              |
| 4 | neunundachtzig      | 89              |                 |              |                 |              |
| 5 | hundertdreißig      | 130             |                 |              |                 |              |

## Observations

- tiny download size: ~39 MB (q8)
- base download size: ~74 MB (q8)
- tiny inference time per clip (approx. 2–4 s): ___ s
- base inference time per clip (approx. 2–4 s): ___ s
- Notable errors tiny: ___
- Notable errors base: ___

## Decision

**Default model:** `tiny`

Justification (preliminary, as long as the log is not filled with real device measurements):

1. **Download and memory demand:** tiny is at ~39 MB significantly smaller than base (~74 MB). For a PWA whose assets are to be cached via the service worker, half the download size on the iPhone is a relevant advantage.
2. **Latency:** shorter clips and a smaller model lead to faster recognition – important for the fast shot-by-shot flow.
3. **Use-case bottleneck:** only short German number utterances are recognized; the deterministic post-process parser corrects many small spelling variants (e.g. "3 und 70" would not yet be covered by the current parser, but "dreiundsiebzig" very reliably).
4. **Alternative option:** `base` is available as an option in the settings (`voiceModel`) in case the log shows that tiny makes too many errors under course conditions.

## Action

If tiny delivers the correct number in at least 4 of 5 cases and is not slower than about 3 s per recognition, tiny remains the default. Otherwise the default is switched to `base` in `voiceInput.js` / `settingsRepo.js`.
