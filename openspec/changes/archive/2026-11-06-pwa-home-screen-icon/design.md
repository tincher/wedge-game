## Context

Ausgangslage des Icon-Pipelines:

- `app/public/icon-192.png` (192x192, 4,3 KB) und `app/public/icon-512.png` (512x512, 12 KB) sind derzeit Platzhalter: dunkler Hintergrund `#1a1a1a` mit grünem Kreis und weißem "W".
- `app/index.html` referenziert `<link rel="apple-touch-icon" href="/icon-192.png" />`. Dieser Tag ist der Pfad, über den iOS Safari das Home-Screen-Icon bestimmt.
- `app/vite.config.js` deklariert im `manifest`-Block die beiden Icons unter `icons`, ohne `purpose`-Angabe. `theme_color` und `background_color` stehen auf `#1a1a1a`.
- Das Quellmotiv `Polished Golf Wedge on Lush Fairway.png` liegt im Projekt-Root: 1254x1254 px, 1,8 MB, RGB (kein Alpha). Es ist derzeit nicht versioniert (untracked) und wird mit diesem Change ins Repo committed, damit das Ableitungsskript auf einem frischen Clone lauffähig ist.

Vermessung des Quellbilds (Toleranz: Pixel mit Minimumskanal < 240 gilt als Inhalt; nachgemessen mit Pillow 12.3.0):

```
Quellbild 1254x1254
+--------------------------------------------------+
|  heller Rand, verrauscht (253-254), NICHT exakt 255|
|    +--------------------------------------------+  |
|    |  Motiv-Bounding-Box                        |  |
|    |  x: 55..1199   (Breite 1145)              |  |
|    |  y: 61..1190   (Höhe   1130)              |  |
|    |  Zentrum (627.0, 625.5) ≈ Bildzentrum     |  |
|    |  Ecken squircle-artig abgerundet           |  |
|    +--------------------------------------------+  |
|  heller Rand (unten 63 px, sonst 54-61 px)        |
+--------------------------------------------------+
```

Wichtig: Zeile y=1191 ist zu 100 % heller Rand (Rauschen), Zeile y=1190 noch zu ~38 % Motiv — die Unterkante der Box liegt bei **y=1190**, nicht y=1192. Die Ecken des Motivs sind deutlich abgerundet: in Zeile y=61 belegt der Inhalt nur 633 px der 1145 px Breite, in y=191 bereits 1060 px.

**Zusatzbefund für die Randprüfung:** An den Kanten der Bounding-Box selbst sind 25-99 % der Pixel „hell" (Minimumskanal >= 240) — das ist die motiv-eigene Eckenrundung und helle Wolken, kein weisser Rahmen. Eine Prüfung „Anteil heller Pixel an den Kanten < 1 %" würde am korrekten Ergebnis scheitern. Die Prüfung muss stattdessen auf **einfarbigen weissen Rand** testen (siehe D1/Risks).

## Goals / Non-Goals

**Goals:**
- Das Motiv erscheint randlos als Home-Screen-Icon, ohne hellen Rahmen und ohne doppelte Eckenrundung.
- Icon-Dateien in den von iOS geforderten Größen, verifizierbar und reproduzierbar erzeugt.
- Die Ableitung ist nachvollziehbar dokumentiert, damit das Icon bei Änderungen am Quellbild erneut erzeugt werden kann.

**Non-Goals:**
- Keine Änderung am App-UI, kein Hintergrundbild in den Views (das Motiv ist ausschliesslich Icon, kein Screen-Background).
- Kein Wechsel des Farbschemas (`theme_color`, `background_color` bleiben `#1a1a1a`).
- Keine neue Build-Abhängigkeit: Die Ableitung nutzt die bereits vorhandenen Werkzeuge des Projekts (ImageMagick / Pillow im Umfeld), keine npm-Paket-Neuzugänge.
- Kein Android-Launcher-Icon und keine `maskable`-Icon-Variante: Die App wird ausschliesslich auf iOS verwendet.
- Keine Anpassung der Schrift-/Logo-Assets (`favicon.svg`, `icon.svg` bleiben unverändert).

## Decisions

### D1: Randentfernung per Bounding-Box-Crop statt Hintergrund-Keying

**Entscheidung:** Das Motiv wird per geometrischem Crop auf die gemessene Bounding-Box (x 55..1199, y 61..1190) beschnitten. Die Koordinaten werden im Skript als Konstanten hinterlegt, zusätzlich verifiziert das Skript die Box dynamisch (siehe Risks).

**Begründung:** Der Rand ist ein flaches, nahezu weisses Feld mit lediglich Kompressionsrauschen (253-254 statt 255). Ein Keying über Farbabstand wäre fehleranfällig, weil die hellen Wolken im oberen Bildbereich ähnliche Helligkeitswerte haben und Teile des Motivs mit entfernt würden. Der geometrische Crop ist deterministisch und exakt reproduzierbar.

