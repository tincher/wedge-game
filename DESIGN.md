---
name: Wedge Game
description: Offline-first Golf-Distanztraining am iPhone – dunkle Range bei Flutlicht.
colors:
  peat-night: "#111827"
  night-turf: "#1f2937"
  rope-line: "#374151"
  chalk-dust: "#e5e7eb"
  floodlight-white: "#f3f4f6"
  flag-shadow: "#9ca3af"
  distant-pin: "#6b7280"
  floodlit-green: "#15803d"
  floodlit-green-deep: "#166534"
  sight-green: "#4ade80"
  penalty-red: "#dc2626"
  penalty-red-deep: "#b91c1c"
  penalty-red-light: "#f87171"
  marshal-amber: "#f59e0b"
  dusk-chrome: "#1a1a1a"
  on-accent: "#ffffff"
typography:
  display:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "5rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0em"
  title:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.4
  body:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.4
  micro:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  control: "10px"
  panel: "12px"
  hero: "14px"
spacing:
  "2xs": "4px"
  xs: "8px"
  grid: "10px"
  sm: "12px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.floodlit-green}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.control}"
    padding: "12px 16px"
    typography: "{typography.body}"
  button-primary-hover:
    backgroundColor: "{colors.floodlit-green-deep}"
  button-primary-large:
    backgroundColor: "{colors.floodlit-green}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.hero}"
    padding: "18px 24px"
    typography: "{typography.title}"
  button-secondary:
    backgroundColor: "{colors.night-turf}"
    textColor: "{colors.chalk-dust}"
    rounded: "{rounded.control}"
    padding: "12px 16px"
  button-danger:
    backgroundColor: "{colors.penalty-red}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.control}"
    padding: "12px 16px"
  button-small:
    rounded: "{rounded.control}"
    padding: "8px 12px"
    typography: "{typography.label}"
  input-field:
    backgroundColor: "{colors.night-turf}"
    textColor: "{colors.chalk-dust}"
    borderColor: "{colors.distant-pin}"
    rounded: "{rounded.control}"
    padding: "12px"
  keypad-key:
    backgroundColor: "{colors.night-turf}"
    textColor: "{colors.chalk-dust}"
    rounded: "{rounded.panel}"
  stat-card:
    backgroundColor: "{colors.night-turf}"
    rounded: "{rounded.panel}"
    padding: "16px 8px"
  session-item:
    backgroundColor: "{colors.night-turf}"
    textColor: "{colors.chalk-dust}"
    rounded: "{rounded.panel}"
    padding: "14px 16px"
  status-bar-ready:
    backgroundColor: "{colors.night-turf}"
    textColor: "{colors.sight-green}"
    padding: "4px 16px"
    typography: "{typography.micro}"
---

# Design System: Wedge Game

## Overview

**Creative North Star: "The Floodlit Range"**

Die Oberfläche ist eine Range nach Sonnenuntergang: das Grün der Zielscheibe leuchtet aus einer dunklen, ruhigen Fläche, alles andere tritt in den Schatten zurück. Es gibt keine dekorative Bewegung, keine Tiefe, keine zweite Stimme – nur Zahlen, die groß genug sind, um sie mit einem Blick aus einem Meter Entfernung und bei Außenlicht zu lesen, und Flächen, die groß genug sind, um sie mit dem Handschuh zu treffen.

Das System ist Operate, nicht Persuade: Jeder Bildschirm hat genau eine primäre Handlung, ruht auf einer 480px-Spalte und verzichtet auf Navigation, die über Zurück, Einstellungen und Sessions hinausgeht. Dichte ist niedrig und wird bewusst mit Leerraum bezahlt; der Blick soll auf der 80px-Zahl landen, nicht auf dem Rahmen drumherum.

Die Grundlage sind die Tailwind-Graustufen (900/800/700/400 mit `system-ui`), aber zu einer eigenen Welt verdichtet: eine einzige Akzentfarbe, zwei Tonstufen für Fläche und ein 10–14px-Radius, der die Flächen wie Range-Markierungen greifbar macht. Alles ist auf 390×844 (iPhone portrait) gezeichnet und funktioniert ohne Breakpoint, weil die Spalte gedeckelt ist.

**Key Characteristics:**
- Eine Spalte, max. 480px, ohne Breakpoints; 16px Rand, 16px Rhythmus.
- Flach und tonal geschichtet: kein einziger Schatten im System.
- Eine Akzentfarbe (Flutlicht-Grün) für Handlung und Erfolg, sonst nichts.
- Zahlen sind die einzigen Display-Elemente (5rem, 700) und immer mit Einheit.
- Trefferflächen ≥44px, Druck-Feedback über `scale(0.98)` statt Hover-Animation.

## Colors

Kühles Nachtgrau als Bühne, Weiß als Schrift, ein einziges Grün als Handlungssignal – plus Rot und Amber ausschließlich für Fehler-, Gefahr- und Offline-Zustände.

