# Tasks

## Gruppe 1 — Startfehler klassifizieren und deutsch erklären (P1)

- [x] 1.1 `app/src/main.js`: reine Klassifikationsfunktion `classifyStartError(error)` mit den drei Klassen `storage` (fehlendes/blockiertes IndexedDB, `InvalidStateError`/`UnknownError`/`NotAllowedError`, Meldung nennt `indexedDB`/`IDB`), `quota` (`QuotaExceededError`) und `unknown`; Rückgabe von Ursachenzeile und Handlungszeile mit den Texten aus `specs/app-startup/spec.md`.
- [x] 1.2 `app/src/main.js`: `renderStartError` rendert `h1` „Die App konnte nicht gestartet werden.“, `.boot-error-message` (Ursache), `.boot-error-hint` (Handlung), `<details class="boot-error-details">` mit `<summary>Technische Details</summary>` und dem rohen `error.message` als Textknoten sowie `.boot-error-retry` „Erneut laden“; roher Text darf nicht mehr in `.boot-error-message` stehen.
- [x] 1.3 `app/src/style.css`: `.boot-error-hint`, `.boot-error-details` (12–14 px, gedämpfte Farbe, `overflow-wrap: anywhere`), `.boot-error-retry` bleibt primär und ≥44 px.

## Gruppe 2 — Watchdog als handlungsfähige Fehlerfläche (P1, P2 Safe-Area)

- [x] 2.1 `app/index.html`: statisches Boot-Markup um `#boot-title` (leer/versteckt bis zum Fehlerfall) und `#boot-details` erweitern, sodass `boot.js` ohne Markup-Parsing eine vollständige Fläche aufbauen kann; Ladezustand unverändert („Wird geladen …“, kein Layout-Sprung).
- [x] 2.2 `app/public/boot.js`: `showFailure()` setzt `#boot` auf `boot-failed`, füllt `#boot-title` mit „Die App konnte nicht geladen werden.“, `#boot-text` mit der Basis- oder Eskalations-Ursachenzeile, befüllt `Details` mit „Verbindung: online|offline · Versuch: n“ und zeigt `#boot-retry`; `role="alert"`/`aria-live="assertive"` erst im Fehlerfall.
- [x] 2.3 `app/public/boot.js`: Versuchszähler `wedge.bootReloads` in `sessionStorage` beim Retry-Klick erhöhen (Fehler beim Schreiben ignorieren), bei `wedge:booted` löschen; ab Zähler ≥1 die Eskalationszeile verwenden.
- [x] 2.4 `app/src/style.css`: `:root { --safe-bottom: env(safe-area-inset-bottom, 0px); }`; `.boot-failed` wird `flex: 1`, Spalte, `padding: 24px 16px calc(16px + var(--safe-bottom))`; `#boot-retry` mit `margin-top: auto`; `.boot-error` bekommt dieselbe Unterkante; beide Buttons primär.

## Gruppe 3 — „Wird vorbereitet …“ beenden und Live-Region stabilisieren (P1, P2 aria-live)

- [x] 3.1 `app/src/ui/app.js`: Statusmodell um `failed` erweitern (`getStatusInfo`), Texte „Offline-Modus konnte nicht eingerichtet werden.“ / Hinweis „Die App funktioniert weiter, ist aber nicht offline verfügbar.“ / Aktion „Erneut versuchen“; `--warning`-Ton über `.status-bar.failed`.
- [x] 3.2 `app/src/ui/app.js`: Fehlerpfad der Registrierung (`register().catch`, `ready.catch`) setzt `failed`; 15-s-Frist (`STATUS_PENDING_TIMEOUT_MS`) startet nach dem ersten Render und prüft `getRegistration()`: keine `active`/`installing`/`waiting`-Registrierung → `failed`, sonst Frist erneut ansetzen; aktiver Worker/`controllerchange` → `ready` und Frist löschen.
- [x] 3.3 `app/src/ui/app.js`: `retryOfflineSetup()` setzt auf `pending`, startet die Frist neu und ruft `navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })` erneut auf; Button `.status-bar-retry` in der Statuszeile, Trefferfläche ≥44 px.
- [x] 3.4 `app/src/ui/app.js`: `ensureStatusBar()`/`setStatusText()` erzeugen den Statusknoten genau einmal und schreiben Text nur bei Zustandsänderung; `render()` hängt den bestehenden Knoten wieder ein statt `renderStatus()` neu zu bauen; `updateStatusBar` nutzt denselben Helfer.
- [x] 3.5 `app/src/style.css`: `.status-bar.failed` (Amber-Akzent), `.status-bar-hint` (12 px, `--text`), `.status-bar-retry` (44 px, sekundär), Umbruch bei 320 px ohne horizontalen Scroll.

## Gruppe 4 — Sync-Hinweis ruhig, schließbar und angesagt (P2)