**Alternativen verworfen:**
- *Farbkeying (Threshold/Remove-Weiss):* würde Wolken und helle Grasflächen mitreißen und weiche, ausgefranste Kanten erzeugen.
- *Manuelles Zuschneiden mit gerundeten Ecken (Variante B):* hätte den weissen Rahmen sichtbar im Icon belassen – vom Nutzer ausdrücklich abgelehnt.

### D2: Ecken nicht abrunden, Motiv randlos bis zum Icon-Rand

**Entscheidung:** Die im Motiv enthaltene Eckenrundung wird nicht nachgebildet. Der Crop liefert ein rechteckiges Motiv; die Ecken bleiben quadratisch und werden erst durch die Icon-Maske des Betriebssystems gerundet.

**Begründung:** iOS legt eine eigene Squircle-Maske über das Icon. Eine zweite, bereits im Bild enthaltene Rundung erzeugt in den Ecken doppelte Rundungen – dort wäre Motiv wegmaskiert und die weisse Fläche des Ausgangsbilds sichtbar. Ohne die eingebaute Rundung greift die Systemmaske sauber bis an den Motivrand.

**Konkret:** Der Crop-Bereich (1145 x 1130 px) ist minimal nicht quadratisch. Damit das Motiv die Icon-Fläche vollständig füllt, wird er auf 1145 x 1145 resampelt (vertikales Strecken um 15 px = 1,3 %, visuell nicht wahrnehmbar — derselbe Trade-off wie im Risks-Kapitel). **Kein Padding aus dem weissen Rand einbeziehen:** ein Crop über y 61..1206 würde ~14 px hellen Rand unten ins Icon ziehen (~1,2 % der Kantenlänge) und die Randprüfung verletzen. Anschliessend Resampling auf die Zielgrösse (192 bzw. 512).

**Alternativen verworfen:**
- *Motiv quadratisch zentrieren, weissen Rest unten belassen:* erzeugt einen weissen Streifen am Icon-Unterrand.
- *Ecken selbst abrunden:* doppelte Rundung, siehe oben.

### D3: Zwei Icon-Dateien – Standard und Large

**Entscheidung:**

| Datei | Grösse | Verwendung |
|---|---|---|
| `app/public/icon-192.png` | 192x192 | `apple-touch-icon` (iOS) + Manifest (`any`) |
| `app/public/icon-512.png` | 512x512 | Manifest (`any`) + Splash/Fallback |

**Begründung:** iOS Safari liest für das Home-Screen-Icon den `apple-touch-icon`-Tag; das Manifest liefert die Icon-Einträge für die Installation und den Splash-Screen. Zwei Grössen decken beide Wege ab: die 192er-Datei ist die von iOS bevorzugte Quelle für das Home-Screen-Icon (iOS skaliert 180er/192er intern), die 512er-Datei sorgt für scharfe Darstellung auf grösseren Displays und als Fallback.

**Ausdrücklich keine `maskable`-Variante:** Die App wird ausschliesslich auf iOS verwendet. Eine maskierbare Variante würde das Motiv auf ~72 % verkleinert in einen gefüllten Rahmen setzen – auf dem Home-Screen entstünde ein schwarzer Ring um das Foto, der eher wie ein Fehler wirkt. Für iOS wird das randlose Motiv gewünscht.

**Alternativen verworfen:**
- *Nur eine Datei für alle Zwecke:* entweder zu klein für scharfe Grossdarstellung oder unnötig gross für den Precache.
- *`maskable`-Variante zusätzlich:* siehe oben; der gefüllte Rahmen verschlechtert das Home-Screen-Icon, der Nutzen beschränkt sich auf Android-Launcher und Spotlight-Randfälle.

### D4: Ableitung als dokumentiertes, ausführbares Skript

**Entscheidung:** Die Ableitung wird als Skript (`app/scripts/generate-icons.sh` oder `.py`) im Repo abgelegt, das die gemessenen Crop-Koordinaten als Konstanten enthält und beide PNGs reproduzierbar erzeugt.

**Begründung:** Das Quellbild liegt ausserhalb von `app/` im Projekt-Root und ist kein Build-Input. Ohne Skript ist nicht nachvollziehbar, wie die Icon-Dateien entstanden sind, und bei einer Änderung am Motiv müssten die Koordinaten erneut vermessen werden. Das Skript dokumentiert die Messung aus D1 und macht die Ableitung reproduzierbar. Damit das Skript auf einem frischen Clone läuft, wird das Quellmotiv mit diesem Change ins Repo committed (1,8 MB Binär, nicht gitignored) und das Skript referenziert es über einen relativen Pfad mit korrektem Quoting des Leerzeichens im Dateinamen.

