# E2E Tests Specification

## Purpose

Die Playwright-E2E-Suite (`app/e2e/`) ist das ausführbare Regression-Netz für den offline-first Hands-Free-Session-Flow der PWA: Sie stellt sicher, dass der in `voice-shot-entry` und `practice-session` spezifizierte Flow (Auto-Listen nach der Ziel-Ansage, `confirming-countdown` mit Auto-Bestätigung, manuelle Übersteuerung, "Beenden" in allen States) in einem echten Browser gegen das gebaute Bundle funktioniert – ohne echtes Mikrofon, ohne TTS und ohne heruntergeladenes ASR-Modell.

## Requirements

### Requirement: E2E-Suite deckt den Hands-Free-Flow vollständig ab

Die E2E-Suite SHALL den kompletten Session-Flow nach dem archivierten Change `hands-free-voice-input` abdecken: Session-Start wechselt automatisch in den Eingabe-Modus (`awaiting-result`) und startet das kontinuierliche Zuhören; ein per Sprache erkannter Wert erscheint im `confirming-countdown`-State und wird nach Ablauf des Countdowns automatisch gespeichert; manuelle Numpad-Eingaben überschreiben erkannte Sprachwerte; "Beenden" ist in jedem Session-State verfügbar und beendet die Session. Kein E2E-Test darf das alte Push-to-Talk-UI (`#voice-input`-Button, expliziter "Eingeben"-Klick nach Session-Start, `confirming`-State ohne Countdown) erwarten.

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive der Voice-Specs

#### Scenario: Session-Start landet direkt im Eingabe-Modus
- **WHEN** der E2E-Test eine Session startet (Club anlegen, "Session starten" klicken)
- **THEN** ist ohne weiteren Klick das Numpad (`.numpad`) sichtbar und bei aktivierter Sprache der Status "Hört zu …" (`.voice-status`) angezeigt

#### Scenario: Sprachwert ohne Button-Druck erkannt und auto-bestätigt
- **WHEN** das Voice-Mock ein Transkript wie "dreiundsiebzig" liefert und die Session läuft
- **THEN** erscheint der Wert 73 im `confirming-countdown`-State (`.confirm-value`, Label "Erkannte Distanz", `.countdown`) und nach Ablauf des Countdowns (3 s) wird der Schlag gespeichert (Header zählt "1 Schläge") und das nächste Ziel angezeigt

#### Scenario: Manuelle Eingabe überschreibt Sprachwert
- **WHEN** ein Sprachwert im Countdown angezeigt wird und der Test Numpad-Tasten tippt und "Weiter" klickt
- **THEN** wird der manuelle Wert im `confirming-countdown`-State angezeigt und nach Countdown/"Bestätigen" gespeichert

#### Scenario: "Beenden" in jedem Session-State
- **WHEN** der Test in `awaiting-result` oder `confirming-countdown` auf "Beenden" (`#end-session`) klickt
- **THEN** wechselt die App in die Session-Zusammenfassung (Stats-Ansicht)

### Requirement: Deterministische Voice-/TTS-Mocks ohne externe Ressourcen

Die E2E-Suite SHALL das Mikrofon, den ASR-Pipeline und die Sprachausgabe vollständig mocken, sodass Tests offline, schnell und deterministisch laufen: `window.__E2E_VOICE_MOCK__` überspringt das Modell-Laden, `window.__e2eTranscribe` liefert das Transkript (als Einzelwert oder Warteschlange für mehrere Erkennungen pro Session), `navigator.mediaDevices.getUserMedia` liefert einen Fake-Stream, `MediaRecorder` wird als Klasse mit `start(timeslice)`/`requestData()`/`stop()` gemockt, die periodisch wachsende Audio-Chunks an `ondataavailable` liefert, und `speechSynthesis`/`SpeechSynthesisUtterance` werden so gemockt, dass `speak()` sofort `onend` feuert (damit TTS-Ansagen den Countdown nicht über den Watchdog verzögern). Der `MediaRecorder`-Mock und die übrigen Mocks SHALL in einer gemeinsamen Hilfsdatei (z. B. `app/e2e/helpers/voiceMocks.js`) liegen und von allen Voice-Specs importiert werden.

#### Scenario: Kein Netzwerkzugriff im Voice-Test
- **WHEN** ein Voice-E2E-Test läuft
- **THEN** wird kein ASR-Modell heruntergeladen und keine echte Mikrofon-/TTS-API verwendet (alle Zugriffe gehen über die installierten Mocks)

#### Scenario: Mehrere Spracherkennungen pro Session
- **WHEN** das Mock eine Transkript-Warteschlange erhält (z. B. ["dreiundsiebzig", "fünfundachtzig"])
- **THEN** liefert jede empfangene Audio-Chunk-Sequenz das nächste Transkript der Warteschlange, sodass Korrektur-per-Sprache während des Countdowns testbar ist

#### Scenario: TTS-Ansage blockiert den Countdown nicht
- **WHEN** die App im Test eine Ziel-Ansage oder Wert-Ansage per `speechSynthesis.speak()` ausgibt
- **THEN** feuert der Mock sofort `onend`, sodass `isSpeaking` zurückgesetzt wird und der Countdown deterministisch nach 3 s (bzw. nach Test-Konfiguration) abläuft

### Requirement: Voice-deaktivierter Fallback ist E2E-getestet

Die E2E-Suite SHALL abdecken, dass bei deaktivierter Spracheingabe kein Zuhören startet, kein Voice-Status angezeigt wird und die manuelle Eingabe (Numpad, ±, "Weiter", "Bestätigen"/Countdown, "Beenden") vollständig funktioniert.

#### Scenario: Numpad-Flow ohne aktivierte Sprache
- **WHEN** die Spracheingabe in den Einstellungen deaktiviert ist und der Test eine Session startet
- **THEN** ist das Numpad sichtbar, kein `.voice-status` mit "Hört zu" erscheint, und eine Numpad-Eingabe mit "Weiter" landet im `confirming-countdown`-State und wird gespeichert

### Requirement: E2E-Suite bleibt wartbar und schnell

Die Voice-Specs SHALL gemeinsame Setup-Helfer verwenden (Club anlegen, Sprache aktivieren, Session starten), damit Änderungen am Setup nur an einer Stelle gepflegt werden. Die Countdown-Dauer (`CONFIRM_DELAY_MS`, 3000 ms) SHALL in den Tests nicht durch lange Real-Wartezeiten strapaziert werden – entweder wird der Countdown per "Bestätigen"-Klick übersprungen oder die Wartezeit wird explizit und großzügig getimeoutet (Playwright-Default-Timeouts erhöht, wo nötig).

#### Scenario: Setup-Helfer zentral gepflegt
- **WHEN** sich das Setup-UI ändert (z. B. neuer Button-Text)
- **THEN** muss nur die gemeinsame Hilfsdatei angepasst werden, nicht jeder Spec einzeln

#### Scenario: Countdown-Tests sind nicht flaky
- **WHEN** ein Test auf die Auto-Bestätigung nach Countdown wartet
- **THEN** verwendet er `expect(...).toHaveCount(..., { timeout: ... })` mit ausreichend Puffer (Countdown 3 s + TTS-Mock + Rendering) und ist in wiederholten Läufen stabil

### Requirement: E2E-Suite bleibt grün mit varlock-konfiguriertem Server

Da `varlock-env-config` keine App-Code-Änderung vorsieht, SHALL die bestehende Playwright-Suite sicherstellen, dass die App mit einem Server läuft, der über `varlock run --` mit validierter, typisierter Konfiguration gestartet wurde. Der E2E-Aspekt ist ein Smoke-Test (`app/e2e/env-config.spec.js`, optional als CI-Schritt): Server via `varlock run -- uv run uvicorn …`, App-Build via `vite preview`; geprüft wird, dass Health-Check und ein Sync-/Export-Endpunkt über den so konfigurierten Server erreichbar sind und sensible Werte nicht in Logs landen.

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** der Server über `varlock run --` gestartet ist und `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures)

#### Scenario: Server startet nur mit valider Konfiguration
- **WHEN** `varlock run -- uv run uvicorn server.api:create_app --factory …` mit ungültigem Wert (z. B. nicht-numerisches `WEDGE_PORT`) ausgeführt wird
- **THEN** bricht der Start mit einer Fehlermeldung ab, die Variable und erwarteten Typ nennt; ohne `varlock run`-Präfix schlägt der Start ebenfalls fehl (keine stillen Defaults) – geprüft als Shell-/CI-Schritt, nicht als Playwright-Test

#### Scenario: Secret-Redaktion in Server-Logs
- **WHEN** der Server über `varlock run --` läuft und ein Prozess den Wert von `WEDGE_SYNC_SECRET` ausgibt
- **THEN** erscheint in der Log-Ausgabe der redigierte Wert, nicht das Secret (Shell-/CI-Schritt)

#### Scenario: App-Verhalten unverändert
- **WHEN** die App gegen den varlock-konfigurierten Server läuft (Health-Check grün)
- **THEN** funktionieren Session-Flow und Offline-Betrieb wie in der übrigen E2E-Suite spezifiziert

### Requirement: E2E-Suite deckt die session-eigene Fehlschlag-Schwelle ab

Die Playwright-E2E-Suite (`app/e2e/session-tolerance.spec.js`) SHALL sicherstellen, dass der Modus/die Schwelle aus den Einstellungen korrekt in das Session-Setup vorbefüllt werden, dort pro Session überschrieben werden können (ohne die Einstellungen zu ändern) und dass die Session-Zusammenfassung die Treffergüte nach der session-eigenen, exakten Schwelle berechnet. Alle Tests laufen gegen das gebaute Bundle mit den Voice-Mocks aus `app/e2e/helpers/voiceMocks.js`.

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `session-tolerance.spec.js`

#### Scenario: Einstellungen-Modus wird ins Setup vorbefüllt
- **WHEN** in den Einstellungen der Schwellen-Modus auf "prozentual" mit Wert 10 gesetzt und gespeichert wird und danach eine Session gestartet wird
- **THEN** zeigt das Session-Setup (`.setup-view`) den Modus "prozentual" und den Wert 10 vorbefüllt

#### Scenario: Setup-Override ändert nur die Session, nicht die Einstellungen
- **WHEN** im Session-Setup der Schwellenwert auf 5 geändert und die Session gestartet wird
- **THEN** verwendet die Session die Schwelle 5; nach dem Session-Ende zeigen die Einstellungen weiterhin den Wert 10

#### Scenario: Prozentuale Schwelle entscheidet die Treffergüte exakt
- **WHEN** ein Schläger mit Range 70–90 konfiguriert ist, die Session mit prozentualer Schwelle 10 % läuft, Schläge per Numpad eingegeben werden (z. B. Ziel 80, Ist 74 → innerhalb bei 10 %, Ist 70 → außerhalb) und die Session beendet wird
- **THEN** zeigt die Session-Zusammenfassung die Trefferquote exakt nach der prozentualen Regel (74 bei Ziel 80 zählt als Treffer, 70 nicht), ohne Rundung

#### Scenario: Absolute Schwelle folgt der Session-Einheit
- **WHEN** die Anzeige-Einheit Yards ist, die absolute Schwelle 5 in der Anzeige-Einheit beträgt und eine Session gestartet wird
- **THEN** speichert die Session die Schwelle als 5 yd (keine Umrechnung nötig); die Zusammenfassung wertet mit diesem Wert aus

#### Scenario: Session-Schwelle überlebt Reload
- **WHEN** eine Session mit überschriebener Schwelle beendet und die App neu geladen wird
- **THEN** zeigt die erneut geöffnete Session-Zusammenfassung dieselbe Schwelle und dieselbe Trefferquote wie vor dem Reload

### Requirement: E2E-Suite prüft den Produktions-Build hinter dem Caddy-Proxy

Die Playwright-E2E-Suite (`app/e2e/deployment.spec.js`) SHALL gegen den produktionsnahen Stack laufen: `docker compose up -d` (Caddy auf einem Test-Port, z. B. 8080, proxyt `/api/*` an den FastAPI-Container), Playwright-`baseURL` per Env-Override auf diesen Port. Damit ist sichergestellt, dass der Production-Build (Service Worker, precache inkl. Vosk-Modell, same-origin `/api`) im Container-Setup funktioniert – nicht nur unter `vite preview`.

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** der Stack läuft und `E2E_BASE_URL=http://localhost:8080 npx playwright test e2e/deployment.spec.js` ausgeführt wird
- **THEN** bestehen alle Tests (0 failures)

#### Scenario: App-Shell und Service Worker aus dem Container
- **WHEN** die App unter dem Caddy-Port geladen wird und der Service Worker aktiviert ist
- **THEN** sind App-Shell, `sw.js` und die Vosk-Modell-Zips über den Caddy erreichbar (kein 404, korrekter MIME-Typ); nach `context.setOffline(true)` + Reload funktioniert die App (Offline-First auch im Deployment)

#### Scenario: Same-origin API-Routing über Caddy
- **WHEN** `GET /api/health` über den Caddy-Port aufgerufen wird
- **THEN** antwortet der FastAPI-Container mit `{"status": "ok"}` (Proxy-Regel `/api/*` greift, kein CORS nötig)

#### Scenario: Persistenz über Container-Neustart
- **WHEN** Daten über die API gespeichert, `docker compose up -d --force-recreate` ausgeführt und erneut abgefragt werden
- **THEN** ist der Datenbestand unverändert (SQLite-Volume)

Hinweis: Dieser Spec läuft nur, wenn der Stack lokal gestartet ist (Guard per `process.env.E2E_BASE_URL` bzw. `test.skip`), damit `npm run test:e2e` ohne Docker unverändert grün bleibt.

### Requirement: E2E-Suite deckt den App-seitigen Sync-Flow ab

Die Playwright-E2E-Suite (`app/e2e/sync.spec.js`) SHALL den Sync gegen einen gemockten Server testen: `page.route('**/api/health', …)` und `page.route('**/api/sync', …)` liefern kontrollierte Antworten (200 + ACK-Listen bzw. 401), sodass kein echter Server nötig ist. Geprüft werden Auto-Sync beim Session-Ende, Keep-and-Mark (keine Löschung), Fehlerpfade und die Aufbewahrung.

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `sync.spec.js`

