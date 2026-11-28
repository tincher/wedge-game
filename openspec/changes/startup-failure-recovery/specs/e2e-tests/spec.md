# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E-Suite deckt Startfehler-Klassen, Watchdog und Statuserholung ab

Die Playwright-Spec `app/e2e/startup-recovery.spec.js` SHALL die drei Startfehler-Klassen, die vollflächige Watchdog-Fehlerfläche samt Eskalation und Safe-Area, den zeitlich begrenzten Vorbereitungsstatus sowie dessen Wiederholung am gebauten Bundle prüfen. Die Spec arbeitet ohne Mikrofon, TTS oder ASR-Modell: Sie blockiert gezielt das App-Bundle (`**/assets/*.js`), `window.indexedDB`, die Service-Worker-Registrierung (`**/sw.js`) oder verzögert Antworten; die Voice-Mocks aus `app/e2e/helpers/voiceMocks.js` werden nicht benötigt. Für den Sync-Hinweis nutzt die Spec die Helfer `openSettings`, `openSync` und `readSettings` aus `app/e2e/helpers/settings.js` und konfiguriert Sync wie in `app/e2e/sync.spec.js`. `page.clock` (install + `fastForward`) macht Watchdog- und Status-Fristen deterministisch. Die bestehende `app/e2e/startup.spec.js` SHALL auf die neue Anatomie angepasst werden (Überschrift plus Ursachenzeile statt einer einzelnen `#boot-text`-Meldung, Fehlerzustand statt dauerhaftem „Wird vorbereitet …“ bei blockierter Registrierung), ohne ihre bisherigen Zusicherungen abzuschwächen.

#### Scenario: Startfehler nennt die Speicherklasse auf Deutsch

- **WHEN** die Spec `window.indexedDB` vor dem Laden entfernt und `/` öffnet
- **THEN** zeigt `section.boot-error` die Überschrift „Die App konnte nicht gestartet werden.“, die Ursachenzeile „Der Speicher der App ist nicht verfügbar.“, die Handlungszeile „Schließe den Privatmodus oder gib Speicher frei und lade die App neu.“ und „Erneut laden“; „Technische Details“ ist geschlossen und die sichtbare Ursachenzeile enthält keinen englischen Engine-Text

#### Scenario: Voller Speicher wird als solcher benannt

- **WHEN** die Spec `indexedDB.open` mit einem `QuotaExceededError` scheitern lässt
- **THEN** zeigt die Fehlerfläche „Der Gerätespeicher ist voll.“ und „Gib Speicher frei und lade die App neu.“

#### Scenario: Watchdog zeigt eine Fläche mit Details

- **WHEN** die Spec das App-Bundle abbricht, `page.clock` installiert und 10 100 ms vorspult
- **THEN** hat `#boot` die Klasse `boot-failed`, zeigt die Überschrift „Die App konnte nicht geladen werden.“, die Ursachenzeile, ein `details` mit „Details“, und `#boot-retry` ist sichtbar; „Wird geladen …“ ist nicht mehr zu sehen

#### Scenario: Watchdog-Aktion liegt bei 320 px im unteren Drittel

- **WHEN** die Spec die Watchdog-Fläche bei 320×568 rendert
- **THEN** ist `#boot-retry` vollständig im Viewport und seine Oberkante liegt unterhalb von 378 px

#### Scenario: Zweiter Fehlschlag eskaliert

- **WHEN** die Watchdog-Fläche erscheint, die Spec „Erneut laden“ klickt, die App erneut nicht rendert und die Frist erneut abläuft
- **THEN** lautet die Ursachenzeile „Auch nach dem Neuladen wurde die App nicht geladen. Öffne sie mit Internetverbindung, damit sie sich speichern kann, und lade danach neu.“, und `sessionStorage` enthält die erhöhte Versuchszahl

#### Scenario: Erfolgreicher Start löscht den Versuchszähler

- **WHEN** die Spec die Versuchszahl vor dem Laden setzt und die App normal startet
- **THEN** ist der `sessionStorage`-Eintrag entfernt

#### Scenario: Safe-Area hält beide Aktionen frei

- **WHEN** die Spec `--safe-bottom: 34px` setzt und die Watchdog- sowie die Startfehler-Fläche bei 390×844 vermisst
- **THEN** endet `#boot-retry` bzw. `.boot-error-retry` jeweils mindestens 50 px über der Viewport-Unterkante

#### Scenario: Abgelehnte Registrierung beendet „Wird vorbereitet …“

- **WHEN** die Spec `**/sw.js` abbricht und `/` öffnet
- **THEN** zeigt `.status-bar.failed` „Offline-Modus konnte nicht eingerichtet werden.“, den Hinweis „Die App funktioniert weiter, ist aber nicht offline verfügbar.“ und den Button „Erneut versuchen“

#### Scenario: Hängende Registrierung endet nach 15 s

- **WHEN** die Spec die `sw.js`-Antwort hängen lässt, `page.clock` installiert und 15 100 ms vorspult
- **THEN** wechselt die Statuszeile in den Fehlerzustand

#### Scenario: Laufende Installation bleibt in Vorbereitung

- **WHEN** die Spec nach dem Laden eine installierende Registrierung meldet und 15 100 ms vorspult
- **THEN** zeigt die Statuszeile weiterhin „Wird vorbereitet …“ und keine Fehlerklasse

