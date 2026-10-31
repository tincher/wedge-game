# Whisper tiny vs. base – Vergleichsprotokoll

## Ziel

Auf dem Zielgerät (iPhone, Safari) für 5 typische Trainings-Distanzen prüfen, ob `Whisper tiny` ausreichend zuverlässig deutsche Zahlen erkennt, oder ob `base` als Default nötig ist.

## Gerät & Bedingungen

- Gerät: iPhone (Safari)
- Modell-Backend: WebGPU falls verfügbar, sonst WASM/CPU
- Umgebung: Golf-Platz-ähnliche Lautstärke, kein Headset

## Testdistanzen

| # | Gesprochene Distanz | Erwarteter Wert | tiny Transkript | tiny Erkannt | base Transkript | base Erkannt |
|---|---------------------|-----------------|-----------------|--------------|-----------------|--------------|
| 1 | fünfundsiebzig      | 75              |                 |              |                 |              |
| 2 | dreiundsiebzig      | 73              |                 |              |                 |              |
| 3 | hundertfünf         | 105             |                 |              |                 |              |
| 4 | neunundachtzig      | 89              |                 |              |                 |              |
| 5 | hundertdreißig      | 130             |                 |              |                 |              |

## Beobachtungen

- tiny Download-Größe: ~39 MB (q8)
- base Download-Größe: ~74 MB (q8)
- tiny Inferenz-Zeit pro Clip (ca. 2–4 s): ___ s
- base Inferenz-Zeit pro Clip (ca. 2–4 s): ___ s
- Auffällige Fehler tiny: ___
- Auffällige Fehler base: ___

## Entscheidung

**Default-Modell:** `tiny`

Begründung (vorläufig, solange das Protokoll nicht mit echten Gerätemessungen gefüllt ist):

1. **Download- und Speicherbedarf:** tiny ist mit ~39 MB deutlich kleiner als base (~74 MB). Für eine PWA, deren Assets über den Service-Worker gecacht werden sollen, ist die Hälfte an Download-Größe auf dem iPhone ein relevanter Vorteil.
2. **Latenz:** Kürzere Clips und ein kleineres Modell führen zu schnellerer Erkennung – wichtig für den schnellen Schlag-für-Schlag-Flow.
3. **Use-Case-Engpass:** Es werden ausschließlich kurze deutsche Zahlenäußerungen erkannt; der deterministische Post-Process-Parser korrigiert viele kleine Schreibvarianten (z. B. "3 und 70" würde vom aktuellen Parser noch nicht erfasst, aber "dreiundsiebzig" sehr zuverlässig).
4. **Ausweichoption:** `base` ist in den Einstellungen (`voiceModel`) als Option verfügbar, falls das Protokoll zeigt, dass tiny unter Platzbedingungen zu viele Fehler macht.

## Aktion

Wenn tiny in mindestens 4 von 5 Fällen die korrekte Zahl liefert und nicht langsamer als ca. 3 s pro Erkennung ist, bleibt tiny der Default. Andernfalls wird in `voiceInput.js` / `settingsRepo.js` der Default auf `base` umgestellt.
