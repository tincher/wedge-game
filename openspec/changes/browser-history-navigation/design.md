# Design

## Context

`app/src/ui/app.js` hält den sichtbaren Screen in `state.view` (`'setup' | 'config' | 'session' | 'stats' | 'sessions'`) und die Einstellungs-Unterseite in `state.configScreen` (`'index' | 'clubs' | 'unit' | 'voice' | 'data' | 'sync'`). Alle Screens werden aus diesen Feldern gerendert; die URL bleibt unverändert. Es gibt keine History-API, keinen Hash und keinen `popstate`-Handler. Die App ist eine offline-first PWA: `vite-plugin-pwa` precacht `/` (plus Assets und Vosk-Modell) und beantwortet Navigationen offline aus dem Cache.

## Goals / Non-Goals

**Goals:**
- Jeder Top-Level- und Einstellungs-Screen ist über eine lesbare URL adressierbar.
- Browser Back/Forward verhalten sich wie in einer normalen Multi-Page-App; Back auf dem ersten Screen verlässt die App.
- Reload und geteilte Deep-Links stellen den Screen her, auch offline; eine laufende Session wird fortgesetzt.
- Bestehende In-App-Zurück-Buttons legen keine doppelten Einträge an; Entwürfe überleben Navigationen wie bisher.
- Keine sichtbaren Änderungen, kein Framework, keine neue Abhängigkeit.

**Non-Goals:**
- Echte Pfad-Routen (`/sessions`) ohne Hash. Sie bräuchten einen SPA-Fallback im Caddy/Server und würden den Offline-Precache-Pfad verändern.
- Ein generischer Navigations-Stack, verschachtelte Routen oder URL-Parameter für Filter/Scrollposition.
- Änderungen an View-Markup, Styles, Session-/Sync-/Export-Semantik.
- Wiederherstellung der exakten laufenden Ziel-Distanz nach einem Reload (sie wird nicht persistiert; siehe Entscheidung 6).

## Decisions

### 1. Hash-Routing statt Pfad-Routing

Die Route steht im Fragment (`#/sessions`). *Grund:* Ein Fragment wird nie an den Server geschickt. `/` bleibt die einzige Navigation, die der Service Worker precacht; Deep-Links und Reloads funktionieren offline ohne neue Precache-Einträge oder Server-Rewrites. Pfad-Routen würden im Deployment (`Caddy`, `vite preview`, iOS-Home-Screen) einen Fallback auf `index.html` für jeden Pfad verlangen und damit die offline precachte Shell-Logik berühren. *Alternative:* History-API mit echten Pfaden – verworfen (Server-/Precache-Risiko, kein Nutzen für eine installierte PWA).

### 2. URL-Schema

| Screen | Route |
| --- | --- |
| Setup / Onboarding | `/` (kein Fragment) |
| Laufende Session | `#/session/<sessionId>` |
| Session-Zusammenfassung | `#/statistik/<sessionId>` |
| Sessions-Liste | `#/sessions` |
| Einstellungen (Index) | `#/einstellungen` |
| Schläger | `#/einstellungen/schlaeger` |
| Einheit und Schwelle | `#/einstellungen/einheit` |
| Spracheingabe | `#/einstellungen/sprache` |
| Daten | `#/einstellungen/daten` |
| Sync | `#/einstellungen/sync` |

Deutsche, kleingeschriebene Segmente entsprechen den sichtbaren Überschriften (`lang="de"`). Setup bleibt ohne Fragment, damit die Start-URL exakt die precachte `/` ist. `#/statistik` ohne ID wird beim Parsen akzeptiert (In-Memory-Fall), aber immer mit ID erzeugt. Unbekannte Routen werden kanonisch auf `/` ersetzt.

### 3. Ein Router-Modul kapselt Parsen, Formatieren und History

`app/src/ui/router.js` exportiert `parseHash`, `formatRoute` und `createRouter`. Der Router kennt keine App-Zustände: Er liest `location.hash`, schreibt über `history.pushState`/`replaceState` und meldet jede anzuwendende Route über `onRoute(route, meta)`.

- **Push vs. Replace:** Normale Screen-Wechsel pushen genau einen Eintrag. `replace` wird nur benutzt, wenn ein Screen keinen eigenen Verlaufseintrag verdient: Kanonisierung beim Start, Deep-Link-Fallback der In-App-Zurück-Buttons und Session-Ende (die Session-URL wird durch die Statistik-URL ersetzt, damit Back nicht in eine beendete Session führt).
- **Kein Schreiben ohne Änderung:** Ist die Ziel-Route bereits die aktuelle, passiert nichts (kein Eintrag, kein Render). In-Place-Renders (`render()` für Sync-Status, Countdown, Undo) rufen den Router nie auf.
- **Ein Listener:** `popstate` (und `hashchange` als Fallback für manuell editierte Fragmente) liest Route und History-Index. `pushState`/`replaceState` feuern selbst kein `popstate`; damit entstehen keine Doppel-Renders.
- **Index-Marke:** Jeder Eintrag trägt `{ wedgeIndex }` im History-State. Der Router hält einen Stack der von ihm erzeugten Routen. So weiß er, ob es einen internen Vorgänger gibt (`index > 0`) oder ob ein Deep-Link vorliegt (`index === 0`).