#### Scenario: Auto-Sync am Session-Ende mit ACK-Markierung
- **WHEN** Sync in den Einstellungen aktiviert ist (URL + Secret), `POST /api/sync` mit 200 und ACK-Listen antwortet, 2 Schläge aufgezeichnet und die Session beendet wird
- **THEN** wird genau ein `POST /api/sync` mit `Authorization: Bearer <secret>` und dem Batch (Clubs, Sessions, Schläge) gesendet; danach sind die Schläge lokal als `synced` markiert und weiterhin in der Historie sichtbar (nichts gelöscht); die Statusanzeige zeigt den letzten erfolgreichen Sync

#### Scenario: Kein Sync wenn deaktiviert oder offline
- **WHEN** Sync deaktiviert ist oder `context.setOffline(true)` aktiv ist und eine Session beendet wird
- **THEN** wird kein Request an `/api/sync` gesendet; die Schläge bleiben `pending`

#### Scenario: 401 lässt alle Daten unverändert
- **WHEN** `/api/sync` mit 401 antwortet
- **THEN** erscheint eine verständliche Fehlermeldung; alle Schläge bleiben lokal `pending` und sichtbar; keine Löschung

#### Scenario: Server nicht erreichbar lässt Daten unverändert
- **WHEN** `/api/sync` nicht antwortet (Route aborted / offline)
- **THEN** erscheint eine Fehlermeldung; der lokale Datenbestand ist unverändert

#### Scenario: Verbindungstest in den Einstellungen
- **WHEN** in den Sync-Einstellungen auf "Verbindung testen" geklickt wird und `/api/health` `{"status":"ok"}` liefert bzw. nicht erreichbar ist
- **THEN** zeigt die UI "erreichbar" bzw. eine Fehlermeldung

#### Scenario: "minimal local" entfernt alte synced Sessions nach erfolgreichem Sync
- **WHEN** Speichermodus "minimal-local" mit Frist 0 Tagen eingestellt ist, eine Session gesynct wurde und danach ein erfolgreicher Sync läuft
- **THEN** ist die gesyncte Session (inkl. ihrer Schläge) aus der lokalen Historie entfernt; bei "local first" oder offline bleibt sie erhalten

#### Scenario: Manueller Sync-Button
- **WHEN** trotz aktiviertem Sync der manuelle Button "Jetzt synchronisieren" geklickt wird
- **THEN** wird ein Sync ausgelöst (gleiche Request-/ACK-Prüfung wie beim Auto-Sync)

### Requirement: E2E-Suite deckt den App-CSV-Export ab

Die Playwright-E2E-Suite (`app/e2e/csv-export.spec.js`) SHALL sicherstellen, dass der Einzel-Export in der Session-Zusammenfassung und der Alle-Export in den Einstellungen in einem echten Browser gegen das gebaute Bundle einen Download mit korrektem Dateinamen und CSV-Inhalt auslösen – vollständig offline (Service Worker aktiv, `context.setOffline(true)`). Downloads werden über `page.waitForEvent('download')` abgefangen und der Inhalt per `download.createReadStream()` bzw. als Text geprüft.

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `csv-export.spec.js`

#### Scenario: Einzel-Export in der Session-Zusammenfassung
- **WHEN** eine Session mit 2 Schlägen gespielt und beendet wird und in der Zusammenfassung auf "CSV exportieren" (`#export-session-csv`) geklickt wird
- **THEN** feuert ein Download-Event mit Dateinamen-Muster `wedge-session-<datum>.csv`; der Inhalt beginnt mit der Header-Zeile des einheitlichen Schemas und enthält genau 2 Datenzeilen (eine pro Schlag) mit Session-Metadaten, Toleranz-Spalten und `within_threshold`

#### Scenario: Alle-Export in den Einstellungen
- **WHEN** in den Einstellungen auf "Alle exportieren" (`#export-all-csv`) geklickt wird
- **THEN** feuert ein Download-Event mit Dateinamen-Muster `wedge-all-sessions-<datum>.csv`; der Inhalt enthält eine Zeile pro aufgezeichnetem Schlag aller lokalen Sessions

#### Scenario: Export funktioniert offline
- **WHEN** der Service Worker aktiv ist, `context.setOffline(true)` gesetzt wird und ein CSV-Export ausgelöst wird
- **THEN** wird der Download trotzdem vollständig ausgeliefert (kein Server involviert)

#### Scenario: Leerfall ohne Sessions
- **WHEN** keine Sessions lokal gespeichert sind und "Alle exportieren" geklickt wird
- **THEN** erscheint ein Hinweis (statt Download), dass keine Daten vorhanden sind

### Requirement: E2E-Suite deckt den Server-Export-Button in der App ab

Die Playwright-E2E-Suite (`app/e2e/server-csv-export.spec.js`) SHALL den App-seitigen Teil des Server-Exports testen: `page.route('**/api/export', …)` liefert eine kontrollierte CSV-Antwort bzw. 401, sodass kein echter Server nötig ist. Der serverseitige Endpunkt selbst ist über pytest (TestClient) abgedeckt (`server-csv-export` Tasks 2.x).

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `server-csv-export.spec.js`

#### Scenario: Button nur bei konfiguriertem Sync sichtbar
- **WHEN** die App geöffnet wird
- **THEN** ist "Vom Server exportieren" (`#export-server-csv`) in den Einstellungen nicht sichtbar, solange kein Sync (URL + Secret) konfiguriert ist; nach dem Konfigurieren ist der Button sichtbar

#### Scenario: Alle-Export lädt CSV mit Bearer-Header
- **WHEN** Sync konfiguriert ist, `GET /api/export` eine CSV antwortet und auf "Vom Server exportieren" geklickt wird
- **THEN** geht genau ein Request mit `Authorization: Bearer <secret>` an `/api/export`; es feuert ein Download-Event mit CSV-Inhalt (Header + Datenzeilen); der Request-Header ist im Route-Handler prüfbar

#### Scenario: 401 zeigt Fehlermeldung
- **WHEN** `/api/export` mit 401 antwortet und der Export-Button geklickt wird
- **THEN** erscheint eine verständliche Fehlermeldung (z. B. "nicht autorisiert"); es wird kein Download ausgelöst

#### Scenario: Offline zeigt Fehlermeldung
- **WHEN** `context.setOffline(true)` aktiv ist und der Export-Button geklickt wird
- **THEN** erscheint eine Fehlermeldung (Server nicht erreichbar); kein Download, keine Datenänderung

### Requirement: CI-Smoke deckt die Verschlüsselungs-Grenze ab

Da `env-config-encryption-scope` nur Spec-/Schema-Kommentare und das daraus generierte Env-Modul ändert, SHALL die Abdeckung als CI-/Smoke-Schritt erfolgen; es wird keine neue browser-sichtbare Playwright-Spec benötigt und `app/e2e/env-config.spec.js` bleibt unverändert. Geprüft werden: Schema-Validierung und Regeneration des generierten Moduls, die Server-Testsuite unter `varlock run --`, das unveränderte Blockieren von Klartext-Secrets durch den Pre-Commit-Hook sowie die unveränderte App-Suite. Die bestehenden Playwright-Helfer (`app/e2e/helpers/voiceMocks.js`) und alle übrigen Specs bleiben unberührt.

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `env-config.spec.js`, ohne dass eine Spec angepasst werden musste

#### Scenario: Schema und generiertes Modul sind konsistent
- **WHEN** `varlock load` aus dem Repo-Root nach der Kommentar-Anpassung ausgeführt wird
- **THEN** validiert die `.env.schema` fehlerfrei, und `server/src/server/env.py` wird deterministisch regeneriert (nur Doku-Strings ändern sich)