- [x] 4.1 `app/src/sync/syncService.js`: 401-Meldung auf „Sync abgelehnt: Server-URL und Secret prüfen. Daten bleiben lokal.“ ändern (kein `(401)` im Lead); Statuscode nicht in den Anzeigetext aufnehmen.
- [x] 4.2 `app/src/ui/app.js`: Banner-Entscheidung nach Fehlerart (`state.syncError` → `.error-banner.error-banner-sync`, `state.error` → Gefahr-Fläche); Sync-Banner mit `role="alert"`, `#error-banner-retry` „Erneut synchronisieren“ (nur bei konfiguriertem Sync) und `#error-banner-dismiss` „Schließen“ (`aria-label="Hinweis schließen"`).
- [x] 4.3 `app/src/ui/app.js`: `state.dismissedError` merkt die konkret geschlossene Meldung; ein Render mit derselben Meldung hält den bestehenden Banner-Knoten (kein erneutes `role="alert"`), eine neue Meldung ersetzt ihn; „Erneut synchronisieren“ ruft den bestehenden Sync-Trigger, Erfolg räumt `syncError`/`dismissedError` auf.
- [x] 4.4 `app/src/style.css`: `.error-banner` auf `margin: 8px 16px` (16-px-Raster) statt randlos; `.error-banner-sync` mit `background: var(--surface)`, `border: 1px solid var(--warning)`, `color: var(--text)`, Akzent für Aktionen; Gefahr-Fläche unverändert für `state.error`; Aktionen ≥44 px und einzeilig bei 390/320 px.

## Gruppe 5 — Unit-Tests

- [x] 5.1 `app/src/main.test.js`: Klassifikation (fehlendes `indexedDB`, `QuotaExceededError`, unbekannt), Primärtext nie roh, Details enthalten die Meldung als Text, kein Markup, „Erneut laden“ vorhanden.
- [x] 5.2 `app/src/boot.test.js`: Fehlerfläche mit Titel/Ursache/Details, Retry sichtbar, Zähler erhöht und Eskalation ab zweitem Fehlschlag, Zähler bei `wedge:booted` gelöscht, kein Fehler bei bereits gebooteter App.
- [x] 5.3 `app/src/ui/app.test.js`: Status `failed` bei abgelehnter Registrierung, 15-s-Frist mit Fake-Timern (kein Fehler bei `installing`), Retry setzt auf `pending`, Statusknoten bleibt bei erneutem Render identisch und Text wird nur bei Änderung geschrieben; Sync-Banner-Tonalität, Rolle, Dismiss pro Meldung, kein doppeltes Alert bei gleichem Fehler.
- [x] 5.4 `app/src/sync/syncService.test.js` (falls vorhanden) bzw. bestehender Sync-Test: neue 401-Meldung ohne `401` im Text.

## Gruppe 6 — Playwright-Regression

- [x] 6.1 `app/e2e/startup-recovery.spec.js` neu: Startfehler-Klassen (gelöschtes `indexedDB`, `QuotaExceededError`), Details-Disclosure, Watchdog-Fläche und Eskalation, Aktion im unteren Drittel bei 320×568, `--safe-bottom: 34px`-Messung auf beiden Flächen, Status-Fehler bei abgelehnter und hängender Registrierung (`page.clock`), „Wird vorbereitet …“ bei laufender Installation, Retry-Reset.
- [x] 6.2 `app/e2e/startup-recovery.spec.js`: Sync-Hinweis (16-px-Raster, nicht `--danger`, Rolle `alert`, Meldung ohne „401“, Kontrast ≥4.5:1, Schließen, erneutes Erscheinen, „Erneut synchronisieren“ mit genau einem weiteren `POST /api/sync`), Datenfehler bleibt rot, Live-Region-Stabilität (Knotenidentität, `MutationObserver`, genau ein `[role="alert"]`).
- [x] 6.3 `app/e2e/startup.spec.js` anpassen: Watchdog-Szenario prüft Überschrift + Ursachenzeile + Aktion statt der einzelnen Meldung; das Status-Szenario blockiert `sw.js` und erwartet den Fehlerzustand (kein dauerhaftes „Wird vorbereitet …“); die übrigen Szenarien (Boot-Shell, Startfehler als Text, kein Vosk-Request) bleiben erhalten.
- [x] 6.4 `app/e2e/sync.spec.js` anpassen: 401-Szenario erwartet „Sync abgelehnt“, „Secret“ und „Daten bleiben lokal“ und kein „401“ im Banner; die Zusicherungen zu pending/sichtbaren Schlägen bleiben unverändert.
- [x] 6.5 Gate: `cd app && npm run build && npm run test:e2e` grün (0 failures) inklusive `startup-recovery.spec.js`, `startup.spec.js` und `sync.spec.js`.

## Gruppe 7 — Dokumentation und Verifikation

- [x] 7.1 `DESIGN.md`: Fehlerbanner-Zeile präzisieren (Gefahr-Rot nur für Datenrisiken; Sync-Fehler neutral mit Amber-Akzent, 16-px-Raster) und `--safe-bottom` als Pflicht für Aktionsflächen am unteren Rand ergänzen – keine neuen Farbtokens.
- [x] 7.2 `cd app && npm test` grün (Vitest inklusive der neuen Fälle aus Gruppe 5).
- [x] 7.3 `openspec validate startup-failure-recovery --strict` erfolgreich.
- [x] 7.4 Finales Gate: `cd app && npm run build && npm test && npm run test:e2e` – Build exit 0, Vitest grün, E2E 0 failures; geprüfte Specs: `app/e2e/startup-recovery.spec.js`, `app/e2e/startup.spec.js`, `app/e2e/sync.spec.js`, `app/e2e/navigation.spec.js`, `app/e2e/offline.spec.js`.
