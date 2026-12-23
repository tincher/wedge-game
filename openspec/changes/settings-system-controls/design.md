# Design

## Context

Siehe `proposal.md` – Why für die Motivation und die Kritik-Evidenz. Der Change ist Change 2 von 4 und baut auf Change 1 (`settings-responsive-reflow`) auf; die Umsetzung erfolgt sequenziell nach Change 1.

Aktueller Zustand (Belege: `.impeccable/critique/2026-12-21T09-36-03Z__app-src-ui-configview-js.md`, `A/data/run2.json`, `A/data/run3.json`, `B/browser-evidence.json`):

- `body`/`h1` nutzen `var(--sans)`, aber `button`, `input`, `select` erben die Schrift nicht und fallen auf Arial/`line-height: normal` zurück. `.btn` hat keine `min-height`; `.btn-primary` (ohne Rahmen) ist 42 px hoch, `.btn-secondary` (1-px-Rahmen) 44 px.
- Mehrere grüne `.btn-primary` gleichzeitig: Spracheingabe 2× „Herunterladen“, leerer Bag `#empty-add-club` plus Header `#add-club`, Sync/Konto 2–3. Sync/Konto wird bewusst nicht in diesem Change umstrukturiert.
- `.settings-form` hat `gap: 12px`, Labels `margin-bottom: 6px` direkt im Flex-Formular; dadurch liegt das nächste Label nur 12 px unter dem vorherigen Control, aber 18 px über dem eigenen Control.
- `.voice-model-status.is-loading` nutzt `var(--accent)` (#15803d) als Text auf `#1f2937` = 2,93:1. `<progress>` und ungecheckte Checkboxen rendern mit heller Plattform-Optik, weil `color-scheme` fehlt. `.toggle-row input[type='checkbox']` ist eine native 48×28-Checkbox mit `accent-color`.
- Ein eigener `:focus-visible`-Stil existiert nur für `.privacy-link` und `.segment`; andere Controls zeigen den Browser-Default (Chromium `rgb(16,16,16) auto 1px`).
- Nach einem Modell-Download-Fehler ruft `handleDownloadVoiceModel` `setError()` + `render()` auf; die View wird neu aufgebaut, der Fokus fällt auf `BODY`, das rote `role="alert"`-Banner steht oben.
- Bestehende E2E-/Unit-Tests hängen teils an `#add-club` im leeren Bag (`addClub`-Helper, `clubs.spec.js`, `settings-saves.spec.js`) und an `page.check('#settings-voice-enabled')`/`#settings-sync-enabled`; `signin-code.spec.js` erwartet `#auth-passkey-signin` als `btn-primary`.

## Goals / Non-Goals

**Goals:**

- Globale Control-Grundlagen im Bestandssystem: eine Schriftfamilie, `line-height: 1.4`, ≥44 px Trefferfläche, eigener Sight-Green-Fokusring für Settings-Controls.
- Genau eine grüne Primäraktion pro Nicht-Sync-Ansicht, wo dies ohne Sync-Umbau möglich ist: Voice-Downloads sekundär, leerer Bag mit genau einer Aktion.
- Label-Control-Zugehörigkeit über `.field` (6 px) mit 16–20 px Feldabstand auf Einheit/Schwelle und Sync (inkl. Konto-Felder).
- Dunkle, lesbare Lade-/Fortschrittsdarstellung und ein echtes Design-System-Switch-Control (`role="switch"`, `aria-checked`, 44-px-Zeile, Fokus sichtbar) mit dokumentierter DESIGN.md-Aktualisierung.
- Fokus nach Spracheingabe-Download-Fehler auf dem `role="alert"`-Banner statt `BODY`.
- Playwright-Nachweis über `app/e2e/settings-controls.spec.js`; bestehende Specs bleiben grün und werden nur dort angepasst, wo sich der Empty-State-CTA ändert.

**Non-Goals:**

- Kein Reflow-Umbau für 320 px/200 % Text (Change 1 `settings-responsive-reflow`).
- Keine strukturelle Ein-Primär-Aktion, keine Progressive Disclosure, keine Änderung an Sticky-Save-Leiste oder Sync-Fehlerbanner-Struktur auf Sync/Konto (Change 3 `settings-sync-disclosure`; Change 2 liefert dort nur globale Control-Styles und Barrierefreiheit).
- Keine Copy-/Jargon-/Fehlersprachen-Änderung (Change 4 `settings-copy-and-spec`); Fehlertexte bleiben englische `errors.json`-Texte.
- Keine Modell-Empfehlung, kein gemeinsamer „Modelle laden“-Schritt, keine Datenmodell-, Sync-, Export- oder Schwellen-Semantikänderung.
- Keine neuen Farb-, Radius- oder Schatten-Tokens; keine Schatten/Verläufe.

## Decisions

### 1. Control-Typografie und Mindesthöhe global in `style.css`

- `button, input, select, textarea { font-family: inherit; line-height: 1.4; }` in `app/src/style.css`.
- `.btn { min-height: 44px; font-family: inherit; line-height: 1.4; border: 1px solid transparent; }`; `.btn-secondary` setzt `border-color: var(--border)`, `.btn-danger` behält die transparente Rahmenbox (rote Fläche), `.btn-primary` bleibt sichtbar rahmenlos. Der transparente 1-px-Rahmen auf der Basis lässt Primär-, Sekundär- und Danger-Buttons dieselbe Boxhöhe behalten (Linienhöhe 1.4 + 12/12 Padding + 2 px Rahmen = 48,4 px, mindestens 44 px), ohne den Primärbutton sichtbar zu rahmen. `.btn-small` bekommt ebenfalls `min-height: 44px` (Trefferfläche), auch wenn Padding/ Schriftgröße klein bleiben.
- Inputs/Selects/Textareas erhalten `min-height: 44px` (Padding 12 px + 16 px × 1.4 ≈ 46,4 px, bereits erfüllt; explizit absichern).
- Fokus: `button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible { outline: 2px solid var(--accent-text); outline-offset: 2px; }` (bestehende `.privacy-link:focus-visible`/`.segment`-Regeln bleiben kompatibel). Für Text-Inputs kann `outline-offset: 1px` wie im Sidecar-Beispiel genutzt werden, sofern der 2-px-Sight-Green-Rahmen erhalten bleibt; E2E prüft Farbe/Breite/Offset toleranzarm.
- **Alternativen:** Nur Settings-Selektoren überschreiben (mehr Spezifität, aber Design-System-Regel gilt app-weit; globale Regel ist einfacher und konsistent). `.btn-primary` mit sichtbarem Rahmen (widerspricht „Primary ohne Rahmen“ in DESIGN.md).

### 2. Eine grüne Primäraktion (Scope-Grenze)

- `configVoiceView.js`: Download-Button von `btn btn-primary` auf `btn btn-secondary` umstellen; Löschen bleibt `btn-secondary`. Damit hat die Voice-Ansicht mit zwei nicht geladenen Modellen null `.btn-primary`; beide Downloads sind gleichrangig, keine Empfehlung.
- `configBagView.js`: Im Leerzustand nur der Empty-State-CTA `#empty-add-club` (`btn btn-primary`, ≥44 px), Header-`#add-club` wird nur bei nicht-leerer Liste gerendert (dann `btn btn-secondary`). Der Empty-State-CTA öffnet weiterhin das Formular (`openAdd`). `club-configuration` verlangt Explanation + CTA, daher bleibt der CTA und nicht der Header-Button.
- **Alternativen:** Header-Button behalten und Empty-CTA entfernen (widerspricht `club-configuration` Empty-State-CTA und `bag-screen.spec.js`). Beide behalten und einen sekundär machen (bleibt doppeltes identisches Label; Kritik nennt genau das).
- **Grenze:** `configSyncView.js`/`configSyncAccountView.js` werden nicht auf eine Primäraktion/Disclosure umgebaut. `#save-sync` bleibt `btn-primary`, Passkey-Anmeldung bleibt `btn-primary`, weil Change 3 die Struktur neu ordnet; `signin-code.spec.js` bleibt unverändert grün. Change 2 liefert dort nur Schrift, 44 px, Fokus, Feldgruppierung und Switch-Styling.

### 3. Formulargruppierung über `.field`

- Neuer Wrapper `<div class="field">` um Label + Control (+ zugehörigen Fehler/Hinweis) in `configUnitView.js` (Einheit, Sprache + Hinweis, Modus, Toleranz + Fehler + Hinweis) und in `configSyncView.js` (Server-URL, Speichermodus, Aufbewahrungsfrist + Fehler) sowie in `configSyncAccountView.js` (Secret, E-Mail, Code). Die `for`/`id`-Verknüpfung bleibt unverändert, damit Draft-Erfassung/-Wiederherstellung über IDs weiter funktioniert.
- CSS: `.field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }`, `.field > label { margin-bottom: 0; }`; `.settings-form { gap: 16px; }` (der bisherige 12-px-Rhythmus wird für Felder auf 16 px angehoben, innerhalb des Bereichs 16–20 px); `.sync-credentials { display: flex; flex-direction: column; gap: 16px; }`; `.toggle-row` behält `min-height: 44px` und `margin-bottom: 0`.
- **Alternativen:** Nur `row-gap`/Label-Margin ändern ohne Wrapper (schwer, Fehler/Hinweise dem richtigen Feld zuzuordnen und in `refreshCredentialSection` konsistent zu halten). `.field` macht die Zugehörigkeit explizit und testbar.

### 4. Switches als Design-System-Control

- Native `<input type="checkbox" role="switch" aria-checked="…">` bleibt das fokussierbare, klickbare Element (IDs `#settings-voice-enabled`, `#settings-sync-enabled` bleiben; `page.check()` und Draft-/`refreshSwitchStates`-Logik funktionieren weiter). CSS in `app/src/style.css`: `appearance: none`, 48×28 px, `border-radius: 10px` (bestehendes `control`-Token), unchecked `Night Turf` mit 1-px-`Rope Line`-Rahmen, checked `Floodlit Green` (Akzent, wie bisher `accent-color`) ohne Schatten/Verlauf; Thumb 20×20 px über `::before`, checked verschoben, weiß auf Grün; `transition` nur Farbe/Transform entsprechend bestehender Motion-Regel (Druck nicht nötig, reduzierte Bewegung respektieren). Fokusring auf dem Input via globaler `:focus-visible`-Regel (2 px Sight Green, Offset 2 px). Die ganze `<label class="toggle-row">` bleibt ≥44 px hoch und klickbar.
- Bestehende Logik synchronisiert `aria-checked` in `configVoiceView.js`, `configSyncView.js` (`refreshSyncDirtyState`) und `refreshSwitchStates` unverändert.
- DESIGN.md wird an der Native-Controls-Stelle aktualisiert: Plattform-Checkbox-Ausnahme entfällt, Switch-Komponente (Track/Thumb, checked Floodlit Green, 44-px-Zeile, Fokus) dokumentiert; `.impeccable/design.json` erhält den passenden Switch-/Focus-/Button-Style. Keine neuen Tokens.
- **Alternativen:** Verstecktes Input + Sibling-Span (aufwendigeres Markup, `aria-checked`/`page.check`-Risiko, zusätzliche DOM-Knoten in Tests). Reine Plattform-Checkbox mit `color-scheme: dark` (Kritik und DESIGN.md-Aktualisierung verlangen echten System-Switch).

### 5. Ladezustand, Fortschritt und Farbschema

- `.voice-model-status.is-loading { color: var(--accent-text); }` (Sight Green #4ade80, auf `--surface` #1f2937 ≈ 8,4:1 ≥ 4,5:1). Kein neues Token.
- `:root { color-scheme: dark; }` und `<meta name="color-scheme" content="dark">` in `app/index.html` (vor den Stylesheets/Meta-Tags; kein CSP-Konflikt).
- `<progress class="voice-model-progress">`: `accent-color: var(--accent-text); color-scheme: dark;` plus Vendor-Pseudoelemente für dunklen Track (`var(--border)`) und Sight-Green-Füllung (`var(--accent-text)`) (`::-webkit-progress-bar`, `::-webkit-progress-value`, `::-moz-progress-bar`), damit kein helles Blau/Weiß erscheint; die textuelle Prozentzeile bleibt erhalten. Die bestehende 96-px-Breite bleibt, keine Layoutänderung.
- **Alternativen:** Custom-Div-Balken (zusätzliches ARIA und neue Radius-Entscheidung nötig; native `<progress>` mit `color-scheme`/`accent-color` reicht und bleibt semantisch).

### 6. Fokus nach Modell-Download-Fehler

- `appErrorBanner.js`: Das Gefahr-Banner (`role="alert"`) erhält `tabindex="-1"`, damit es programmatisch fokussierbar ist; die `role="alert"`-Ankündigung bleibt.
- `appConfigScreen.js`: Im `catch` von `handleDownloadVoiceModel` nach `setError(...)` + `render()` das neu gerenderte Banner im `container` fokussieren (`const banner = container.querySelector?.('.error-banner'); banner?.focus?.()` mit `preventScroll`-Fallback bzw. `scrollIntoView({ block: 'nearest' })`), ohne die englische Fehlermeldung aus `errors.json` zu ändern. Der Fokus fällt damit nicht mehr auf `BODY`; der Row-Zustand zeigt nach dem Re-Render wieder „Nicht geladen“ + sekundären Download-Button.
- **Alternativen:** Fehler nur per Live-Region ansagen ohne Fokus (Kritik/Scope verlangt Fokus nicht auf `BODY`, Meldung fokussiert/angekündigt). Fokus auf das Modell-Row-Button (ließe die Fehlermeldung oben ungehört/ungesehen).

### 7. Tests und DESIGN.md-Sidecar

- Unit-Tests in `app/src/ui/configView.test.js` und `configSyncAccountView.test.js` prüfen die Markup-Verträge (`.field`-Wrapper, Voice-Download `btn-secondary`, Empty-Bag genau eine Aktion, Switch `role="switch"`/`aria-checked`); `app/src/ui/app.test.js` prüft das fokussierte `role="alert"`-Banner bei Download-Fehler.
- Neue E2E-Spec `app/e2e/settings-controls.spec.js` nutzt `app/e2e/helpers/settings.js` (`openSettings`, `openBag`, `openUnit`, `openVoice`, `openData`, `openSync`, `readSettings`) und `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `VOICE_MODEL_KEYS`); für den Ladezustand wird wie in `settings-model-download.spec.js` ein stalled Model-Stream per `page.route`/`addInitScript` genutzt, für den Fehlerfall der `{ fail: true }`-Download-Plan des Voice-Mocks.
- `app/e2e/helpers/settings.js` `addClub` klickt im leeren Bag `#empty-add-club`, sonst `#add-club`; `clubs.spec.js`/`settings-saves.spec.js` werden analog angepasst, ohne Assertions zu entfernen.
- `DESIGN.md` wird nur an den tatsächlich geänderten Control-Regeln angepasst (Buttons: Schrift/Mindesthöhe/kein sichtbarer Primärrahmen; Inputs/Fields: Schrift, 44 px, `.field` 6 px/16 px; Native Controls → Switch; Fokus-/Status-/Progress-Regeln mit Sight Green/`color-scheme: dark`); `.impeccable/design.json` als Sidecar angleichen.

## Risks / Trade-offs

- [Globale `color-scheme: dark` ändert native Select-/Input-/Scrollbar-Darstellung in Chromium/Safari] → Gewollt (dunkle System-Optik); Playwright prüft nur dunkles Schema/Accent und Kontrast, Screens/Spacing bleiben unverändert; keine Layout-Assertions betroffen.
- [`appearance: none`-Switch könnte `page.check()` oder `aria-checked`-Tests brechen] → Input bleibt sichtbar 48×28 px mit derselben ID; `refreshSwitchStates` und Change-Listener bleiben; Unit- und E2E-Tests decken `getByRole('switch')`, `aria-checked` und `check()` ab.
- [`.field`-Wrapper ändert DOM-Struktur und könnte Draft-/Unit-Tests mit direkten Kindselektoren brechen] → Alle Selektoren auf IDs umgestellt prüfen; `configDraft`/`settingsDraftStorage` arbeiten über IDs; Unit-Tests werden angepasst, E2E-Draft-Specs (`settings-saves`, `settings-reload-drafts`) laufen als Gate.
- [Voice-Download sekundär und Empty-Bag-Header entfernt brechen bestehende Specs] → `settings.js`-Helper und `clubs.spec.js`/`settings-saves.spec.js` gezielt anpassen; Assertions bleiben inhaltlich gleich; `bag-screen.spec.js` testet bereits den Empty-CIA-Pfad und bleibt grün.
- [`signin-code.spec.js` erwartet weiterhin `#auth-passkey-signin` als `btn-primary`] → Sync/Konto-Struktur bleibt bewusst unangetastet (Change 3); nur globale Styles/44 px/Fokus/Feldgruppierung wirken.
- [Fokus auf `role="alert"`-Banner kann bei Screenreadern zusammen mit der Alert-Ansage doppelt wirken] → Gewollt für die geforderte Fokuswiederherstellung; `role="alert"` bleibt für die Ansage, Fokus macht die Meldung auch für Tastatur-/Zoom-Nutzer sichtbar.
- [Visuelle Abweichungen durch globale Button-Mindesthöhe 44 px/48 px in anderen Ansichten] → Entspricht DESIGN.md (Trefferflächen ≥44 px, ein Radius, ein Fokus); bestehende Layout-Specs (`setup-card`, `summary-payoff`, `settings-index`) prüfen Höhen nur nach unten und bleiben grün.

## Migration Plan

- Keine Datenmigration; rein visuelle/DOM-strukturelle Änderung mit identischen IDs, Speicherständen und Draft-Mechanismen.
- Rollback ist ein Revert der CSS-/View-/Helper- und Teständerungen; keine persistenten Daten betroffen.
- Umsetzungsreihenfolge: Control-Grundlagen + DESIGN.md/Sidecar → Formulargruppierung → Primäraktionen Voice/Bag + Spec-Anpassung → Switch → Laden/Progress/`color-scheme` → Fehlerfokus → E2E-/Unit-Tests und Gates. Nach Merge/Handover Branch pushen und auf dem Testgerät `npm install && npm run dev` bzw. `npm run test:e2e`.

## Open Questions

Keine offenen Fragen; der Scope und die Abgrenzung zu Change 1, 3 und 4 sind durch den Auftrag festgelegt.