#### Scenario: Server-Suite bleibt grün
- **WHEN** `varlock run -- uv run --project server pytest -q` ausgeführt wird
- **THEN** laufen alle Tests grün, und das generierte Env-Modul lädt weiterhin ohne Fehler

#### Scenario: Hook blockiert Klartext weiterhin
- **WHEN** ein im Schema als sensitiv deklarierter Wert im Klartext in eine Datei gestaged und committet werden soll
- **THEN** blockiert der Pre-Commit-Hook den Commit mit Hinweis auf den Fund (Shell-/CI-Schritt, keine Playwright-Spec)

#### Scenario: Container-Override bleibt ohne Repo-Secret
- **WHEN** `git check-ignore .env.local` und ein Commit-Versuch mit einer plaintext `.env.local` im Arbeitsverzeichnis geprüft werden
- **THEN** ist die Datei ignoriert, wird nicht committet, und der Container-Modus benötigt keine Code-Änderung

### Requirement: Club-Einheiten sind im Browser regressionsgetestet

Die Playwright-Spec `app/e2e/club-units.spec.js` SHALL die Anzeige und Speicherung der Schläger-Einheit am gebauten App-Bundle prüfen. Sie nutzt `openSettings` und `addClub` aus `app/e2e/helpers/voiceMocks.js`; Schläger werden für die Tests über die UI angelegt.

#### Scenario: Unverändertes Bearbeiten erhält eine Yards-Range

- **WHEN** der Test PW 100–135 yd über die UI anlegt, Meter als Anzeige-Einheit setzt und den Schläger unverändert speichert
- **THEN** bleibt die Zeile bei 91–123 m, beim Zurückschalten erscheint 100–135 yd, und IndexedDB enthält unit `yd` sowie minDistance 100 und maxDistance 135

#### Scenario: Neuer Schläger übernimmt die Meter-Einheit

- **WHEN** der Test Meter als Anzeige-Einheit setzt und einen Schläger mit 60–110 anlegt
- **THEN** enthält IndexedDB den Schläger mit unit `m`, minDistance 60 und maxDistance 110

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), einschließlich `club-units.spec.js` sowie der bestehenden `clubs.spec.js`, `settings.spec.js`, `settings-model-download.spec.js`, `sync.spec.js` und `offline.spec.js`

### Requirement: E2E-Suite deckt den Einstellungs-Index ab

Die Playwright-Spec `app/e2e/settings-index.spec.js` SHALL den Index prüfen: Gruppenzeilen mit Wert-Zusammenfassung und Chevron, kein Speichern-Button, Navigation zu den Unterseiten, das Zurück-Ziel (Statistik bzw. Setup), die Autosave-Rückmeldung und dass eine ungültige Schwelle die Eingabe behält. Die Tests setzen den Viewport pro Test auf 390×844 und nutzen `app/e2e/helpers/settings.js`. Zudem prüft die Spec die absolute Schwelle in der Anzeige-Einheit, den unveränderten Wert beim Einheitwechsel und die einmalige Migration einer alten Meterschwelle ohne Umrechnung; dafür seedet `writeSettings` aus `app/e2e/helpers/settings.js` einen bestehenden Eintrag vor dem App-Start.

#### Scenario: Index zeigt Gruppen und Zusammenfassungen

- **WHEN** der Test die Einstellungen öffnet
- **THEN** sind die Gruppenzeilen (Schläger, Einheit und Schwelle, Spracheingabe, Daten, Sync) mit Zusammenfassung und Chevron sichtbar, ohne Speichern-Button

#### Scenario: Zurück-Ziel aus der Statistik

- **WHEN** der Test die Einstellungen aus der Statistik öffnet und Zurück tippt
- **THEN** landet er wieder in der Statistik

#### Scenario: Ungültige Schwelle behält Eingabe

- **WHEN** der Test eine leere oder 0 Schwelle eingibt
- **THEN** bleibt die Eingabe im Feld, ein deutscher Inline-Fehler erscheint und aria-invalid ist gesetzt

#### Scenario: Schwelle wird in der Anzeige-Einheit beschriftet und gespeichert

- **WHEN** der Test die Einheit-und-Schwelle-Seite bei Anzeige-Einheit Yards öffnet, 7 eingibt und IndexedDB liest
- **THEN** lautet das Label `Toleranz (Yards)`, der Hinweis nennt Yards, ein umgerechnetes Äquivalent fehlt, und gespeichert sind `threshold: 7` mit `thresholdUnit: 'yd'`

#### Scenario: Einheitwechsel behält den Schwellenwert

- **WHEN** der Test nach dem Speichern von 7 die Anzeige-Einheit auf Meter umschaltet
- **THEN** bleibt das Feld bei 7, gespeichert sind `threshold: 7` und `thresholdUnit: 'm'`, und das Label lautet `Toleranz (Meter)`

#### Scenario: Alte Meterschwelle wandert ohne Umrechnung in die Anzeige-Einheit

- **WHEN** der Test vor dem App-Start eine bestehende Einstellung mit Anzeige-Einheit Yards und absoluter Schwelle 5 m seedet und die Seite öffnet
- **THEN** zeigt das Feld `Toleranz (Yards)` mit 5, und IndexedDB enthält `threshold: 5` mit `thresholdUnit: 'yd'`

### Requirement: E2E-Suite deckt die Schläger-Seite ab

Die Playwright-Spec `app/e2e/bag-screen.spec.js` SHALL die Schläger-Seite prüfen: aufsteigende Reihenfolge, Anlegen hinter `+ Hinzufügen`, expliziten Bearbeitungsmodus (Titel/Abbrechen/hervorgehobene Zeile), Löschen mit Bestätigung und Rückgängig, Leerzustand, Kürzung langer Namen (`document.scrollWidth === document.clientWidth`), Trefferflächen per `boundingBox()` und zugängliche Namen. Ein berechnetes Kontrast-Paar (Weiß auf Primär bzw. Gefahr) SHALL mit mindestens 4.5:1 assertet werden. Schläger werden deterministisch über die UI oder IndexedDB angelegt, nie über zufällige UUID-Reihenfolge.

#### Scenario: Reihenfolge und Anlegen

- **WHEN** der Test Schläger mit unterschiedlichen Mindestdistanzen anlegt
- **THEN** ist die Liste aufsteigend sortiert und das Formular erscheint erst nach `+ Hinzufügen`

#### Scenario: Bearbeitungsmodus sichtbar

- **WHEN** der Test eine Zeile antippt
- **THEN** erscheint ein Panel mit Titel „Schläger bearbeiten – <Name>“, Abbrechen und „Änderungen speichern“, die Zeile ist hervorgehoben und das Namensfeld fokussiert

#### Scenario: Löschen mit Rückgängig

- **WHEN** der Test einen Schläger löscht und Rückgängig tippt
- **THEN** ist der Schläger wieder in der Liste

#### Scenario: Kein horizontaler Scroll und große Trefferflächen

- **WHEN** der Test einen langen Namen anlegt und die Zeilen bei 390 px vermisst
- **THEN** ist `document.scrollWidth === document.clientWidth`, die Zeilen-Buttons sind ≥44×44 px mit ≥12 px Abstand und der zugängliche Name enthält den Schlägernamen

#### Scenario: Kontrast-Paar erfüllt AA

- **WHEN** der Test die berechnete Vordergrund-/Hintergrundfarbe eines Primär- bzw. Gefahr-Buttons prüft
- **THEN** beträgt das Kontrastverhältnis mindestens 4.5:1

### Requirement: E2E-Suite deckt die Speicherpfade ab

Die Playwright-Spec `app/e2e/settings-saves.spec.js` SHALL prüfen, dass kein stiller Entwurfsverlust auftritt: ein Schläger-Speichern verwirft keinen Schwellen-Entwurf, ein Einheitwechsel löscht keinen neuen Schläger-Entwurf, und Zurück lässt keine Änderung fallen. Zudem SHALL ein Einheitwechsel `settings.unit` und `settings.thresholdUnit` schreiben, den Schwellenwert unverändert lassen und gespeicherte Sessions/Toleranzen unverändert lassen.

#### Scenario: Schläger-Speichern behält Schwellen-Entwurf

- **WHEN** der Test eine Schwelle tippt und einen Schläger speichert
- **THEN** bleibt der Schwellen-Entwurf erhalten

#### Scenario: Einheitwechsel behält Schläger-Entwurf

- **WHEN** der Test einen neuen Schläger tippt und die Einheit ändert
- **THEN** bleibt der Schläger-Entwurf erhalten

#### Scenario: Einheitwechsel verschiebt die Schwelle mit der Einheit

- **WHEN** der Test die Einheit ändert und IndexedDB liest
- **THEN** sind `settings.unit` und `settings.thresholdUnit` auf die neue Einheit gesetzt, der Schwellenwert ist unverändert, und Sessions und Toleranzen bleiben unverändert

### Requirement: E2E-Suite deckt Build-Stempel und Reload-Entwürfe ab

Die Playwright-Specs `app/e2e/settings-build-stamp.spec.js` und `app/e2e/settings-reload-drafts.spec.js` SHALL den portierten Gerätefix prüfen: der Build-Stempel ist im Index-Footer sichtbar und wird einmal beim Start geloggt; ein Settings-Entwurf überlebt einen vollen Reload, das Sync-Secret wird nie persistiert, und der Spiegel wird nach Speichern sowie beim Verlassen des Einstellungsbereichs geleert. Beide Specs nutzen `app/e2e/helpers/settings.js` für die Navigation und setzen 390×844. Die Secret-, Clear-on-Save- und Clear-on-Leave-Assertions MUST erhalten bleiben.

#### Scenario: Build-Stempel sichtbar

- **WHEN** der Test die Einstellungen öffnet
- **THEN** zeigt `#build-stamp` im `#settings-footer` „Build: <HEAD> <UTC-Zeit>“ und die Konsole enthält genau eine Build-Zeile

#### Scenario: Entwurf überlebt Reload ohne Secret

- **WHEN** der Test URL und Schwelle tippt, das Secret tippt und die Seite neu lädt
- **THEN** sind URL und Schwelle wieder da, das Secret steht auf dem gespeicherten Wert und der sessionStorage-Eintrag enthält weder Secret-Wert noch Secret-Feld-ID

#### Scenario: Speichern und Verlassen leeren den Spiegel

- **WHEN** der Test speichert bzw. den Einstellungsbereich verlässt
- **THEN** ist der sessionStorage-Eintrag leer und ein Reload zeigt die gespeicherten Werte

### Requirement: Settings-Helfer sind zentral gepflegt

Die E2E-Suite SHALL die Settings-Helfer in `app/e2e/helpers/settings.js` bündeln: `openSettings(page)`, `openBag(page)`, `addClub(page, {name,min,max})`, `readClubRows(page)`. Die bestehenden Importe aus `app/e2e/helpers/voiceMocks.js` SHALL weiter funktionieren (Re-Export oder bewusste Aktualisierung aller Importeure); Voice-Mocks bleiben in `voiceMocks.js`.