**Hinweis:** Das Skript wird bewusst NICHT in den Vite-Build-Hook eingehängt. Der Build soll nicht von ImageMagick/Pillow abhängen; die Icons sind versionierte Artefakte im Repo. Der Build bricht also auch auf einem Rechner ohne Bildwerkzeuge nicht ab.

### D5: Kompression mit Qualitätsziel statt Fix-Grösse

**Entscheidung:** Die PNGs werden mit `pngquant`/`optipng`-artiger Verlustbegrenzung bzw. via Pillow mit `optimize=True` und reduzierter Palette erzeugt, mit Zielkorridor:

- `icon-512.png` ≤ 150 KB
- `icon-192.png` ≤ 60 KB

**Begründung:** Workbox precacht alle `**/*.png` (via `globPatterns` in `app/vite.config.js`, inklusive `app/src/assets/hero.png`) — die Icons landen also im Offline-Precache und dürfen `maximumFileSizeToCacheInBytes` (8 MB **pro Datei**) nicht überschreiten. Das Vosk-Modell unter `app/public/models/` ist ein 46-MB-`.zip`, fällt nicht unter `globPatterns` und wird ausschliesslich über `runtimeCaching` (`/models/.*`, CacheFirst) bedient — es belastet weder Precache noch das 8-MB-Limit. Das unoptimierte 1254er-Quellbild (1,8 MB) darf nicht als Icon durchgehen. Der Korridor bleibt deutlich unter der Grenze und ist per Messung verifizierbar.

**Alternativen verworfen:**
- *Verlustfreies PNG ohne Optimierung:* 512er aus dem Foto liegt bei ~400-600 KB – unnötig ballast für ein Icon.
- *JPEG statt PNG:* PNG ist der für Icons etablierte Standard und unterstützt Alpha, falls das Motiv später in einem Overlay-Kontext verwendet wird.

## Risks / Trade-offs

- **[Messung des Randes ist toleranzabhängig]** → Die Crop-Koordinaten werden als feste, dokumentierte Konstanten im Skript hinterlegt (x 55..1199, y 61..1190). Zusätzlich verifiziert das Skript die Box dynamisch gegen das Quellbild (jede Kante der Box muss mindestens 50 % „Inhalt" nach Toleranz 240 enthalten, jede Kante 10 px ausserhalb der Box höchstens 5 %) und bricht bei Abweichung > 5 px ab. Nach dem Crop prüft das Skript, dass kein **einfarbiger weisser Rand** mehr enthalten ist: Ein Pixel gilt als einfarbig-weiss, wenn alle Kanäle >= 252 UND die Kanal-Streubreite (max-min) <= 3. Massgebend ist nur der Anteil einfarbig-weisser Pixel — „helle" Motivpixel (Wolken, Eckenrundung, min-Kanal >= 240) sind erlaubt und machen an den Kanten 25-99 % aus. Schwellenwert: Anteil einfarbig-weisser Pixel an jeder Kante < 1 %, sonst Abbruch.
- **[Leichtes Vertikalstretching des Motivs (1130 → 1145 px Höhe)]** → 15 px auf 1130 entsprechen ~1,3 % und sind visuell nicht wahrnehmbar. Alternative wäre ein nicht-quadratisches Motiv mit transparenten Rändern, was am Icon-Rand sichtbare Kanten erzeugt.
- **[Icon-Dateien sind versionierte Binär-Artefakte]** → Kein automatischer Rebuild bei Änderung des Quellbilds. Das ist beabsichtigt (kein Build-Input), bedeutet aber, dass das Skript bei einer Motiv-Änderung manuell ausgeführt werden muss. Im Task-Plan dokumentiert. Das Quellmotiv selbst wird mit diesem Change committed, damit das Skript auf einem frischen Clone lauffähig bleibt.
- **[iOS übernimmt das Icon erst nach erneuter Installation]** → iOS cacht das Home-Screen-Icon an der URL. Nach dem Deployment muss die App auf dem Gerät entfernt und neu hinzugefügt werden, sonst bleibt das alte Icon sichtbar. Wird im Task-Plan als manueller Verifikationsschritt aufgenommen.
- **[PWA-Icon-Cache im Browser]** → Manche Browser cachen `manifest.webmanifest` länger als die Icon-Dateien. Ein Hard-Reload bzw. das Entfernen der App vom Home-Screen und erneutes Hinzufügen ist im Verifikationsschritt vorgesehen.
- **[Kein `maskable`-Icon für iOS 16+ Spotlight]** → In der Spotlight-Suche kann das Motiv vom runden Spotlight-Icon-Motiv überlagert werden. Bewusst in Kauf genommen: Das Ziel ist das Home-Screen-Icon, und die maskierbare Variante würde dort durch ihren gefüllten Rahmen schlechter aussehen.