#### Scenario: Wiederholen setzt den Status zurück

- **WHEN** die Spec im Fehlerzustand „Erneut versuchen“ klickt und die zweite `sw.js`-Antwort hängen lässt
- **THEN** zeigt die Statuszeile wieder „Wird vorbereitet …“, und es wurde ein weiterer `sw.js`-Request gestartet

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `startup-recovery.spec.js` und der angepassten `startup.spec.js`

### Requirement: E2E-Suite deckt den ruhigen Sync-Hinweis ab

Die Playwright-Spec `app/e2e/startup-recovery.spec.js` SHALL den Sync-Fehlerbanner am gebauten Bundle prüfen: Raster statt randlos, neutrale Fläche mit Amber-Akzent statt Gefahr-Rot, `role="alert"`, deutsche Meldung ohne HTTP-Code, Schließen und „Erneut synchronisieren“. Die Spec mockt `/api/health` und `/api/sync` per `page.route` wie `app/e2e/sync.spec.js` und nutzt `openSettings`, `openSync` und `readSettings` aus `app/e2e/helpers/settings.js`, um Sync zu konfigurieren. Die 401-Copy-Assertion in `app/e2e/sync.spec.js` SHALL auf die neue Meldung umgestellt werden (weiterhin „Sync abgelehnt“, „Secret“ und „Daten bleiben lokal“, zusätzlich kein „401“ im Meldungstext), ohne die Datenzusicherungen zu ändern.

#### Scenario: Hinweis sitzt im Raster und ist nicht rot

- **WHEN** Sync konfiguriert ist, `/api/sync` mit 401 antwortet und eine Session beendet wird
- **THEN** liegt `.error-banner-sync` mindestens 16 px vom linken und rechten Viewport-Rand entfernt, und seine berechnete Hintergrundfarbe ist nicht `--danger`

#### Scenario: Meldung führt mit der Handlung

- **WHEN** der Sync-Hinweis erscheint
- **THEN** lautet sein Text „Sync abgelehnt: Server-URL und Secret prüfen. Daten bleiben lokal.“ und enthält weder „401“ noch eine englische Fehlermeldung

#### Scenario: Kontrast des Hinweises erreicht AA

- **WHEN** die Spec Vordergrund- und Hintergrundfarbe des Sync-Hinweises berechnet
- **THEN** beträgt das Kontrastverhältnis mindestens 4.5:1

#### Scenario: Schließen entfernt nur den Hinweis

- **WHEN** die Spec „Schließen“ klickt
- **THEN** ist `.error-banner-sync` nicht mehr im DOM, das Setup bleibt sichtbar und die Schläge bleiben unverändert gespeichert

#### Scenario: Erneut synchronisieren sendet einen weiteren Sync

- **WHEN** die Spec „Erneut synchronisieren“ klickt
- **THEN** geht genau ein weiterer `POST /api/sync` mit `Authorization: Bearer <secret>` an den Server

#### Scenario: Neuer Fehler erscheint nach dem Schließen

- **WHEN** der Hinweis geschlossen wurde und ein weiterer Sync mit 401 ablehnt
- **THEN** erscheint `.error-banner-sync` erneut mit derselben Meldung

#### Scenario: Datenfehler bleibt rot

- **WHEN** ein Daten-/Ladefehler (kein Sync-Fehler) als Banner erscheint
- **THEN** verwendet der Banner weiterhin die Gefahr-Hintergrundfarbe und nicht die Sync-Gestaltung

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `startup-recovery.spec.js`, `sync.spec.js` und `startup.spec.js`

### Requirement: E2E-Suite beweist stabile Live-Regionen

Die Playwright-Spec `app/e2e/startup-recovery.spec.js` SHALL nachweisen, dass Statuszeile und Fehlerbanner bei Renders und Navigation ohne Zustandsänderung nicht neu aufgebaut werden. Sie vergleicht die Knotenidentität über einen Screen-Wechsel (Setup → Einstellungen → Setup) und beobachtet den Textknoten der Statuszeile mit einem `MutationObserver`; für den Banner zählt sie die `[role="alert"]`-Knoten nach einem unrelated Render. Die Spec setzt den Viewport auf 390×844 und nutzt `openSettings` aus `app/e2e/helpers/settings.js`.

#### Scenario: Statuszeile bleibt derselbe Knoten

- **WHEN** die Spec den `.status-bar`-Knoten vor der Navigation merkt, die Einstellungen öffnet und zurückkehrt
- **THEN** ist `document.querySelector('.status-bar')` derselbe Knoten

#### Scenario: Unveränderter Status löst keine Textänderung aus

- **WHEN** die Statuszeile „Offline-fähig“ zeigt und die Spec einen Screen-Wechsel ohne Statusänderung ausführt
- **THEN** hat der `MutationObserver` keine Textänderung an der Statuszeile aufgezeichnet

#### Scenario: Derselbe Fehler wird nicht doppelt angesagt

- **WHEN** ein Sync-Fehler angezeigt wird und die Spec einen unrelated Render auslöst (z. B. Ansicht öffnen und zurück)
- **THEN** existiert genau ein `[role="alert"]`-Knoten, und es ist derselbe Knoten wie zuvor

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `startup-recovery.spec.js`, `startup.spec.js`, `sync.spec.js` und `navigation.spec.js`