#### Scenario: Helfer zentral gepflegt

- **WHEN** sich das Settings-UI ändert
- **THEN** muss nur die gemeinsame Hilfsdatei angepasst werden, nicht jeder Spec einzeln

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive der neuen Specs `settings-index.spec.js`, `bag-screen.spec.js`, `settings-saves.spec.js`

### Requirement: Bestehende Settings-Specs sind auf die neuen Seiten migriert

Die E2E-Suite SHALL die bestehenden Settings-Specs auf Index + Unterseiten migrieren, ohne Assertions abzuschwächen: `settings.spec.js`, `clubs.spec.js`, `offline.spec.js`, `sync.spec.js`, `session-tolerance.spec.js`, `csv-export.spec.js`, `server-csv-export.spec.js`, `settings-model-download.spec.js`, `voice-settings.spec.js`, `voice-input.spec.js`, `voice-session.spec.js`, `session-flow.spec.js`, `session-input.spec.js` und `club-units.spec.js`. Selektoren wandern auf die neuen Seiten (z. B. `#settings-unit`/`#settings-threshold` auf Einheit und Schwelle, die Sync-IDs auf Sync, `#export-all-csv`/`#export-server-csv` auf Daten); die Schläger-IDs und `.club-list` bleiben auf der Schläger-Seite. Die drei Sync-Szenarien des anderen Leads („the first connection test on a freshly opened settings view keeps the typed URL“, „tapping the connection test with a finger keeps the typed URL“, „a finishing auto-sync keeps a settings draft typed while it was running“) SHALL wortgleich bleiben und auf den neuen Seiten bestehen.

#### Scenario: Migrierte Specs bleiben grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle migrierten Specs (0 failures), ohne dass Assertions abgeschwächt wurden

#### Scenario: Sync-Draft-Szenarien bleiben wortgleich

- **WHEN** die Sync-Specs auf den neuen Seiten laufen
- **THEN** bestehen die drei Draft-Szenarien mit unveränderten Titeln und Assertions (URL, Knoten-Identität, Fokus, nichts persistiert)

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive aller migrierten Specs

### Requirement: E2E-Suite deckt den Sync-Entwurf und die Speicherbestätigung ab

Die Playwright-Spec `app/e2e/settings-index.spec.js` SHALL den expliziten Sync-Speicherpfad als zusammenhängenden Ablauf prüfen: Umlegen des Schalters ohne Speichern, sichtbarer Entwurfshinweis und entsperrter Speichern-Button im Viewport, danach Speichern mit „Gespeichert“-Bestätigung in einer `aria-live="polite"`-Zeile und anschließendem Index-Zustand. Die Spec nutzt die Helfer aus `app/e2e/helpers/settings.js` (`openSettings`, `openSync`, `readSettings`) und den Viewport 390×844. Die Assertions MUST beweisen, dass der Schalter allein nichts persistiert (IndexedDB bleibt auf dem alten Wert) und dass die Index-Zusammenfassung den gespeicherten Zustand nennt.

#### Scenario: Umlegen markiert den Entwurf, ohne zu speichern

- **WHEN** der Test die Sync-Unterseite öffnet, `#settings-sync-enabled` umlegt und `readSettings` liest
- **THEN** zeigt `#sync-saved` „Ungespeicherte Änderungen“, der Speichern-Button `#save-sync` liegt vollständig im 844-px-Viewport und IndexedDB enthält weiterhin `syncEnabled: false`

#### Scenario: Index nennt den gespeicherten Zustand plus Entwurfshinweis

- **WHEN** der Test nach dem Umlegen zum Index zurückkehrt und die Sync-Unterseite erneut öffnet
- **THEN** zeigt die Sync-Zeile „Aus“ und „Ungespeicherte Änderung“, und der Schalter steht durch den Entwurf auf „An“

#### Scenario: Speichern bestätigt und aktualisiert den Index

- **WHEN** der Test `#save-sync` klickt
- **THEN** zeigt `#sync-saved` „Gespeichert“, `document.activeElement` ist `#sync-saved`, IndexedDB enthält `syncEnabled: true`, und nach Zurück zeigt die Sync-Zeile „An“ ohne Entwurfshinweis

#### Scenario: Verbindungstest-Ergebnis ist eine Live-Region

- **WHEN** der Test die Sync-Unterseite rendert
- **THEN** trägt `#sync-test-result` `role="status"` und `aria-live="polite"`

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `settings-index.spec.js`

### Requirement: E2E-Suite prüft Header-Geometrie, Schalter-Trefferflächen und Fokus

Die Playwright-Spec `app/e2e/settings-index.spec.js` SHALL bei 390×844 die Kopfzeile jedes Einstellungs-Screens vermessen (Höhe 57 px ±1 px, Titel-Mittelpunkt ±1 px um die Viewport-Mitte, Zurück-Chevron einzeilig), die Toggle-Zeilen auf mindestens 44 px Höhe und `role="switch"` mit zustimmendem `aria-checked` prüfen und den Fokus nach Navigation und Sync-Speichern asserten. Die Messungen erfolgen per `boundingBox()` und `getBoundingClientRect()` im gebauten Bundle; die Spec nutzt `app/e2e/helpers/settings.js`.

#### Scenario: Header bleibt auf allen fünf Screens stabil

- **WHEN** der Test die fünf Gruppen öffnet und jeweils die Kopfzeile und den Titel vermisst
- **THEN** ist die Kopfzeile 57 px (±1 px) hoch, der Titel-Mittelpunkt liegt innerhalb 1 px um 195, und der Zurück-Button ist 44×44 px ohne Umbruch

#### Scenario: Schalter-Zeilen sind 44 px hoch und melden sich als switch

- **WHEN** der Test Spracheingabe und Sync öffnet
- **THEN** ist jede `.toggle-row` mindestens 44 px hoch, und `getByRole('switch')` findet den Schalter mit passendem `aria-checked`

#### Scenario: Navigation setzt den Fokus auf die Überschrift

- **WHEN** der Test vom Index die Gruppe Einheit und Schwelle öffnet und danach zurückgeht
- **THEN** ist `document.activeElement` jeweils die sichtbare `h1`

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `settings-index.spec.js`

### Requirement: E2E-Suite prüft Löschdialog, Bearbeiten-Aktionen und Build-Stempel

Die Playwright-Specs `app/e2e/bag-screen.spec.js` und `app/e2e/settings-build-stamp.spec.js` SHALL die verbleibenden Kritikpunkte abdecken: Escape schließt die Löschbestätigung ohne Löschung und gibt den Fokus auf den Zeilen-Button zurück; eine offene Bearbeitung und eine Löschbestätigung koexistieren nicht; die Bearbeiten-Aktionen sind je mindestens 44 px hoch und einzeilig; der Build-Stempel ist mindestens 12 px groß. Die Bag-Spec nutzt `openSettings`, `addClub` und `readClubRows` aus `app/e2e/helpers/settings.js`, die Build-Spec `openSettings`.

#### Scenario: Escape schließt die Löschbestätigung

- **WHEN** der Test einen Schläger löschen antippt und Escape drückt
- **THEN** ist `#delete-confirm` geschlossen, der Schläger ist noch in der Liste, und `document.activeElement` ist der Löschen-Button der Zeile

#### Scenario: Löschbestätigung schließt die Bearbeitung

- **WHEN** der Test eine Bearbeitung öffnet und für einen anderen Schläger Löschen antippt
- **THEN** ist `#club-form` geschlossen und nur die Bestätigung für den angetippten Schläger sichtbar

#### Scenario: Bearbeiten-Aktionen sind einzeilig und 44 px hoch

- **WHEN** der Test die Bearbeitung bei 390 px öffnet
- **THEN** sind `#cancel-club` und `#save-club` je mindestens 44 px hoch, und ihre Beschriftungen passen in eine Zeile

#### Scenario: Build-Stempel ist mindestens 12 px

- **WHEN** der Test die Einstellungen öffnet
- **THEN** berechnet der Browser für `#build-stamp` eine Schriftgröße von mindestens 12 px

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `bag-screen.spec.js` und `settings-build-stamp.spec.js`

### Requirement: Build-Smoke prüft den Stempel im gebauten Bundle

Da `docker-build-stamp-guard` nur Build-Konfiguration ändert (kein neues browser-sichtbares Verhalten), erfolgt die Abdeckung als CI-/Smoke-Schritt statt als neue Playwright-Spec.

Der dokumentierte Smoke-Check SHALL beweisen, dass `WEDGE_BUILD_STAMP` im gebauten Bundle ankommt: Build mit gesetztem Stempel, danach Grep nach dem Stempel in `app/dist/assets/*.js`; zusätzlich ein Build ohne Env-Wert, dessen Stempel dem kurzen Git-HEAD entspricht. Zusätzlich SHALL derselbe Smoke-Check die Build-Ablehnung ohne Stempel prüfen, indem `scripts/check-build-stamp.sh` (die vom Dockerfile aufgerufene Guard-Logik, kein Duplikat der Meldung) direkt mit POSIX `sh` ausgeführt wird: ohne Stempel Exit 1 mit der Meldung, mit Stempel Exit 0, mit leerem Stempel und `WEDGE_ALLOW_UNSTAMPED=1` Exit 0 mit Warnung. Wo Docker verfügbar ist, MUST ein `docker compose build` ohne `WEDGE_BUILD_STAMP` ebenfalls scheitern; in Umgebungen ohne Docker ersetzt der direkte Guard-Lauf diesen Nachweis.

Die bestehende Playwright-Spec `app/e2e/settings-build-stamp.spec.js` (nutzt `app/e2e/helpers/settings.js`, Viewport 390×844) deckt unverändert die Anzeige im Footer und die einmalige Konsolenzeile ab; die Voice-Mocks aus `app/e2e/helpers/voiceMocks.js` bleiben unberührt. Es wird keine neue Playwright-Spec benötigt, weil kein Browser-Verhalten hinzukommt.

#### Scenario: Build-Stempel landet im Bundle

- **WHEN** `WEDGE_BUILD_STAMP="deadbeef 2026-11-28T00:00:00Z" npm run build` ausgeführt und `app/dist/assets/*.js` nach `deadbeef` durchsucht wird
- **THEN** ist der Stempel im Bundle vorhanden

#### Scenario: Build ohne Env-Wert stempelt den Checkout

- **WHEN** `npm run build` ohne `WEDGE_BUILD_STAMP` ausgeführt wird
- **THEN** enthält das Bundle den kurzen HEAD des aktuellen Checkouts (`git rev-parse --short HEAD`)

#### Scenario: Guard lehnt einen Build ohne Stempel ab