### 4. In-App-Zurück: sofort anwenden, dann einen Eintrag zurück

`router.back(fallbackRoute)` liest die vorherige Route aus dem eigenen Stack, wendet sie **sofort** an (der Nutzer sieht den Screenwechsel synchron, wie heute) und ruft danach `history.back()`. Den daraus folgenden `popstate` erkennt der Router am erwarteten Index+Hash und überspringt den erneuten Aufruf von `onRoute`. So entsteht kein doppelter Eintrag und kein doppelter Render.

Bei `index === 0` (Deep-Link, z. B. direkt `#/einstellungen/sync`) gibt es keinen internen Vorgänger: Der Router **ersetzt** den aktuellen Eintrag durch das Fallback-Ziel (Einstellungs-Unterseite → Index, Index → Ursprung aus `configBackTarget`, Sessions → Setup). Danach verlässt Back die App, statt den Nutzer in der App zu halten.

*Alternative:* Nur `history.back()` und auf `popstate` warten – verworfen, weil die bestehenden Helfer (`startSession`/`gotoSettingsIndex` in `app/e2e/helpers/`) nach dem Klick synchron die Sichtbarkeit prüfen und sonst mehrfach zurückklicken.

### 5. `app.js` wendet Routen an, statt `state.view` direkt zu setzen

`applyRoute(route)` ist die einzige Stelle, die `state.view`, `state.configScreen` und `state.machine` aus der URL ableitet. Sie lädt die nötigen Daten (Pending-Zähler beim Betreten der Einstellungen, Sessions-Liste, Session + Schläge aus IndexedDB) und rendert danach. Aufrufe werden über eine Promise-Kette serialisiert, damit ein schneller Back/Forward-Wechsel nicht von einem älteren, langsameren Ladevorgang überschrieben wird. Fokus auf die neue Überschrift bleibt für Nicht-Initial-Navigationen erhalten (`focusViewHeading`).

### 6. Deep-Link-/Reload-Wiederherstellung

- **Einstellungen/Sessions:** Daten kommen aus IndexedDB; kein Netzwerk nötig. Der sessionStorage-Entwurf wird wie bisher beim Start in `state.configDraft` gesät und vom Render restauriert.
- **Statistik:** Die URL trägt die Session-ID. Fehlt die Session im Speicher, wird sie per `getSession` + `getShotsBySession` geladen und die Maschine in `session-ended` gesetzt. Eine unbekannte ID leitet per Replace auf `/` um.
- **Session:** Die URL trägt die Session-ID. Ist die Session beendet, wird per Replace auf `#/statistik/<id>` umgeleitet. Ist sie offen, wird sie fortgesetzt: Schläge laden, Maschine mit `startSession` + `beginInput` aufbauen und – bei aktivierter Sprache – das Zuhören starten. Die zuletzt angesagte Ziel-Distanz wird nicht persistiert; nach dem Reload wird ein neues Ziel aus dem Session-Bereich gezogen (kein stilles Beenden der Session). Die Ansage unterbleibt, weil ein Reload keine Nutzergeste ist.
- Beim Verlassen der Session-Ansicht (Browser-Zurück oder Navigation) werden Countdown und Mikrofon gestoppt; Forward/Deep-Link startet das Zuhören wieder.

### 7. Entwürfe

`applyRoute` verwirft den Einstellungs-Entwurf genau dann, wenn die vorherige Ansicht `config` war und die neue es nicht ist – unabhängig davon, ob der Wechsel per In-App-Zurück oder Browser-Zurück kam. Wechsel innerhalb der Einstellungen (Index ↔ Unterseite) behalten den Entwurf. Das entspricht dem heutigen Verhalten von `dropConfigDraft` und lässt `settingsDraftStorage.js` unverändert.

### 8. Keine neue Abhängigkeit

Parsen und History-Management sind wenige Dutzend Zeilen Vanilla-JS. Eine Routing-Bibliothek wäre eine neue Abhängigkeit ohne Nutzen für sechs Routen und würde dem Framework-freien App-Grundsatz widersprechen.

## Risks / Trade-offs

- **Sofort angewendetes In-App-Zurück:** Zwischen dem sofortigen Render und dem `popstate` liegt ein Task. Klickt jemand in diesem Fenster erneut, kann der Verlauf kurzzeitig doppelt zurückspringen. Der Router überspringt den erwarteten Pop anhand von Index+Hash; die Race ist praktisch nicht erreichbar (Playwright-Klicks dauern länger als der Pop-Task) und wird im Router-Unit-Test abgedeckt.
- **Session-Resume mit neuem Ziel:** Nach einem Reload mitten in einer Session ist die vorherige Ziel-Distanz weg (nicht persistiert). Ein neues Ziel ist die ehrlichste Variante; die Session wird nicht stillschweigend beendet.
- **Session-Ende ersetzt den Eintrag:** Back führt von der Statistik zum Screen vor der Session, nicht in die beendete Session. Das verhindert eine tote Session-Ansicht und entspricht dem Muster „Formular → Ergebnis“.
- **Bestehende E2E-Helfer:** Sie prüfen Sichtbarkeit nach Klicks; durch das sofortige Anwenden bleiben sie unverändert gültig. Die volle Suite ist das Regressionsnetz.