### Primary
- **Floodlit Green** (#15803d): die einzige Handlungsfarbe. Primärbuttons, der Design-System-Switch-Track im eingeschalteten Zustand, „Speichern"/„Session starten"/„Weiter". Bewusst dunkel genug, dass Weißtext 4.5:1 erreicht – helles Grün bei Außenlicht blutet und trägt keinen weißen Text.
- **Floodlit Green Deep** (#166534): Hover- und Druckvariante des Primärbuttons; nie als Fläche ohne Weißtext.
- **Sight Green** (#4ade80): Schriftfarbe auf dunkler Fläche – der Offline-Status „Offline-fähig", Erfolgsmeldungen, die „Gespeichert"-Rückmeldung und der Ladezustand eines Sprachmodells –, außerdem der 2-px-`:focus-visible`-Fokusring und die Füllung des Modell-Fortschrittsbalkens. Nie als Fläche für beschriftete Buttons oder Karten.

### Neutral
- **Peat Night** (#111827): Seiten- und App-Hintergrund (`--bg`). Alles, was nicht Fläche ist, liegt hier.
- **Night Turf** (#1f2937): die eine erhöhte Fläche – Statusleiste, Buttons, Karten, Formularfelder, Listenzeilen, Session-Items. Eine Stufe, kein zweites Niveau.
- **Rope Line** (#374151): 1px-Rahmen und Trennlinien; zugleich der Druckzustand von Keypad-Tasten.
- **Chalk Dust** (#e5e7eb): Fließtext und Buttonbeschriftung auf Fläche.
- **Floodlight White** (#f3f4f6): Überschriften und die großen Zahlen – einen Hauch heller als Fließtext.
- **Flag Shadow** (#9ca3af): Sekundärtext – Labels, Metadaten, Tabellenköpfe, Einheiten, Hinweise.
- **Distant Pin** (#6b7280): die leiseste Stufe, nur für Timing-Debug-Ausgaben unter der Sprachzeile.

### Secondary (Chrome, nicht UI)
- **Dusk Chrome** (#1a1a1a): Manifest-`theme_color`/`background_color` und Icon-Hintergrund der installierten PWA. Bewusst nicht `--bg`; der Splash und die iOS-Statusleiste liegen eine Spur dunkler als die App selbst.

### Tertiary (Zustand)
- **Penalty Red** (#dc2626) / **Penalty Red Deep** (#b91c1c): Zerstören (Löschen) und laufende Aufnahme – dunkel genug für Weißtext (≥4.5:1). Die ruhige Zeilenaktion bleibt sekundär; Rot erscheint erst in der Bestätigung.
- **Penalty Red Light** (#f87171): Fehlertext und Fehlerbanner auf dunkler Fläche (≥4.5:1). Nie als Fläche.
- **Marshal Amber** (#f59e0b): ausschließlich der Offline-Hinweis in der Statusleiste und der iOS-Speicher-Warnhinweis.

### Named Rules
**The One Voice Rule.** Flutlicht-Grün bedeckt höchstens ~10 % eines Bildschirms: genau eine primäre Handlung pro Ansicht. Zwei grüne Flächen nebeneinander sind ein Fehler, nicht eine Hierarchie.

**The No Gray Text on Green Rule.** Auf grüner Fläche steht Weiß (#ffffff). Sekundärtext auf farbiger Fläche wird aus derselben Familie getönt, nie grau.

**The Chrome Is Not The Canvas Rule.** `#1a1a1a` gehört dem PWA-Chrome (Manifest, Icon, Splash). Innerhalb der App ist `#111827` der Grund; die beiden nie vertauschen.

## Typography

**Display Font:** `system-ui` (mit `-apple-system`, `BlinkMacSystemFont`, `Segoe UI`, `Roboto`, `sans-serif`)
**Body Font:** dieselbe Stack – eine einzige Schriftfamilie im ganzen System.

**Character:** Nüchtern und geräte-nativ: die Schrift des Telefons, nicht die der Marke. Der Charakter kommt aus Größe und Gewicht, nicht aus der Letterform – auf dem iPhone ist das SF, auf Android Roboto, und beides bleibt unangetastet, damit die App wie ein Systemwerkzeug wirkt und nicht wie eine Website.

### Hierarchy
- **Display** (700, 5rem/80px, line-height 1, gedeckelt auf `min(5rem, 18vh)`): die Ist-Distanz im Session-Flow. Darüber steht als eigener, dauerhafter Slot die kleine Ziel-Zeile (1rem, `tabular-nums`, Flag Shadow, `Ziel 76 yd`), darunter ggf. `Ziel übernommen`. Immer zusammen mit der Einheit in 1.5rem/500, Flag Shadow. Genau eine große Zahl pro Ansicht, zentriert; die Ziel-Zeile ist bewusst keine zweite Display-Zahl. Auf der Setup-Wurzel trägt die Range dieselbe Rolle in gedeckelter Größe (`clamp(1.75rem, 9.5vw, 3rem)`, `tabular-nums`), weil dort zwei bis dreistellige Zahlen plus Einheit auch bei 320 px und 200 % Text in einer Zeile stehen müssen – die 5rem bleiben dem einzelnen Ist-Wert im Session-Flow vorbehalten.
- **Title** (700, 1.25rem/20px, line-height 1.4): Bildschirmtitel (`h1`) und die Beschriftung großer Buttons. In Headern zentriert, mit `flex: 1` zwischen den Aktionen.
- **Body** (400, 1rem/16px, line-height 1.4): Fließtext, Formularwerte, Buttonbeschriftung; Eingabefelder und Buttons erben die Familie (`font-family: inherit`) und `line-height: 1.4`; Eingabefelder bleiben bei 1rem, damit iOS nicht hineinzoomt.
- **Label** (400, 0.875rem/14px): Formularlabels, Fehlermeldungen, Hinweise, Metazeilen in Kopfbereichen. `target-label`/`confirm-label` sind die Ausnahme in Versalien mit 0.05em Sperrung und 1rem.
- **Micro** (400, 0.75rem/12px): Statusleiste, Kartenlabels, Tabellenköpfe, Session-Metadaten (0.8125rem). Timing-Ausgaben nutzen `tabular-nums`.

### Named Rules
**The Number Speaks Rule.** Nur Distanzen dürfen Display-Größe tragen. Kein anderer Text im System wird größer als 1.5rem (die Einheit) – Zahlen sind der Grund, warum die App existiert.

**The Unit Stays Attached Rule.** Jede Zahl außerhalb einer Tabelle steht mit ihrer Einheit in derselben Zeile, Einheit eine Stufe kleiner und in Flag Shadow. Keine nackten Zahlen.

## Layout

Eine einzige Spalte, `max-width: 480px`, horizontal zentriert, `min-height: 100svh`, als Flex-Spalte: Statusleiste oben (Vollbreite, 4px/16px Innenabstand), darunter die Ansicht mit `padding: 16px` und `gap: 16px`.

- **Kopfbereich:** `view-header` ist eine Zeile mit 1px-Unterkante (`Rope Line`), 12px Abstand darunter und 57px Höhe bei 390×844 Normalschrift. Unterseiten (Sessions, Session-Zusammenfassung, Einstellungen) setzen den 44×44-px-Chevron absolut in die linke Seitenspalte und führen den Titel als einziges In-Flow-Element viewport-zentriert; das Setup ist die Wurzel und führt im Kopf **nur** den Titel – „Sessions"/„Einstellungen" liegen als Fußaktionen unter der primären Aktion. Der Chevron ist bei jeder Textgröße exakt 44×44 px und sitzt am linken Rand der Ansicht (die 16px `view`-Polsterung ist seine Rinne), damit ein viewport-zentrierter Titel bei 200 % nicht unter ihm verschwindet. Auf den Einstellungen reserviert der Titel bei jeder Textgröße in `em`/`rem` je eine Chevron-Spalte (44px Control + 2px Abstand, zusammen `calc(100% - 3.75rem)`), sodass die Reservierung mit der Wurzelgröße wächst; die übrigen Unterseiten behalten die bisherige Reservierung (46px pro Seite ab 390px, schmaler unter 390px). Auf den Einstellungen (`container-type: inline-size`, Schwelle `20em`) wird der Kopf bei 320 px und 200 % Text auf Inhaltshöhe umgebrochen: der Titel darf mehrzeilig umbrechen (`white-space: normal`, `overflow-wrap: anywhere`) und eine vorhandene Kopfaktion (z. B. „+ Hinzufügen") verlässt ihre absolute Position und wird zu einer vollen Zeile unter dem Titel; bei 390×844 Normalschrift bleibt der Kopf 57px hoch und der Titel einzeilig viewport-zentriert. Auf der Wurzel passt „Neue Session" bei jeder Breite ab 320px vollständig.
- **Verlauf:** Der Hub routet selbst: eine offene Zeile (`endedAt == null`) zeigt `Läuft · N Schlag/Schläge` in Sight Green (Text, keine zweite grüne Fläche) und setzt `#/session/<id>` fort; ein Banner `Session läuft seit HH:MM · Fortsetzen` nennt die neueste offene Session. Beide öffnen nie `openSessionReview`/`SESSION_ENDED`. Über der Liste steht die Kennzahlenzeile aus drei `stat-card` („Abgeschlossen", „Schläge", „Trefferquote"); die Trefferquote nennt unter dem Prozentwert `X von Y Schlag/Schlägen` und `± <Wert> <Einheit>` oder `Schwellen je Session`, bei gemischtem Bestand steht `N abgeschlossen · M offen` darüber. Ohne abgeschlossene Session entfällt sie; Banner, Liste und Leerzustand bleiben. Jede abgeschlossene Zeile trägt ihr Ergebnis (`X von Y in Schwelle`, `N Schläge · ohne Schwelle`, `keine Schläge`), gruppiert standardmäßig nach Tag (`Heute`, `Gestern`, `Diese Woche`, `Älter`) und über das Segment-Control `Neueste`/`Schläger` umgruppierbar (nicht persistiert). Der Leerzustand lehrt Session und nächsten Schritt; ohne Schläger führt `Ersten Schläger anlegen` zu `#/einstellungen/schlaeger`, `Neue Session` entfällt. Der Fuß trägt „Neue Session" (primär) und „Einstellungen" (sekundär).
- **Primäre Handlung unten:** In Setup und Statistik sitzt der eine große Button unter dem Inhalt; auf dem Statistik- und Sessions-Screen schiebt `margin-top: auto` die Aktionen an den unteren Rand. Im Setup bildet `.pre-shot-actions` (Start-Button + Fußzeile) den Abschluss der Karte, ebenfalls per `margin-top: auto` an den unteren Rand geschoben. **Jede Aktionsfläche am unteren Rand** (Setup, Session, Boot-Watchdog, Startfehler) hält ihre Unterkante über das CSS-Token `--safe-bottom` (`env(safe-area-inset-bottom, 0px)`) bei `calc(16px + var(--safe-bottom))` – nie über ein hartes `env()` in der Regel, damit die Zusicherung ohne iPhone messbar bleibt. In der Session bleibt unten nur die Schlag-Schleife; „Beenden" sitzt als sekundäre Aktion im Kopf.
- **Raster:** Keypad 3 Spalten à 1.4 Seitenverhältnis mit 10px Lücke; Schnellkorrekturen 4 Spalten mit 8px; Statistik-Karten 3 Spalten mit 12px.
- **Responsive:** Es gibt keinen Pixel-Breakpoint: die Chevron-Spalten-Reservierung der Unterseiten-Titel nutzt eine `em`-Media-Query (schmaler unter ~24.4em), die Einstellungen zusätzlich eine `rem`-Reservierung und die `20em`-Container-Query (`container-type: inline-size`). Sonst ist die 480px-Deckelung die einzige Anpassung; auf Desktop erscheint dieselbe Telefonspalte zentriert. Neue Ansichten erben diese Spalte und erfinden kein zweites Raster.

### Named Rules
**The One Column Rule.** Keine Sidebar, kein Tab-Bar, kein Grid über 480px. Tiefe der App entsteht durch Ansichten (Setup → Session → Statistik → Sessions), nie durch Breite.

**The Thumb Reaches It Rule.** Die primäre Aktion liegt am unteren Ende der Spalte und ist voll breit; jede Trefferfläche ist mindestens 44px hoch, Keypad-Tasten deutlich mehr.

## Elevation & Depth

Das System ist vollständig flach: es existiert kein `box-shadow` und kein Verlauf. Tiefe entsteht ausschließlich tonal – `Peat Night` als Grund, `Night Turf` eine Stufe darüber, `Rope Line` als 1px-Kante, die Flächen definiert, wenn der Tonunterschied bei Sonnenlicht nicht reicht. Erhöhte Flächen sind immer eine Tonstufe, nie ein Schatten; ein Dialog oder Overlay würde dieselbe Regel erben (native `<dialog>`-Ebene, keine künstliche Karte).

### Named Rules
**The Flat Turf Rule.** Kein Schatten, kein Blur, kein Verlauf, keine Glasfläche – auch nicht als Hover. Zustandswechsel laufen über Tonstufe, Rahmenfarbe oder Deckkraft.

## Shapes

Weich, aber nicht verspielt: Bedienelemente tragen 10px (`control`), Karten, Keypad-Tasten und Listenzeilen 12px (`panel`), der große Aktionsbutton 14px (`hero`). Kein Element ist eckig, keines ist pillenförmig – der Radius bleibt erkennbar unter der halben Höhe. Flächen haben 1px-Rahmen nur dort, wo sie sonst mit dem Grund verschmelzen würden (Felder, Keypad, Listenzeile, sekundärer Button, Kopf-Unterkante); Karten und Statistik-Karten leben ohne Rahmen allein vom Tonunterschied. Kein Clipping, keine schrägen Kanten, keine Icon-Geometrie als Dekoration.

### Named Rules
**The One Radius Per Surface Rule.** Eine Fläche hat einen Radius. Nicht verschachteln, nicht kombinieren (kein 10px-Feld in einer 12px-Karte mit eigener Rundung), keine doppelte Eckenrundung an Icons oder Badges.

## Components

### Buttons
- **Shape:** 10px, große Variante 14px, volle Breite in Formularen und als Abschluss einer Ansicht. Mindesthöhe 44 px für jede Größe (auch `.btn-small` mit 8px/12px Polsterung); die 1px-transparente Rahmenbox lässt Primär-, Sekundär-, Danger- und Small-Buttons dieselbe Mindesthöhe halten. Schriftfamilie wird geerbt, `line-height: 1.4`.
- **Primary:** `Floodlit Green` auf Weiß, `padding: 12px 16px`, 1rem/500, sichtbar rahmenlos (transparente Rahmenbox); große Variante `18px 24px` in 1.25rem. Hover dunkelt auf `Floodlit Green Deep`; `:active` skaliert auf `0.98` in 50ms; `:disabled` senkt die Deckkraft auf 0.5 und setzt `cursor: not-allowed`.
- **Secondary:** `Night Turf` mit `Rope Line`-Rahmen und `Chalk Dust`-Text; Hover hellt die Fläche auf `Rope Line`. Immer die Alternative, nie gleichwertig zum Primärbutton.
- **Danger:** `Penalty Red` auf Weiß, nur für Löschen; Hover `Penalty Red Deep`. Steht in Listen und Tabellen als `btn-small` (8px/12px, 0.875rem, weiterhin 44 px Mindesthöhe); die transparente Rahmenbox bleibt wie beim Primärbutton.
- **Header-Aktionen:** sekundäre Buttons in 0.875rem mit 8px/12px Polsterung, `white-space: nowrap`, mindestens 44 px hoch.

### Inputs / Fields
- **Style:** volle Breite, `Night Turf`, 1px `Distant Pin` (Feldrahmen ≥3:1 auf Fläche), 10px Radius, 12px Innenabstand, 1rem Text (verhindert iOS-Zoom), `min-height: 44px`; Schriftfamilie geerbt, `line-height: 1.4`. Placeholder in `Flag Shadow` (≥4.5:1). Selects erben dieselbe Form; das native Chevron bleibt.
- **Labels:** 0.875rem, `Floodlight White`. Label und zugehöriges Control (mit eigenem Hinweis/Fehler) stehen in einer `.field`-Gruppe mit 6 px Abstand; aufeinanderfolgende Felder liegen in `.settings-form`/`.sync-credentials` 16 px auseinander.
- **Native Controls (Switch):** Spracheingabe und Sync nutzen einen Design-System-Switch statt der Plattform-Checkbox: `<input role="switch">` mit `appearance: none`, 48×28 px Track (`border-radius: 10px`), aus mit 1px-`Rope Line`-Rahmen auf `Night Turf`, ein mit `Floodlit Green`; 20×20-px-Thumb über `::before` (aus `Chalk Dust`, ein Weiß auf Grün), verschoben per Transform, nur Farb-/Transform-Übergang (reduzierte Bewegung schaltet ihn ab). Die ganze `.toggle-row` ist 44 px hoch und klickbar; `role="switch"`/`aria-checked` bleiben synchron, Fokus nutzt den gemeinsamen Sight-Green-Ring. Keine Schatten oder Verläufe. Das Segment-Control bleibt eine benannte Radiogruppe mit verborgenem Input und eigener Zeile.
- **Error:** Feldübergreifend als `.error` in `Penalty Red` mit 0.875rem, per `.hidden` ausgeblendet; globale Daten-/Ladefehler als Banner (`Penalty Red`, Weiß, 10px Radius, 12px/16px, außen 8px/16px im 16-px-Raster) mit `role="alert"`. Das Gefahr-Banner ist mit `tabindex="-1"` fokussierbar; nach einem Modell-Download-Fehler erhält es den Fokus statt `<body>`. Reine Sync-Fehler sind dagegen ein ruhiger, schließbarer Hinweis: `Night Turf` mit `Marshal Amber`-Rahmen und -Aktionen, Meldung ohne HTTP-Code, „Erneut synchronisieren" und „Schließen". Gefahr-Rot bleibt Datenrisiken vorbehalten, damit Rot wieder eine Bedeutung hat.

### Fokus, Laden und Farbschema
- **Fokus:** `button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible` zeichnen einen 2px soliden `Sight Green`-Outline mit 2px Offset statt des Browser-Defaults; der Switch nutzt denselben Ring. Die bestehenden `.privacy-link:focus-visible`- und `.segment`-Regeln bleiben kompatibel.
- **Laden / Fortschritt:** `.voice-model-status.is-loading` nutzt `Sight Green` auf `Night Turf` (≥4.5:1) statt des dunklen Akzents. `<progress class="voice-model-progress">` bleibt 96 px breit und rendert mit `color-scheme: dark`, `accent-color: var(--accent-text)`, dunklem `Rope Line`-Track und `Sight Green`-Füllung; die textuelle Prozentzeile bleibt erhalten.
- **Farbschema:** `:root { color-scheme: dark }` und `<meta name="color-scheme" content="dark">` sorgen für dunkle native Controls und Scrollbars.

### Cards / Containers
- **Stat-Card:** `Night Turf`, 12px, `16px 8px`, zentriert; Label 0.75rem Flag Shadow, Wert 1.25rem/700 Floodlight White. Genau drei nebeneinander als Kennzahlen der Zusammenfassung und des Verlaufs. Die Verlaufs-Kennzahlen nutzen ein rem-basiertes Raster (`minmax(min(100%, 5.5rem), 1fr)`): drei Karten bei 320/390px, eine Spalte bei 200 % Text. Labels haben dort einen festen zweizeiligen Slot (0.75rem, `hyphens: auto`, min-height 2.4em), damit ein Umbruch den Wert nicht verschiebt; Basis und Schwelle stehen als 0.75rem-Zeilen unter dem Wert.
- **Panel (`club-form`, `settings-form`, Sessions-Karte):** `Night Turf`, 12px, 12px Innenabstand, als Formulargruppe ohne Rahmen.
- **Listenzeile (`club-list li`):** `Night Turf`, 12px, 12px Polsterung, kein Rahmen; Aktionen rechts in einer 8px-Zeile.

### Pre-Shot-Karte (Setup)
Die Wurzel ist keine Formularseite, sondern eine Karte, die die startende Session bestätigt. Vier Zonen, von oben nach unten:

1. **Herkunft** (`.setup-origin`): eine Zeile „Wie letzte Session" als `Rope Line`-Fläche mit 10px Radius, 0.75rem/600 in Versalien, Floodlight White. Nur sichtbar, wenn die Werte aus der letzten abgeschlossenen Session stammen – die einzige stille Vorbelegung ist damit benannt. Kein Grün.
2. **Schläger + Range:** Schlägername (600, Floodlight White) mit sekundärer Aktion „Schläger ändern" (44 px, rechts); darunter die Range als Display-Zahl (siehe Typography) mit Einheit in 1.25rem Flag Shadow. Darunter die Faktenzeile „Carry · Toleranz ±5,5 yd" (0.9375rem, Floodlight White, `tabular-nums`).
3. **Modus + Expertenwerte:** die Segmentauswahl, „Range anpassen" und die read-only Toleranzzeile mit „ändern" – die Toleranz ist eine Session-Fähigkeit, bleibt aber aus dem ersten Blick heraus.
4. **Aktion:** der eine primäre Button (14px Radius) und darunter die Fußzeile mit „Sessions"/„Einstellungen".

Abweichungen von der Vorbelegung erscheinen unter der Faktenzeile als „Range angepasst · zurücksetzen" bzw. „Toleranz angepasst · zurücksetzen" (0.875rem Flag Shadow, der Reset als unterstrichener Text-Button mit 44 px Trefferfläche). „zurücksetzen" stellt die gespeicherte Schläger-Range bzw. den Einstellungs-Default wieder her; die Markierung verschwindet dann. Ohne konfigurierten Schläger zeigt die Karte statt eines gesperrten Buttons „Ersten Schläger anlegen" (primär, führt zu `#/einstellungen/schlaeger`) und den Satz „Ohne Schläger kann keine Session starten."; Select, Range, Segmente und Toleranzzeile entfallen.

### Segmentauswahl (Carry/Total)
Eine benannte Radiogruppe („Modus") aus nativen `<input type="radio">`-Elementen, die visuell verborgen bleiben; jede Option ist eine Zeile mit `min-height: 44px`, `Night Turf` und `Rope Line`-Rahmen. Der gewählte Zustand ist **eine Tonstufe**, kein Grün: `Rope Line`-Fläche, Floodlight-White-Text, 600. Der Fokusring sitzt auf der Zeile (`:focus-visible`), nicht auf dem unsichtbaren Punkt. Die Auswahl ist damit die einzige Auswahlfläche des Systems ohne Akzentfarbe – Grün bleibt der Start-Aktion vorbehalten.

### Disclosure-Zeile (Range, Toleranz)
Ein Button über die volle Breite, 44 px hoch, 1px `Rope Line`, 10px Radius, ohne Grün, mit `aria-expanded`/`aria-controls`; er blendet ein `<fieldset class="setup-fields">` ein und setzt den Fokus ins erste Feld. Die Felder liegen in `.field-row`-Divs, nicht in einem `display:flex`-Fieldset; die Legende hat `padding-inline: 8px`, damit der Rahmen nicht durch den Text läuft.

### Sync-Disclosure und Dirty-Save-Bar
- Die Sync-Unterseite ist progressiv: mit Sync aus nur Schalter, Hinweis, Statuszeile, Server-URL und die 44-px-Disclosure „Erweitert“ (`#sync-advanced-toggle`, `.sync-disclosure`) in der Geometrie der Disclosure-Zeile oben (1px `Rope Line`, 10px Radius, kein Grün); Speichermodus und Aufbewahrung liegen im Panel. Mit Sync an gliedern die Schritte `#sync-step-server`, `#sync-step-credentials`, `#sync-step-actions` den Flow; Aktionen stapeln voll-breit in einer Spalte (≥44 px, einzeilig, `white-space: nowrap`) und die neutrale Statuszeile trägt ihren einzelnen Retry inline.
- Die Save-Leiste (`#sync-save-bar`) liegt sauber im Fluss ohne sichtbaren Button und zeigt nur die ruhige Live-Zeile („Gespeichert“ in Sight Green). Nur im Dirty-Zustand wird sie sticky am unteren Viewport-Rand: `Night Turf`, 1px `Rope Line` oben, volle Breite und der einzige primäre „Speichern“-Button. Sie nutzt die bestehenden Control-Tokens aus Change 2 (Buttons, Inputs, Switch, Fokus) unverändert; das Abmelde-Warnpanel (`#auth-signout-warning`) zeigt allein Warnung, Danger-Bestätigung und Abbruch.

### Toleranzzeile
Read-only: „Toleranz" (0.9375rem) und dahinter der exakte Wert (z. B. „5,5 yd", höchstens eine Nachkommastelle, `tabular-nums`) plus „ändern" als benannter 44-px-Button. Der angezeigte Wert ist der gespeicherte Wert; das Feld dahinter zeigt dieselbe Zahl und wird erst über „ändern" sichtbar. Ein Moduswechsel (absolut ↔ prozentual) leert das Feld, statt die Ziffer umzudeuten.

### Navigation
Kein Tab-Bar, kein Menü. Navigation besteht aus einem kompakten Zurück-Chevron (`←`, 44×44 px, zugänglicher Name „Zurück") links in der absolut gesetzten Seitenspalte der Unterseiten, der Überschrift als einzigem In-Flow-Element, sekundären Fußaktionen und – auf der Wurzel – der primären Start-Aktion. Der Zustand ist die Ansicht selbst; es gibt keinen aktiven Navigationspunkt.

- **Sessions und Session-Zusammenfassung:** Chevron links, Titel zentriert. „Einstellungen" ist dort eine sekundäre Fußaktion, keine Kopfaktion. Der Chevron führt zum Ursprung (Sessions-Liste, nach Session-Ende und bei Deep-Links das Setup), ohne einen History-Eintrag anzulegen; die Zusammenfassung hat keinen Vorwärts-Weg in die Liste.
- **Einstellungen:** Chevron links auf Index und Unterseiten; der Index kehrt zu seinem Ursprung (Setup, Sessions oder Zusammenfassung) zurück.
- **Laufende Session:** kein Chevron und kein Navigationsziel; der Kopf trägt links die Metazeile, die Trefferzahl und rechts „Beenden" als sekundäre Aktion (min. 44 px), getrennt vom Daumenpfad unten.
- **Setup:** Wurzel ohne Chevron und ohne Kopfaktionen. `#open-sessions` und `#open-config` sind 44-px-Fußaktionen unter der primären Aktion; bei 200 % Text bricht „Einstellungen" in eine eigene Zeile statt über den Rand zu laufen.

### Signature Components
- **Status Bar:** die schmalste Fläche des Systems (`Night Turf`, 0.75rem, zentriert, 1px Unterkante) mit vier Zuständen: `ready` in Sight Green („Offline-fähig"), `offline` in Marshal Amber, `pending` in Chalk Dust und `failed` in Marshal Amber („Offline-Modus konnte nicht eingerichtet werden." mit Hinweis und „Erneut versuchen"). Sie ist `role="status"` mit `aria-live="polite"`, wird einmal erzeugt und über Renders und Screen-Wechsel hinweg in-place gepatcht (Text nur bei echter Änderung) und bleibt der einzige dauerhafte Systemhinweis.
- **Target / Input / Confirm Display:** zwei feste Slots im Session-Flow – die kleine Ziel-Zeile (`.target-line`, 1rem, `Ziel <n> <einh>`, nicht in einer Live-Region) über der großen Ist-Zahl (`.input-display`/`.confirm-value`, Versalien-Label `Ist`/`Erkannte Distanz`/`Eingegebene Distanz`, Einheit inline). Beide Slots bleiben in Eingabe und Countdown stehen; kein Zustandswechsel ändert die Bedeutung der großen Zahl. Unter der Zahl liegt der Voice-Status (1rem, `role="status"`, Punkt als zweiter Cue, `Sprache bereit` bei aktivierter, ruhender Aufnahme, keine Zeile bei deaktivierter Sprache) mit reservierter Höhe. Nach einem gespeicherten Schlag steht dort das Urteil (`✓ Innerhalb · 2 yd` / `– 7 yd daneben`) mit `Rückgängig` (≥44 px) bis zum nächsten Schlag – persistent, kein Timer. Die Zahl ist gegen die Viewport-Höhe gedeckelt, das Numpad darf stauchen, die primäre Aktion bleibt über `env(safe-area-inset-bottom)` im Viewport.
- **Keypad:** 3×4-Raster aus `Night Turf`-Tasten mit 12px Radius, 1.5rem/600 Ziffern; `⌫` und `C` als letzte Spalte. Druck färbt die Fläche auf `Rope Line`, nicht auf den Akzent.
- **Session Item:** klickbare Zeile mit Schlägername (600), Metazeile (0.8125rem Flag Shadow) und Schlagzahl rechts; 1px-Rahmen, weil sie auf dem Grund liegt, nicht auf einer Karte.
- **Schlagliste (Session-Zusammenfassung):** eine Verdikt-Liste mit vier Spalten `Ziel · Ist · Ergebnis · Aktion`, ohne Nummernspalte; Metrik der `stats-table` (0.9375rem, Zellen 10×8 px, Haarlinie, gedämpfte 500er-Köpfe), `tabular-nums`. Jede Distanz steht in der aktiven Anzeige-Einheit, Zahl und Einheit in einem nicht brechenden Span (`66 yd`); die Meta-Zeile darunter nennt die Einheit einmal („Entfernungen in Yards“). Die Ergebnis-Zelle trägt die Marke `✓` (Sight Green als Schrift) bzw. `×` (Flag Shadow), den Betrag der Abweichung aus den angezeigten Werten und die Richtung („2 yd zu kurz“); den gleichen Text liefert eine Screenreader-Zeile. Unterhalb von 20 em (320 px oder 200 % Text) wird die Zeile zweizeilig – „Ziel → Ist“ oben, „Ergebnis“ und „Aktion“ unten –, statt zu schrumpfen oder die Einheit abzureißen. Löschen steht nur im Bearbeitungszustand, nie in der Ruhezeile; die Ruhezeile trägt genau eine leise 44-px-Aktion „Bearbeiten“.
- **Voice Button:** sekundärer Button mit Icon + Text; im Aufnahmezustand `Penalty Red` mit pulsierender Deckkraft (1 → 0.7, 1.2s, infinite). Außerhalb der Einstellungen ist der Voice-Status die sichtbare Stimme der Aufnahme: er sitzt im Display-Block, nicht am unteren Rand, und pulsiert nur beim Zuhören (`prefers-reduced-motion: reduce` schaltet die Animation ab). Das ist die einzige Endlos-Animation im System.

## Do's and Don'ts

### Do:
- **Do** jede Ansicht mit genau einer primären Aktion in Flutlicht-Grün abschließen; sie liegt unten und ist voll breit.
- **Do** Zahlen als einzigen Blickfang der Ansicht setzen und sie mit angehängter Einheit zeigen: im Session-Flow in 5rem/700, auf der Setup-Wurzel in derselben Rolle als `clamp(1.75rem, 9.5vw, 3rem)`.
- **Do** Tiefe ausschließlich mit `Peat Night` → `Night Turf` und 1px `Rope Line` bauen.
- **Do** Trefferflächen ≥44px halten, Formularfelder in 1rem schreiben (iOS-Zoom) und `tabular-nums` für laufende Zahlen nutzen.
- **Do** Zustände über Tonstufe, Rahmen oder Deckkraft ändern und `:active` als `scale(0.98)`-Druck beantworten.
- **Do** Tabellen mit `stats-table` auszeichnen (`0.9375rem`, Zellen `10px 8px`, Unterkante pro Zeile) – unbearbeitete Tabellen sind im System nicht vorgesehen.
- **Do** deutsche, knappe Aktionsverben verwenden („Speichern", „Weiter", „Bestätigen", „Korrigieren") – die Beschriftung nennt die Handlung.

### Don't:
- **Don't** einen zweiten Grünbereich auf denselben Bildschirm legen – Erfolg und Handlung teilen sich eine Farbe, aber nie zwei Flächen.
- **Don't** Schatten, Blur, Verläufe oder eine zweite erhöhte Tonstufe einführen, auch nicht für Dialoge oder Hover.
- **Don't** die Akzentfarbe als Textfarbe auf dunkler Fläche nutzen; dafür existiert `Sight Green`.
- **Don't** `#1a1a1a` im App-Inneren verwenden – es gehört Manifest, Icon und Splash.
- **Don't** Grau auf farbige Flächen legen; auf Grün und Rot steht Weiß.
- **Don't** einen Breakpoint oder ein zweites Raster erfinden; die 480px-Spalte ist die Anpassung.
- **Don't** Rahmen und Radius verschachteln oder zusätzliche Eckenrundungen an Icons, Badges und Bildern anbringen.
- **Don't** Zahlen ohne Einheit oder in einer anderen Schrift als `system-ui` setzen.