- **WHEN** `sh scripts/check-build-stamp.sh` ohne `WEDGE_BUILD_STAMP` und ohne `WEDGE_ALLOW_UNSTAMPED=1` ausgeführt wird
- **THEN** endet der Lauf mit Exit 1, und die Meldung nennt `sh scripts/docker-build.sh`, `WEDGE_ALLOW_UNSTAMPED=1` sowie „Build: unknown“ und die nicht mehr unterscheidbaren veralteten precaches

#### Scenario: Guard akzeptiert einen gestempelten Build

- **WHEN** `WEDGE_BUILD_STAMP="e1c4be2 2026-11-28T00:00:00Z" sh scripts/check-build-stamp.sh` ausgeführt wird
- **THEN** endet der Lauf mit Exit 0 ohne Warnung

#### Scenario: Guard erlaubt den bewusst ungestempelten Build

- **WHEN** `WEDGE_BUILD_STAMP="" WEDGE_ALLOW_UNSTAMPED=1 sh scripts/check-build-stamp.sh` ausgeführt wird
- **THEN** endet der Lauf mit Exit 0 und einer Warnung, dass der Footer „Build: unknown“ zeigt

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures, 79 passed/3 skipped), inklusive `settings-build-stamp.spec.js`, ohne dass eine Spec angepasst werden musste

### Requirement: E2E-Suite deckt Browser-Verlauf, Deep-Links und In-App-Zurück ab

Die Playwright-Spec `app/e2e/navigation.spec.js` SHALL das Routing am gebauten Bundle prüfen: URL je Screen, Browser Back/Forward, Einstellungs-Unterseiten im Verlauf, Deep-Link-Reload (auch offline nach aktivem Service Worker), In-App-Zurück ohne Doppeleinträge, Entwurfssicherheit sowie die Wiederherstellung von Session und Statistik aus der URL. Die Spec nutzt die Helfer aus `app/e2e/helpers/settings.js` (`openSettings`, `openUnit`, `openSync`, `addClub`, `readSettings`) und für Session-Tests `installVoiceMocks`/`startSession` aus `app/e2e/helpers/voiceMocks.js`; sie setzt den Viewport auf 390×844 wie die übrigen Settings-Specs.

#### Scenario: Einstellungen öffnen, URL ändern, Back

- **WHEN** der Test vom Setup die Einstellungen öffnet und `page.goBack()` ausführt
- **THEN** lautet das Fragment vor dem Back `#/einstellungen`, danach ist das Setup sichtbar und das Fragment leer

#### Scenario: Sessions öffnen, URL ändern, Back

- **WHEN** der Test vom Setup die Sessions-Liste öffnet und `page.goBack()` ausführt
- **THEN** lautet das Fragment vor dem Back `#/sessions`, danach ist wieder das Setup sichtbar

#### Scenario: Forward stellt den Screen wieder her

- **WHEN** der Test nach dem Back `page.goForward()` ausführt
- **THEN** ist wieder der zuvor verlassene Screen samt Fragment sichtbar

#### Scenario: Browser Back während einer Session

- **WHEN** der Test eine Session startet, `page.goBack()` und danach `page.goForward()` ausführt
- **THEN** ist nach dem Back das Setup sichtbar, nach dem Forward wieder die Session mit Numpad unter derselben `#/session/<id>`-URL

#### Scenario: Einstellungs-Unterseite liegt im Verlauf

- **WHEN** der Test vom Index „Einheit und Schwelle“ öffnet und zweimal `page.goBack()` ausführt
- **THEN** ist nach dem ersten Back der Index (`#/einstellungen`) und nach dem zweiten das Setup (`/`) sichtbar

#### Scenario: Deep-Link-Reload stellt die Unterseite wieder her

- **WHEN** der Test `/#/einstellungen/sync` öffnet und die Seite neu lädt
- **THEN** ist die Sync-Unterseite sichtbar und das Fragment unverändert

#### Scenario: Deep-Link funktioniert offline

- **WHEN** der Service Worker aktiv ist, der Test offline geht und `/#/sessions` lädt bzw. neu lädt
- **THEN** ist die Sessions-Liste sichtbar (App-Shell aus dem Precache)

#### Scenario: In-App-Zurück arbeitet mit dem Verlauf

- **WHEN** der Test eine Unterseite öffnet und `#config-back` tippt
- **THEN** ist der Index sichtbar, das Fragment ist `#/einstellungen`, und ein anschließendes Browser-Back führt zum Setup (kein doppelter Eintrag)

#### Scenario: Entwurf überlebt Index und Unterseite

- **WHEN** der Test auf „Einheit und Schwelle“ eine Schwelle tippt, zum Index und wieder zurück navigiert
- **THEN** steht der getippte Wert weiterhin im Feld

#### Scenario: Browser Back aus den Einstellungen verwirft den Entwurf

- **WHEN** der Test auf der Sync-Unterseite eine URL tippt und dann zweimal `page.goBack()` ausführt
- **THEN** bleibt der Entwurf beim ersten Back (Index) erhalten und ist nach dem zweiten Back (Setup) aus dem sessionStorage-Spiegel entfernt

#### Scenario: Kein History-Eintrag aus In-Place-Renders

- **WHEN** der Test auf der Sync-Unterseite speichert und die History-Länge vorher/nachher vergleicht
- **THEN** ist sie unverändert und das Fragment gleich

#### Scenario: Session-Reload setzt die Session fort

- **WHEN** der Test eine Session startet, die Session-URL neu lädt
- **THEN** ist das Numpad sichtbar, die URL zeigt weiterhin `#/session/<id>` und die Session ist offen

#### Scenario: Statistik-Reload lädt aus IndexedDB

- **WHEN** der Test eine Session beendet und die Statistik-URL neu lädt
- **THEN** zeigt die Statistik dieselbe Session und dieselben Schläge

#### Scenario: Bestandsfluss ohne Regression

- **WHEN** der Test über die Einstellungen einen Schläger anlegt und die Seite verlässt
- **THEN** funktioniert der Flow wie zuvor und die URL folgt den Screens

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `navigation.spec.js` und der bestehenden Specs, ohne dass eine bestehende Spec abgeschwächt wurde

### Requirement: E2E-Suite beweist, dass gespeicherter Markup-Payload nicht ausgeführt wird

Die Playwright-Suite SHALL eine eigene Sicherheits-Regression in `app/e2e/security.spec.js` führen. Sie SHALL einen Schläger mit Markup-Payload direkt in IndexedDB anlegen (über die vorhandenen Helfer in `app/e2e/helpers/`), die App neu laden und alle Ansichten öffnen, die den Schlägernamen rendern: Setup (`/`), laufende Session (`#/session/<id>`), Sessions-Liste (`#/sessions`) und Session-Statistik (`#/statistik/<id>`). Der Spec MUST ohne echtes Mikrofon und ohne TTS laufen und `app/e2e/helpers/voiceMocks.js` verwenden, wenn eine Session mit Spracheingabe nötig ist. Er SHALL auf `window.__xss`-Marker prüfen, die ein injizierter `onerror`- oder `onfocus`-Handler setzen würde.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `app/e2e/security.spec.js`

#### Scenario: Payload-Schläger wird auf keiner Ansicht ausgeführt

- **WHEN** `app/e2e/security.spec.js` einen Schläger mit `<img src=x onerror="window.__xss=1">` anlegt und Setup, Session, Sessions-Liste und Statistik öffnet
- **THEN** bleibt `window.__xss` auf jeder Ansicht undefiniert, und keine Ansicht meldet einen Seitenfehler

#### Scenario: Literal bleibt sichtbar

- **WHEN** die Sessions-Liste den Payload-Schläger rendert
- **THEN** enthält die Zeile den vollständigen Namen als Text und kein zusätzliches `img`- oder `svg`-Element

#### Scenario: Attribute halten den Namen

- **WHEN** ein Schlägername Anführungszeichen und `onfocus=` enthält
- **THEN** bleibt `window.__xss` undefiniert und der zugängliche Name des Zeilen-Buttons enthält den vollständigen Namen

#### Scenario: CSP blockiert Inline-Handler

- **WHEN** der Test ein `<img onerror>`-Element in die Seite einschleust
- **THEN** erscheint eine CSP-Verletzung in der Konsole und kein Handler läuft

### Requirement: E2E-Suite deckt die Pre-Shot-Karte ab

Die Playwright-Suite SHALL die Setup-Pre-Shot-Karte als eigene Browser-Regression in `app/e2e/setup-card.spec.js` prüfen. Sie SHALL die gemeinsamen Helfer `app/e2e/helpers/settings.js` (Schläger anlegen, Einstellungen) und – für den Start mit Spracheingabe – `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `enableVoice`, `startSession`) verwenden, damit kein echtes Mikrofon, keine TTS und kein ASR-Modell nötig sind. Die Spec SHALL nachweisen: Ein-Tipp-Start mit den Werten der letzten Session, Vorbelegung ohne Historie, Range-Disclosure mit „angepasst · zurücksetzen“, Toleranz-Disclosure mit exaktem Anzeigewert, Inline-Validierung ohne `window.alert`, Erster-Start-Pfad ohne Schläger, Trefferflächen ≥44 px, daumen-verankerte Start-Aktion sowie Reflow bei 320 px und 200 % Textgröße. Bestehende Specs, die Setup-Selektoren oder Kopfaktionen verwenden, SHALL auf die neuen Fußaktionen und Disclosure-Selektoren angepasst werden, ohne ihre bisherigen Zusicherungen zu verlieren.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `app/e2e/setup-card.spec.js`

#### Scenario: Ein-Tipp-Start wiederholt die letzte Session

- **WHEN** `app/e2e/setup-card.spec.js` eine Session über die Karte beendet und das Setup erneut öffnet
- **THEN** zeigt die Karte Schläger, Range, Modus und Toleranz der letzten Session und „Wie letzte Session“, und ein Tipp auf die primäre Aktion startet die Session mit genau diesen Werten

#### Scenario: Validierungsfehler erscheint inline und blockiert den Start

- **WHEN** der Test Min 200 und Max 150 eingibt und die primäre Aktion tippt
- **THEN** erscheint ein Fehlertext in der Karte, es öffnet sich kein nativer Dialog, und die URL bleibt `/`

#### Scenario: Erster Start führt zum Schläger-Screen

- **WHEN** der Test das Setup ohne konfigurierten Schläger öffnet und die primäre Aktion tippt
- **THEN** öffnet sich `#/einstellungen/schlaeger`

#### Scenario: Trefferflächen und Fuß-Verankerung

- **WHEN** der Test das Setup bei 390×844 und 320×700 öffnet
- **THEN** sind `#open-sessions`, `#open-config`, die Segmentoptionen und „Toleranz ändern“ mindestens 44 px hoch, und die primäre Aktion liegt am unteren Ende der Spalte

#### Scenario: Kein Überlauf bei 320 px und 200 % Text

- **WHEN** der Test das Setup bei 320 px Breite mit 32 px Wurzel-Schriftgröße öffnet
- **THEN** ist `document.documentElement.scrollWidth` nicht größer als `clientWidth`, und der Titel „Neue Session“ ist vollständig sichtbar

### Requirement: E2E-Suite deckt Start und Startgewicht ab

Die Playwright-Suite SHALL eine eigene Regression in `app/e2e/startup.spec.js` führen, die den sichtbaren Start und das Startgewicht prüft. Sie SHALL ohne echtes Mikrofon, TTS und Modell laufen und bei Bedarf `app/e2e/helpers/voiceMocks.js` verwenden. Sie SHALL prüfen: die Ladezeile erscheint vor bzw. mit dem ersten Render und verschwindet danach, der Wachhund ersetzt sie nach Ablauf der Wartezeit durch die Fehlermeldung mit „Erneut laden“, ein abgelehnter `initApp`-Start rendert die Fehlerfläche, der `pending`-Status lautet „Wird vorbereitet …“, und das Setup mit deaktivierter Sprache löst keine Anfrage an das `vosk-browser`-Bündel oder die Modell-Datei aus.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `app/e2e/startup.spec.js`

#### Scenario: Ladezeile und erster Screen

- **WHEN** der Test die App öffnet und den ersten Screen abwartet
- **THEN** war die Ladezeile vor dem ersten Render sichtbar (`#boot`) und ist danach nicht mehr im DOM

#### Scenario: Wachhund zeigt Wiederholen

- **WHEN** der Test das App-Modul blockiert und die Wartezeit verstreichen lässt
- **THEN** zeigt `#boot` „Die App konnte nicht geladen werden.“ und eine Aktion „Erneut laden“

#### Scenario: Setup lädt kein Vosk

- **WHEN** der Test das Setup mit deaktivierter Sprache öffnet und alle Anfragen mitschreibt
- **THEN** enthält die Liste keine Anfrage, deren URL `vosk-browser` oder die Modell-Datei enthält

#### Scenario: Statuszeile nennt keinen technischen Zustand

- **WHEN** der Test das Setup vor der Service-Worker-Bereitschaft öffnet
- **THEN** lautet der Statustext „Wird vorbereitet …“

### Requirement: E2E-Suite deckt Wahrheit und sichere Prüfung der Zusammenfassung ab

Die Playwright-Spec `app/e2e/summary-payoff.spec.js` SHALL am gebauten Bundle prüfen, dass die Session-Zusammenfassung in jeder Anzeige-Einheit die richtigen Zahlen zeigt, jedem Schlag ein Urteil gibt, Löschen nur über den Bearbeitungszustand mit Rückgängig erlaubt, den Editor im Design-System hält und bei 320 px sowie 200 % Text ohne horizontalen Überlauf lesbar bleibt. Die Spec nutzt `installVoiceMocks`, `startSession` aus `app/e2e/helpers/voiceMocks.js`; `openSettings`, `addClub`, `readStore` aus `app/e2e/helpers/settings.js`; `seedSecurityData` aus `app/e2e/helpers/securityData.js` für in Metern gespeicherte Sessions und Schläge (App einmal laden, dann seeden, dann `#/statistik/<id>` öffnen). Sie setzt den Viewport pro Test auf 390 × 844 und misst per `boundingBox()`/`getComputedStyle()`; die Schriftgrößen-Szenarien setzen `document.documentElement.style.fontSize` wie `app/e2e/setup-card.spec.js`.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `summary-payoff.spec.js`

#### Scenario: Metern-Session in Yards und zurück

- **WHEN** eine Session mit `unit: 'm'`, Ziel 60 m, Ist 70 m und absoluter Schwelle 5 m geseedet und bei Anzeige-Einheit Yards geöffnet wird
- **THEN** zeigen die Zeilen „66 yd“ und „77 yd“ (nicht „60 yd“/„70 yd“), die Toleranzzeile „Toleranz: ±5 m · 5,5 yd“ und die Meta-Zeile „Entfernungen in Yards“; nach Umschalten auf Meter zeigen dieselben Zeilen „60 m“/„70 m“, die Toleranzzeile „Toleranz: ±5 m“ und die Meta-Zeile „Entfernungen in Metern“

#### Scenario: Urteil entscheidet exakt an der gerundeten Schwelle

- **WHEN** eine Session mit absoluter Schwelle 5 m und zwei in Yards gespeicherten Schlägen mit Ziel 59,7 yd sowie exakten Abweichungen von 5,4 yd und 5,6 yd bei Anzeige-Einheit Yards geöffnet wird
- **THEN** trägt die erste Ergebnis-Zelle die Treffer-Marke `✓` und die zweite die Fehl-Marke `×`, obwohl beide Ist-Werte als „65 yd“ erscheinen

#### Scenario: Ruhezeile ohne Löschen, Undo stellt wieder her

- **WHEN** eine Session mit 12 Schlägen geöffnet wird, der Test die Ruhezeilen auf Aktionen prüft, dann „Bearbeiten“ von Schlag 4 öffnet, „Löschen“ antippt und anschließend „Rückgängig“ tippt
- **THEN** hat jede Ruhezeile genau eine sichtbare Aktion („Bearbeiten“, ≥44 × 44 px) und keine Löschaktion, erscheint nach dem Löschen die Snackbar „„Schlag 4“ gelöscht.“ mit „Rückgängig“ und 11 Zeilen, und sind nach „Rückgängig“ wieder 12 Zeilen mit derselben Schlag-ID und denselben Kennzahlen vorhanden

#### Scenario: Editor hält Metrik, Einheit und Validierung

- **WHEN** der Test „Bearbeiten“ antippt, die Feldmetriken misst, das Feld leert und „Speichern“ tippt
- **THEN** ist das Feld mindestens 44 px hoch, hat eine nicht-weiße Fläche und mindestens 1 rem Schrift, zeigt das Suffix „yd“, die Datenzeile behält ihre Höhe, und der leere Speicherversuch zeigt „Bitte eine Distanz größer als 0 eingeben.“ mit `aria-invalid="true"` ohne Schreibvorgang in IndexedDB

#### Scenario: Gültiger Editor-Wert wird in die gespeicherte Einheit gerechnet

- **WHEN** eine in Metern gespeicherte Session in Yards angezeigt wird und der Test im Editor 77 eingibt und speichert
- **THEN** enthält der Schlag in IndexedDB `actualDistance` ≈ 70,41 m (Toleranz ±0,05) und die Kennzahlen sind aktualisiert

#### Scenario: Kein Überlauf und keine Schrumpfung bei 320 px und 200 % Text

- **WHEN** der Test die Zusammenfassung bei 320 × 568 mit 16 px Wurzel-Schrift sowie bei 390 × 844 mit 32 px Wurzel-Schrift misst
- **THEN** ist jeweils `document.documentElement.scrollWidth === clientWidth`, steht jede Zahl mit ihrer Einheit in einer Zeile, und die berechnete Schriftgröße der Tabellenzellen beträgt bei 32 px Wurzel mindestens 24 px

### Requirement: E2E-Suite deckt Live-Fortsetzen und KPI-Scope ab

Die Playwright-Spec `app/e2e/history-resume.spec.js` SHALL den P0-Vertrag am gebauten Bundle prüfen: Eine offene Session ist im Hub als `Läuft` markiert, ihr Klick und das Banner öffnen `#/session/<id>` statt der Statistik, und die Kennzahlen zählen weiterhin nur abgeschlossene Sessions, weisen die offene aber über `N abgeschlossen · M offen` aus. Die Spec setzt den Viewport auf 390×844, nutzt `installVoiceMocks` und `startSession` aus `app/e2e/helpers/voiceMocks.js`, `openSettings`, `addClub` und `readStore` aus `app/e2e/helpers/settings.js` sowie `readSession` aus `app/e2e/helpers/sessionData.js`. Die Live-Session wird über die echte UI gestartet und mit einem Schlag versehen; abgeschlossene Sessions werden über die UI beendet oder über den Fixture-Helfer in `sessionData.js` deterministisch angelegt. Die Assertions MUST beweisen, dass die Session in IndexedDB weiterhin `endedAt == null` hat und keine Statistik-Ansicht erscheint.

#### Scenario: Offene Zeile setzt die Session fort

- **WHEN** der Test eine Session startet, einen Schlag speichert, zur Übersicht zurückkehrt und auf die Live-Zeile tippt
- **THEN** lautet das Fragment `#/session/<id>`, das Numpad ist sichtbar, `.stats-view` hat den Zähler 0, und `readSession` liefert `endedAt: null`

#### Scenario: Banner setzt die neueste offene Session fort

- **WHEN** nur eine offene Session existiert und der Test die Übersicht öffnet
- **THEN** ist `#history-live-banner` sichtbar, sein Text passt auf `Session läuft seit \d{2}:\d{2} · Fortsetzen`, und ein Klick öffnet dieselbe `#/session/<id>`-URL wie die Live-Zeile

#### Scenario: KPI zählt abgeschlossene Sessions und weist die offene aus

- **WHEN** zwei Sessions beendet sind und eine dritte offen ist und der Test die Übersicht öffnet
- **THEN** zeigen die Karten `Abgeschlossen` 2, `Schläge` 2 und `Trefferquote` 100 %, über den Karten steht `2 abgeschlossen · 1 offen`, und die offene Zeile zeigt `Läuft · 1 Schlag`

#### Scenario: Abgeschlossene Zeile öffnet weiterhin die Zusammenfassung

- **WHEN** der Test auf eine Zeile mit `endedAt` tippt
- **THEN** ist `.stats-view` sichtbar und das Fragment lautet `#/statistik/<id>`

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `history-resume.spec.js`

### Requirement: E2E-Suite deckt KPI-Basis, Schwelle, Zeilenergebnis, Gruppierung und Leerzustand ab

Die Playwright-Spec `app/e2e/history-resume.spec.js` SHALL die P1-Informationsarchitektur prüfen: die Trefferquote nennt `X von Y Schlägen` und eine einheitliche Schwelle (`± <Wert> <Einheit>`) oder `Schwellen je Session`; jede abgeschlossene Zeile trägt `X von Y in Schwelle`; die Liste gruppiert standardmäßig nach Tag und lässt sich über `Neueste` / `Schläger` umgruppieren; der Leerzustand lehrt den nächsten Schritt und führt ohne Schläger zur Schläger-Seite. Für deterministische Schwellen und Schlagzahlen nutzt die Spec den Fixture-Helfer in `app/e2e/helpers/sessionData.js`; die Live-/UI-Helfer bleiben `installVoiceMocks`, `startSession`, `openSettings`, `addClub` und `readStore`.

#### Scenario: Trefferquote nennt Basis und einheitliche Schwelle

- **WHEN** eine abgeschlossene Session mit zwei bewertbaren Schlägen, einem Treffer und der Schwelle 5 yd im Hub angezeigt wird
- **THEN** zeigt die Karte `Trefferquote` `50 %`, die Basis `1 von 2 Schlägen` und die Schwelle `± 5 yd`

#### Scenario: Gemischte Schwellen werden als solche benannt

- **WHEN** zwei abgeschlossene Sessions mit unterschiedlichen Schwellen im Hub angezeigt werden
- **THEN** zeigt die Karte `Trefferquote` `Schwellen je Session` statt eines einzelnen Schwellenwerts

#### Scenario: Jede abgeschlossene Zeile trägt ihr Ergebnis

- **WHEN** eine abgeschlossene Session mit zwei bewertbaren Schlägen und einem Treffer in der Liste steht
- **THEN** enthält ihre Zeile `1 von 2 in Schwelle`

#### Scenario: Neueste gruppiert nach Tag, Schläger gruppiert nach Schläger

- **WHEN** Sessions aus heute, gestern, dieser Woche und älter mit den Schlägern `9i` und `PW` existieren und der Test die Übersicht öffnet
- **THEN** ist `Neueste` aktiv und die Gruppen `Heute`, `Gestern`, `Diese Woche`, `Älter` erscheinen in dieser Reihenfolge; nach einem Klick auf `Schläger` erscheinen Gruppenüberschriften mit `9i` und `PW`, und die Gruppe mit der neuesten Session steht oben

#### Scenario: Leerzustand mit Schlägern erklärt den ersten Start

- **WHEN** keine Session, aber ein Schläger existiert und der Test die Übersicht öffnet
- **THEN** stehen `Noch keine Sessions`, der Satz `Eine Session trainiert die Ziel-Distanzen eines Schlägers. Danach siehst du hier Trefferquote und Verlauf.`, der Satz `Starte deine erste Session – die App sagt die Distanz an.` und die primäre Aktion `Neue Session` auf dem Screen

#### Scenario: Leerzustand ohne Schläger führt zur Schläger-Seite

- **WHEN** weder Session noch Schläger existieren und der Test die Übersicht öffnet
- **THEN** steht `Lege zuerst einen Schläger an. Ohne Schläger kann keine Session starten.`, `Neue Session` fehlt, und ein Klick auf `Ersten Schläger anlegen` öffnet `#/einstellungen/schlaeger`

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `history-resume.spec.js` und der aktualisierten `navigation-hub.spec.js`

### Requirement: E2E-Suite deckt 200 % Textgröße im Hub ab

Die Playwright-Spec `app/e2e/history-resume.spec.js` SHALL den Hub bei 390×844 und Wurzel-Schriftgröße 32 px prüfen. Sie misst den Kopf mit `boundingBox()`/`getBoundingClientRect()` (Titeltext und Chevron dürfen sich nicht überlappen, der Titel bleibt vollständig sichtbar), prüft die einspaltig gestapelten Kennzahlen und rendert mindestens neun Sessions, um `document.scrollWidth === document.clientWidth` zu belegen. Die neun Sessions werden über den Fixture-Helfer in `app/e2e/helpers/sessionData.js` angelegt; die UI-Helfer aus `voiceMocks.js` und `settings.js` bleiben unverändert.

#### Scenario: Titel überlappt den Chevron bei 200 % nicht

- **WHEN** der Test die Sessions-Übersicht bei 390 px und Wurzel 32 px öffnet
- **THEN** endet der Zurück-Chevron vor dem sichtbaren Titeltext, der Titel ist vollständig sichtbar und einzeilig, und die Seite hat keinen horizontalen Überlauf

#### Scenario: Kennzahlen stapeln bei 200 %

- **WHEN** der Test die Kennzahlenzeile bei 390 px und Wurzel 32 px rendert
- **THEN** stehen die drei Karten untereinander, jede Karte liegt innerhalb des 16-px-Rinnenabstands, und keine Beschriftung ist abgeschnitten

#### Scenario: Neun Zeilen bleiben ohne horizontalen Überlauf

- **WHEN** der Test neun Sessions bei 390 px und Wurzel 32 px rendert
- **THEN** ist `document.scrollWidth` gleich `document.clientWidth`, und die Zeilen überlappen weder Titel noch Kennzahlen

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `history-resume.spec.js`

### Requirement: E2E-Suite deckt Ziel-Kontext, Schlag-Urteil und Rückgängig ab

Die Playwright-Spec `app/e2e/session-target.spec.js` SHALL den Session-Flow als Browser-Regression prüfen: die dauerhafte Ziel-Zeile in Numpad und Countdown, die benannte Vorbelegung, das Urteil nach jedem gespeicherten Schlag, `#undo-shot` mit Löschung und Wiederherstellung sowie die Sichtbarkeit von Voice-Status und primärer Aktion bei kleinen Viewports und großer Schrift. Die Spec nutzt die gemeinsamen Helfer `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `enableVoice`, `startSession`) und `app/e2e/helpers/settings.js` (`openSettings`, `addClub`, `readStore`), damit kein echtes Mikrofon, keine TTS und kein ASR-Modell nötig sind. Schläge werden deterministisch über das Numpad eingegeben; Datenbank-Assertions lesen den Store `shots` über `readStore`. Die Spec setzt 390×844 als Standard und prüft zusätzlich 375×667, 320×568 sowie 390×844 mit 32 px Wurzel-Schriftgröße. Bestehende Specs, die die alte Ein-Slot-Anzeige oder „kein Undo“ annehmen (`app/e2e/navigation-hub.spec.js`, `app/e2e/session-input.spec.js`, `app/e2e/session-flow.spec.js`), SHALL auf den neuen Vertrag angepasst werden, ohne andere Zusicherungen abzuschwächen.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `app/e2e/session-target.spec.js`, `session-flow.spec.js`, `session-input.spec.js`, `voice-input.spec.js` und `navigation-hub.spec.js`

#### Scenario: Ziel bleibt beim Tippen sichtbar

- **WHEN** die Spec eine Session startet, die Ziel-Zeile liest, die Ziffern 8 und 0 tippt und erneut liest
- **THEN** ist der Text von `.target-line` unverändert (`Ziel <ziel> yd`), `.input-display` zeigt `80`, und `.display-label` lautet `Ist`

#### Scenario: Ziel bleibt im Countdown sichtbar

- **WHEN** die Spec mit dem Voice-Mock das Transkript `dreiundsiebzig` auslöst und der `confirming-countdown` erscheint
- **THEN** zeigt `.target-line` weiterhin das zuvor gelesene Ziel, `.confirm-value` zeigt `73`, und `.confirm-label` nennt `Erkannte Distanz`

#### Scenario: Vorbelegung ist benannt

- **WHEN** die Spec eine Session startet und die Anzeige vor der ersten Eingabe liest
- **THEN** zeigt `.input-display` den Zielwert, `.display-label` `Ist`, und unter der Zahl steht `Ziel übernommen`

#### Scenario: Urteil und Rückgängig nach dem Speichern

- **WHEN** die Spec das vorbefüllte Ziel mit `Weiter` und `#confirm-shot` speichert
- **THEN** zeigt `.shot-verdict` `✓ Innerhalb · genau`, `#undo-shot` ist sichtbar und mindestens 44 px hoch, und der Kopf zeigt `1 Schläge`

#### Scenario: Rückgängig entfernt genau einen Schlag

- **WHEN** die Spec zwei Schläge speichert, `#undo-shot` tippt und `readStore('shots')` liest
- **THEN** zeigt der Kopf `1 Schläge`, `.shot-verdict` ist verschwunden, die URL ist weiterhin `#/session/<id>`, und der Store enthält genau einen Schlag

#### Scenario: Rückgängig stellt Ziel und Vorbelegung wieder her

- **WHEN** die Spec einen Schlag mit einem vom Ziel abweichenden Ist-Wert speichert, `#undo-shot` tippt und die Anzeige liest
- **THEN** zeigt `.target-line` wieder das Ziel des gelöschten Schlags, und `.input-display` ist mit dessen Ist-Wert vorbelegt

#### Scenario: Kein Rückgängig vor dem ersten Schlag oder im Countdown

- **WHEN** die Spec die Session vor dem ersten Speichern und während des `confirming-countdown` rendert
- **THEN** hat `#undo-shot` jeweils den Zähler 0

#### Scenario: Voice-Status liegt im Display-Block und über der Falz

- **WHEN** die Spec eine Session mit aktivierter Sprache bei 390×844, 375×667 und 320×568 öffnet
- **THEN** liegt `.voice-status` unterhalb der großen Zahl, oberhalb der primären Aktion und vollständig im Viewport; bei 390×844 zeigt er `Hört zu …` und trägt `role="status"` mit `aria-live="polite"`

#### Scenario: Sprache aus und Sprache an sind unterscheidbar

- **WHEN** die Spec eine Session ohne Sprache und eine mit aktivierter Sprache öffnet
- **THEN** fehlt `.voice-status` bei deaktivierter Sprache vollständig, und bei aktivierter Sprache steht eine Zustandszeile aus `Hört zu …`, `Erkennt …`, `Modell wird geladen …`, `Fehler` oder `Sprache bereit`

Der Ruhezustand „Sprache bereit“ ist in der laufenden Session nicht über die Oberfläche erreichbar (die Aufnahme startet mit der Session und endet mit ihr); deshalb sichert ihn der Unit-Test der Ansicht ab, nicht die Browser-Spec.

#### Scenario: Primäre Aktion bleibt bei kleinen Viewports sichtbar

- **WHEN** die Spec die Session bei 375×667, bei 320×568 und bei 390×844 mit 32 px Wurzel-Schriftgröße vermisst
- **THEN** liegt `#submit-input` jeweils vollständig im Viewport und ist mindestens 44 px hoch, und `document.documentElement.scrollWidth` ist nicht größer als `clientWidth`

### Requirement: E2E-Suite deckt Verlauf-Hub, Navigationswege und den gespeicherten Schlag ab

Diese Anforderung ersetzt die entfernte Anforderung „E2E-Suite deckt Verlauf-Hub und Navigationswege ab“; alle Szenarien bleiben erhalten, nur die frühere Zusicherung „kein Undo“ entfällt, weil `session-target-context` ein an den zuletzt gespeicherten Schlag gebundenes Rückgängig einführt (Verhalten prüft `app/e2e/session-target.spec.js`).

Die Kartenbeschriftungen der Kennzahlenzeile prüft diese Anforderung bewusst nicht: Die Capability `session-history` legt sie fest und ihre eigene E2E-Anforderung misst sie. Hier zählen nur die Werte, damit die Umbenennung der Karten nicht zwei Changes gegeneinander stellt.

Die Playwright-Spec `app/e2e/navigation-hub.spec.js` SHALL den neuen Navigationsfluss bei 390×844 prüfen. Sie nutzt die gemeinsamen Helfer `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `startSession`) und `app/e2e/helpers/settings.js` (`openSettings`, `addClub`, `readStore`) und erzeugt die Verlaufsdaten ausschließlich über die echte UI (Session starten, vorbefülltes Ziel bestätigen, beenden). Für den Auto-Close-Fall verschiebt die Spec `startedAt` der Session und `createdAt` ihrer Schläge per IndexedDB in die Vergangenheit und lädt die Seite neu. Die Spec MUST beweisen, dass die Kennzahlenzeile (`.history-stats`) nur abgeschlossene Sessions zählt, dass eine 25 Stunden alte offene Session beim Reload geschlossen wird und nicht mehr fortsetzbar ist, dass eine frische offene Session offen bleibt, dass Zurück aus der Zusammenfassung (`#stats-back`) in die Sessions-Liste keinen History-Eintrag anlegt, dass der Einstellungs-Index seinen Ursprung kennt, dass ein Deep-Link auf die Zusammenfassung per Replace zum Setup zurückfällt, dass die Überschrift nach Navigation den Fokus hat, dass „Beenden“ (`#end-session`) im Session-Kopf statt im unteren Aktionsblock liegt und dass `#undo-shot` nach einem gespeicherten Schlag im `.shot-feedback`-Block der Schlag-Schleife erscheint. `app/e2e/session-tolerance.spec.js` SHALL den bisherigen `#open-sessions`-Klick nach einem Reload der Zusammenfassung durch `#stats-back` ersetzen; `app/e2e/navigation.spec.js` SHALL die Sessions-Liste weiterhin über `#open-sessions` im Setup und `#back-to-setup` verlassen.

#### Scenario: Kennzahlenzeile zählt abgeschlossene Sessions

- **WHEN** der Test zwei Sessions startet, jeweils das vorbefüllte Ziel bestätigt, beide beendet und die Sessions-Übersicht öffnet
- **THEN** zeigt `.history-stats` drei Karten mit den Werten 2 (abgeschlossene Sessions), 2 (Schläge) und 100 % (Trefferquote)

#### Scenario: Offene Session verändert die Kennzahlen nicht

- **WHEN** der Test eine dritte Session startet, ohne sie zu beenden, und zur Sessions-Übersicht zurückkehrt
- **THEN** bleiben die Karten bei 2 Sessions und 2 Schlägen, während die Liste drei Einträge zeigt

#### Scenario: 25 Stunden alte Session wird beim Reload geschlossen

- **WHEN** der Test die Zeitstempel einer offenen Session per IndexedDB auf vor 25 Stunden setzt und die Seite neu lädt
- **THEN** zählt die Session in `.history-stats` als abgeschlossen, und `#/session/<id>` leitet auf `#/statistik/<id>` um statt das Numpad zu zeigen

#### Scenario: Rückgängig gehört zur Schlag-Schleife

- **WHEN** der Test einen Schlag speichert und die laufende Session vermisst
- **THEN** existiert `#undo-shot` innerhalb von `.shot-feedback` (nicht im Kopf und nicht im unteren Aktionsblock), und die URL bleibt `#/session/<id>`

#### Scenario: Kopf-Geometrie auf Sessions und Zusammenfassung

- **WHEN** der Test die Sessions-Übersicht und eine Zusammenfassung öffnet
- **THEN** ist die Kopfzeile jeweils 57 px (±1 px) hoch, der Zurück-Chevron 44×44 px ohne Umbruch und der Titel-Mittelpunkt innerhalb 1 px um die Viewport-Mitte

#### Scenario: Setup-Kopf bleibt bei 320 px einzeilig

- **WHEN** der Test das Setup bei 320×700 öffnet
- **THEN** ist die Kopfzeile 57 px (±1 px) hoch, der Titel belegt eine Zeile, beide Aktionen sind sichtbar und der zugängliche Name der Überschrift ist „Neue Session“

#### Scenario: Zurück aus der Zusammenfassung ohne neuen Eintrag

- **WHEN** der Test in der Sessions-Liste eine Session öffnet, die History-Länge liest und `#stats-back` tippt
- **THEN** ist wieder die Sessions-Liste sichtbar und die History-Länge unverändert

#### Scenario: Einstellungen kennen ihren Ursprung

- **WHEN** der Test aus der Sessions-Liste die Einstellungen öffnet und im Index `#config-back` tippt
- **THEN** ist wieder die Sessions-Liste sichtbar; aus der Zusammenfassung geöffnet führt derselbe Weg zurück in die Zusammenfassung

#### Scenario: Deep-Link auf die Zusammenfassung fällt auf Setup zurück

- **WHEN** der Test `#/statistik/<id>` direkt öffnet und `#stats-back` tippt
- **THEN** ist das Setup sichtbar und die History-Länge unverändert

#### Scenario: Beenden liegt im Session-Kopf

- **WHEN** der Test eine Session startet und den Kopf sowie den unteren Aktionsblock vermisst
- **THEN** liegt `#end-session` im Kopf, ist mindestens 44 px hoch, und der untere Aktionsblock enthält nur die Schlag-Schleife („Weiter“)

#### Scenario: Fokus nach Navigation

- **WHEN** der Test vom Setup in die Sessions-Übersicht bzw. aus der Liste in eine Zusammenfassung wechselt
- **THEN** ist jeweils die sichtbare `h1` das fokussierte Element

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `navigation-hub.spec.js`, `navigation.spec.js`, `session-tolerance.spec.js`, `session-target.spec.js` und den Voice-Specs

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

### Requirement: E2E-Suite deckt die erklärte Trefferquote ab

Die Playwright-Spec `app/e2e/tolerance-explanation.spec.js` SHALL am gebauten Bundle prüfen, dass die Session-Zusammenfassung die zweite Karte `Trefferquote` nennt, die session-eigene Schwelle in der Anzeige-Einheit zeigt, den Erklärsatz nur beim ersten Anzeigen sichtbar rendert und ihn danach als zugängliche Beschreibung behält. Sie nutzt `installVoiceMocks` und `startSession` aus `app/e2e/helpers/voiceMocks.js` und `seedSecurityData` aus `app/e2e/helpers/securityData.js` (App einmal laden, dann seeden, dann `#/statistik/<id>` öffnen). Sie setzt den Viewport pro Test auf 390 × 844 und misst per `boundingBox()`, `getComputedStyle()` und `document.documentElement.scrollWidth`; für 200 % Text setzt sie `document.documentElement.style.fontSize` wie `app/e2e/setup-card.spec.js`.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `tolerance-explanation.spec.js` sowie der bestehenden `summary-payoff.spec.js`, `navigation-hub.spec.js`, `session-tolerance.spec.js` und `csv-export.spec.js`

#### Scenario: Trefferquote nennt die umgerechnete Schwelle

- **WHEN** eine Session mit absoluter Schwelle 5 m bei Anzeige-Einheit Yards geöffnet wird
- **THEN** lautet das Label der zweiten Karte `Trefferquote` und die Schwellenzeile `innerhalb 5,5 yd`

#### Scenario: Erklärung nur beim ersten Mal, danach für Screenreader

- **WHEN** die Zusammenfassung im frischen Browser-Kontext geöffnet und anschließend neu geladen wird
- **THEN** ist der Satz „Sie zählt die Schläge, die innerhalb der Schwelle am Ziel liegen.“ beim ersten Anzeigen sichtbar, nach dem Reload visuell nicht mehr sichtbar, aber weiterhin Inhalt des `aria-describedby`-Ziels der Karte

#### Scenario: Altdaten ohne Schwelle zeigen keine erfundene Quote

- **WHEN** eine Session ohne gespeicherte Schwelle geöffnet wird
- **THEN** zeigt die Karte `Trefferquote`, den Wert `–` und `ohne Schwelle`, aber weder einen Erklärsatz noch `0 %`

#### Scenario: Kein Überlauf bei 320 px und 200 % Text

- **WHEN** die Zusammenfassung bei 320 × 568 mit 16 px Wurzel-Schrift sowie bei 390 × 844 mit 32 px Wurzel-Schrift geöffnet wird
- **THEN** ist jeweils `document.documentElement.scrollWidth === clientWidth`, und die Karte bleibt vollständig sichtbar

### Requirement: E2E-Suite deckt die Session-Identität der Zusammenfassung ab

Die Playwright-Spec `app/e2e/summary-identity.spec.js` SHALL am gebauten Bundle prüfen, dass die Session-Zusammenfassung die angesehene Session mit Schläger, deutschem Datum und gerundeter Dauer benennt, dass diese Angaben zur angetippten Verlaufszeile passen, dass Altdaten und Sonderfälle ehrlich bleiben und dass die Zeile bei 320 px sowie 200 % Text ohne horizontalen Überlauf lesbar bleibt. Die Spec nutzt `installVoiceMocks` und `startSession` aus `app/e2e/helpers/voiceMocks.js`, `openSettings`, `addClub` und `readStore` aus `app/e2e/helpers/settings.js` sowie `seedSecurityData` aus `app/e2e/helpers/securityData.js` (App einmal laden, dann seeden, dann `#/statistik/<id>` bzw. `#/sessions` öffnen). Sie setzt den Viewport pro Test auf 390 × 844, misst per `boundingBox()`/`getComputedStyle()` und setzt die Wurzel-Schriftgröße für das 200 %-Szenario wie `app/e2e/setup-card.spec.js`.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `summary-identity.spec.js`

#### Scenario: Metazeile passt zur angetippten Verlaufszeile

- **WHEN** der Test eine abgeschlossene Session mit Schläger, Start- und Endzeit im Verlauf-Hub öffnet und die Metazeile der Zusammenfassung mit der zuvor angetippten Zeile vergleicht
- **THEN** nennt die Metazeile denselben Schläger, dasselbe lokale Datum und die aus den gespeicherten Zeitstempeln gerundete Dauer, und die Verlaufszeile nennt dieselbe Session

#### Scenario: Offene Session und Altdaten erfinden nichts

- **WHEN** eine Session ohne `endedAt` über `#/statistik/<id>` geöffnet wird und eine zweite Session ohne `clubName` und ohne gültiges `startedAt` geöffnet wird
- **THEN** fehlt bei der offenen Session das Dauer-Segment (kein `0 min`), und die Altdaten-Session zeigt `Unbekannter Schläger` ohne Datum und ohne Dauer

#### Scenario: Kein Überlauf bei 320 px und 200 % Text

- **WHEN** der Test die Zusammenfassung mit einem langen Schlägernamen bei 320 × 568 mit 16 px Wurzel-Schrift sowie bei 390 × 844 mit 32 px Wurzel-Schrift misst
- **THEN** ist jeweils `document.documentElement.scrollWidth === clientWidth`, die Metazeile bricht innerhalb der Seite um, und der Kopf bleibt einzeilig (bei 320 px etwa 57 px hoch, bei 200 % Text mit der größeren Schrift, aber ohne zweite Zeile)

#### Scenario: Überschrift wird durch die Metazeile beschrieben

- **WHEN** der Test die zugängliche Beschreibung der Überschrift und die Rolle der Metazeile prüft
- **THEN** trägt die Überschrift `aria-describedby="summary-identity"`, die Metazeile ist eine Gruppe mit voll ausgeschriebener Beschreibung (`Samstag`, `November`, `12 Minuten`), und es existiert keine zusätzliche Live-Region für dieselben Angaben
