# Wedge Game

Offline-first Golf-Distanztraining für das iPhone, mit Spracheingabe, optionaler Synchronisation auf einen eigenen Server und später ML-gestützten Ziel-Ansagen.

Das Projekt ist als Monorepo aufgebaut:

- `app/` – Progressive Web App (PWA) mit Vite (Vanilla-JS)
- `server/` – FastAPI-Backend und Trainings-Pipeline (Python via uv)

## Voraussetzungen

- Node.js ≥ 20
- [uv](https://docs.astral.sh/uv/) (Python-Package-Manager)
- [varlock](https://varlock.dev) als Standalone-Binary (keine npm-/Python-Abhängigkeit) – für Server, Tests und den optionalen Docker-varlock-Modus:

  ```bash
  curl -sSfL https://varlock.dev/install.sh | sh
  # alternativ: brew install dmno-dev/tap/varlock
  ```

- Docker mit Compose v2 (nur für das Deployment, siehe unten)

## Konfiguration (varlock)

Alle Projekt-Variablen stehen in der committeten [`.env.schema`](.env.schema) – mit Typ, Default und Beschreibung, aber ohne geheime Werte. Diese Datei ist die Konfigurations-Oberfläche für Menschen, Tools und AI-Agents; neue Variablen werden dort deklariert, bevor Code sie liest.

- **Server und Tests immer über `varlock run --` starten.** Das Präfix löst die Konfiguration auf, validiert sie und injiziert alle Variablen als plain Umgebungsvariablen. Ohne Präfix scheitert der Start mit einer klaren varlock-Meldung statt mit stillen Defaults. Server-/Test-Kommandos laufen aus dem Repo-Root; varlock findet das Schema dort, und relative Pfade wie der `WEDGE_DB_PATH`-Default (`server/data/wedge.db`) werden relativ zum Repo-Root aufgelöst.
- **Lokale Overrides** gehören in die gitignored `.env.local`. Im Dev-Workflow auf dem Host sensible Werte dort niemals im Klartext ablegen, sondern verschlüsseln:

  ```bash
  varlock encrypt --file .env.local
  ```

  Die Datei enthält danach nur noch `varlock("local:…")`-Referenzen; Klartext-Secret-Dateien existieren nicht.

  Für Docker gilt das **nicht**: Container haben kein Verschlüsselungs-Backend, deshalb enthält die in den Container gemountete `.env.local` plaintext-Werte (gitignored, read-only). Details unter „Deployment (Docker Compose)“.

- **Generiertes Env-Modul:** `server/src/server/env.py` wird bei jedem `varlock load`/`varlock run` aus dem Schema erzeugt und ist mitcommittet. Schema-Änderungen immer zusammen mit dem regenerierten Modul committen.
- **Leak-Schutz als Pre-Commit-Hook** blockiert Commits, die einen aufgelösten `@sensitive`-Wert im Klartext enthalten. Der Hook ist versioniert (`scripts/git-hooks/pre-commit`) und wird ins gemeinsame Git-Verzeichnis installiert; er gilt damit für master und alle Worktrees:

  ```bash
  sh scripts/install-hooks.sh
  ```

  Fehlt varlock oder verweigert die Umgebung (z. B. nono-Sandbox) die Ausführung, probiert der Hook automatisch eine erlaubte Kopie unter `~/.cache/varlock/bin` inklusive `XDG_CONFIG_HOME` und blockiert andernfalls mit Remediation. Bewusster Einzelfall: `WEDGE_SKIP_LEAK_SCAN=1 git commit …` überspringt den Scan mit lauter Warnung.

- **Agent-Skill:** Der Varlock-Skill für OpenCode liegt unter [`.opencode/skills/varlock/SKILL.md`](.opencode/skills/varlock/SKILL.md) und bringt Schema-Checkliste, CLI-Nutzung und `--agent`-Flags mit.

## Funktionen

- **Training:** Session mit Schläger, Distanz-Range, Modus Carry/Total und Fehlschlag-Schwelle; zufällige Ziel-Distanz per Sprachansage, Erfassung per Sprache oder Numpad, 3-Sekunden-Korrekturfenster und Session-Zusammenfassung mit Trefferquote und Ø-Abweichung (gesamt und pro Schläger). „Beenden“ steht in jedem Zustand im Session-Kopf, getrennt von der primären Aktion; Schläge lassen sich in der Zusammenfassung nachträglich bearbeiten oder löschen.
- **Verlauf:** Die Sessions-Liste ist der Hub mit Kennzahlenzeile („Sessions“, „Schläge“, „Innerhalb Schwelle“ – nur abgeschlossene Sessions, jeder Schlag gegen die Schwelle seiner eigenen Session), Einstellungen als sekundäre Fußaktion und einem Zurück-Chevron zum Setup. Offene Sessions, deren letzte Aktivität mehr als 24 Stunden zurückliegt, werden beim Start und beim Öffnen des Verlaufs lokal geschlossen; ein bereits als offen synchronisiertes Session-Ende reicht der nächste Sync per Session-Upsert nach.
- **Spracheingabe:** Deutsche und englische Vosk-Modelle laufen on-device über WebAssembly. Modelle werden nur auf ausdrücklichen Wunsch in den Einstellungen heruntergeladen (keines, eines oder beide), liegen dann im Offline-Cache und funktionieren nach dem Download ohne Netzwerk. Die Erkennung nutzt das Modell der UI-Sprache, sonst das zuletzt geladene; Zahlen-Parsing und Ansage folgen der Modell- bzw. UI-Sprache. Audio verlässt das Gerät nicht.
- **Einstellungen:** Index mit fünf Gruppen (Schläger, Einheit und Schwelle, Spracheingabe, Daten, Sync), je eine Unterseite mit Wert-Zusammenfassung; Einheit, Schwelle, Anzeigesprache und Spracheingabe speichern per Autosave, Sync nur explizit, Schläger mit sichtbarem Bearbeiten-Modus und Löschen samt Rückgängig.
- **Zweisprachige Oberfläche (Deutsch/Englisch):** Alle sichtbaren Texte kommen aus mitgelieferten Sprachkatalogen, folgen beim ersten Start der Browsersprache und lassen sich in den Einstellungen umschalten – offline und ohne Neuladen. Datums-, Zahlen- und Sortierformate wechseln mit; Nutzerdaten bleiben unübersetzt. Fehler- und Diagnosemeldungen sind dagegen immer englisch, auch bei deutscher Oberfläche.
- **Sync (optional, standardmäßig aus):** Auto-Sync beim App-Öffnen und am Session-Ende, manueller Sync, Verbindungstest, Keep-and-Mark und zwei Speichermodi mit Aufbewahrungsfrist. Die App bleibt ohne Sync vollständig lokal.
- **CSV-Export:** Einzelne Session in der Zusammenfassung oder alle lokal gespeicherten Sessions in den Einstellungen – vollständig offline, ein einheitliches 16-Spalten-Schema. Zusätzlich kann die App den Server-Bestand exportieren.
- **Offline-first PWA:** App-Shell und Sprach-Engine werden precached; alle Trainingsfunktionen laufen nach dem ersten Laden auch im Flugmodus. Sprachmodelle sind bewusste Nutzer-Downloads und offline erst nach dem Download verfügbar.

## Bedienung

### Navigation und URLs

Jeder Screen hat eine eigene URL. Geroutet wird über das Fragment, damit die App-Shell unter `/` precacht bleibt und Deep-Links auch offline ohne Server-Rewrite funktionieren.

| Screen | URL |
| --- | --- |
| Setup | `/` |
| Sessions-Liste | `#/sessions` |
| Laufende Session | `#/session/<id>` |
| Zusammenfassung | `#/statistik/<id>` |
| Einstellungen | `#/einstellungen` |
| Einstellungs-Unterseiten | `#/einstellungen/<slug>` (`schlaeger`, `einheit`, `sprache`, `daten`, `sync`) |

Browser Back/Forward stellen den vorherigen Screen samt URL wieder her; Back auf `/` verlässt die App. Reload und Deep-Link öffnen direkt den Ziel-Screen – auch offline: Einstellungen aus dem Entwurf, Session und Statistik aus IndexedDB; eine beendete oder automatisch geschlossene Session leitet auf ihre Zusammenfassung um, eine laufende wird fortgesetzt. In-App-Zurück (`#config-back`, `#back-to-setup`, `#stats-back`) geht einen vorhandenen Verlaufseintrag zurück und stapelt keinen neuen; auf einem Deep-Link ersetzt es den Eintrag durch das sinnvolle Ziel. Der Einstellungs-Index kehrt zu seinem Ursprung zurück (Setup, Sessions-Liste oder Zusammenfassung).

### Einstellungen

Die Einstellungen sind über den Button im Session-Setup, in der Sessions-Liste und in der Statistik erreichbar und öffnen als Index fünf Gruppenzeilen mit Wert-Zusammenfassung: **Schläger**, **Einheit und Schwelle**, **Spracheingabe**, **Daten** und **Sync**. Jede Zeile führt zu ihrer Unterseite; Zurück geht zum Index, aus dem Index zum Ausgangspunkt. Der Index hat keinen Speichern-Button.

**Autosave.** Einheit, Fehlschlag-Schwelle, Anzeigesprache und Spracheingabe speichern nach kurzer Eingabepause automatisch; eine „Gespeichert“-Zeile bestätigt es. Eine ungültige Schwelle bleibt im Feld stehen und blockiert nur ihr eigenes Speichern. **Sync** speichert weiterhin nur über seinen Speichern-Button; ein ungespeicherter Sync-Entwurf ist auf der Unterseite und in der Index-Zeile markiert. Nicht gespeicherte Entwürfe überleben Neu-Renders, Reloads und iOS-Tab-Restores; das Sync-Secret wird nie persistiert. Unten im Index steht der Build-Stempel.

**Anzeigesprache.** Auf „Einheit und Schwelle“ steht unter der Anzeige-Einheit die Auswahl **Anzeigesprache** mit den nativen Optionen „Deutsch“ und „English“. Ein Wechsel wirkt sofort auf den aktuellen Screen und alle folgenden, ohne Neuladen; die Auswahl wird dauerhaft gespeichert und die Index-Zusammenfassung nennt sie. Beim ersten Start ohne gespeicherte Auswahl folgt die App der Browsersprache (`de*` → Deutsch, sonst Englisch) und merkt sich das Ergebnis.

**Schläger.** `+ Hinzufügen` öffnet das Formular „Schläger hinzufügen“ mit der Aktion „Hinzufügen“. Ein Tippen auf eine Zeile öffnet den sichtbaren Bearbeiten-Modus „Schläger bearbeiten – <Name>“ mit „Abbrechen“ und „Änderungen speichern“; die Distanz wird in der Einheit gespeichert, in der sie eingegeben wurde. Löschen ist eine ruhige Zeilenaktion mit Bestätigung (Escape bricht ab) und einer Rückgängig-Snackbar, die den Schläger samt Historie wiederherstellt.

**Anzeige-Einheit.** Yards oder Meter. Gespeicherte Werte bleiben in ihrer Eingabeeinheit erhalten; umgerechnet wird nur für die Anzeige (1 Yard = 0,9144 m, gerundet auf ganze Zahlen).

**Fehlschlag-Schwelle.** Default für neue Sessions, bestehend aus Modus und Wert:

- `Absolut (Distanz)` erwartet eine ganze Zahl größer als 0 (Default 5 m; die Schwelle hat eine eigene Einheit und wird beim Session-Start exakt in die Session-Einheit umgerechnet).
- `Prozentual vom Ziel` erlaubt Dezimalwerte größer als 0, z. B. `7.5` für 7,5 % der Ziel-Distanz.

Ungültige Werte zeigen eine Fehlermeldung und blockieren das Speichern. Das Session-Setup befüllt Modus und Wert vor und erlaubt pro Session eine Abweichung; die Session speichert ihre Schwelle dauerhaft, spätere Änderungen der Einstellungen wirken nur auf neue Sessions.

**Spracheingabe.** Der Schalter **Spracheingabe** aktiviert die Erkennung, lädt aber kein Modell. Darunter steht die Liste **Sprachmodelle** mit je einer Zeile pro verfügbarem Modell (Deutsch, English): Status `Nicht geladen`, `Wird geladen … n %` oder `Geladen · <Größe>` und genau einer Aktion **Herunterladen** bzw. **Löschen**. Ein Download startet ausschließlich über diese Aktion, kommt vom eigenen App-Host (`/models/`) und landet im Offline-Cache `vosk-models`; ein frisch installiertes Gerät hat zunächst kein Modell. Die Erkennung nutzt das zur UI-Sprache passende geladene Modell, sonst das zuletzt geladene; das Zahlen-Parsing folgt der Sprache des verwendeten Modells. Ohne geladenes Modell bleibt das Mikrofon aktiv, und die erste Erkennung meldet das fehlende Modell (englischer Fehlertext) mit einem lokalisierten Link zu dieser Liste – ohne stillen Download.

**Build-Stempel.** Unten in den Einstellungen steht `Build: <kurzer Git-HEAD> <UTC-Build-Zeit>` (`#build-stamp`), dieselbe Angabe erscheint beim Start in der Konsole (`[wedge] build …`). Damit lässt sich prüfen, ob das Gerät wirklich den zuletzt deployten Stand ausführt.

### Session-Ablauf

Im Setup Schläger, Distanz-Range (aus dem Schläger vorbefüllt), Modus Carry/Total und Fehlschlag-Schwelle wählen und **Session starten**. Die erste Ziel-Distanz wird per TTS angesagt; danach hört die App bei aktivierter Spracheingabe kontinuierlich zu, während das Numpad als manuelle Alternative sichtbar bleibt.

Nach einem erkannten oder eingegebenen Wert läuft ein 3-Sekunden-Fenster: **Bestätigen** speichert sofort, **Korrigieren** verwirft den Entwurf und startet die Eingabe neu, Stille speichert automatisch. Anschließend wird die nächste Ziel-Distanz angesagt. **Beenden** steht in jedem Zustand im Session-Kopf, stoppt eine laufende Aufnahme und öffnet die Zusammenfassung. Dort lassen sich Schläge nachträglich bearbeiten oder löschen, die CSV der Session exportieren und über **Einstellungen** die Einstellungen öffnen; der Zurück-Chevron führt in die Sessions-Liste, nach dem Session-Ende ins Setup.

Eine offene Session, deren letzte Aktivität mehr als 24 Stunden zurückliegt, wird beim App-Start und beim Öffnen des Verlaufs automatisch geschlossen. `endedAt` ist dabei die letzte Aktivität (spätester Schlag, sonst Startzeit), nicht der Zeitpunkt des App-Starts; jüngere offene Sessions bleiben fortsetzbar.

### Sync

Sync ist standardmäßig **aus**; ohne aktivierten Sync unternimmt die App keine Netzwerkzugriffe für den Sync und arbeitet vollständig lokal. Zum Aktivieren **Sync aktivieren**, Server-URL und **Shared Secret** eintragen und speichern.

- **Server-URL:** vorbelegt mit `https://tincher.de`; Self-Hoster tragen ihre eigene URL ein. Eine leere URL bedeutet „nicht konfiguriert“. Es gibt keinen same-origin-Fallback auf `/api`; verwendet werden nur explizite `http(s)`-URLs.
- **Secret:** der Wert von `WEDGE_SYNC_SECRET` auf dem Server (deklariert in `.env.schema`). Der Health-Endpunkt ist offen, Sync und Export sind Bearer-geschützt.
- **Verbindung testen:** ruft `GET /api/health` auf und zeigt das Ergebnis nur in der Statuszeile. Der Test selbst speichert keine Einstellungen; ein fehlgeschlagener Test lässt alle lokalen Daten unverändert. Schlägt er fehl, bleiben URL und Secret im Formular erhalten (auch nach einem Reload); bei einem Neu-Render werden Fokus und Cursorposition nach Möglichkeit wiederhergestellt. Geprüft wird die Erreichbarkeit, nicht das Secret – ein falsches Secret fällt erst beim Sync oder Export als 401 auf. Ein erfolgreicher Test gilt als Server-Kontakt; im Modus „Minimal lokal“ kann danach die Aufbewahrung laufen.
- **Automatisch:** beim App-Öffnen und am Session-Ende, jeweils nur wenn Sync aktiviert, das Gerät online und mindestens ein Datensatz ausstehend ist. **Jetzt synchronisieren** kontaktiert den Server auch ohne ausstehende Daten (das ist der erfolgreiche Kontakt, den die Aufbewahrung braucht). Während eines Laufs ist kein zweiter Sync möglich.
- **Keep-and-Mark:** Der Server antwortet mit ACK-Listen; die App markiert exakt die bestätigten IDs lokal als `synced` und löscht im Sync nie Daten. Die Statuszeile zeigt ausstehende Datensätze, letzten Sync (Zeitpunkt und Anzahl) und das letzte Ergebnis. Fehler (offline, Timeout, 401, Serverfehler, ungültige Antwort) lassen alle lokalen Daten unverändert `pending`.
- **Speichermodus:** `Lokal zuerst` (Default) behält alles dauerhaft lokal. `Minimal lokal` entfernt synced Sessions, die älter als die Aufbewahrungsfrist sind (Default 30 Tage, ganzzahlig ab 0), samt ihren Schlägen – ausschließlich nach erfolgreichem Server-Kontakt und nur bei aktiviertem Sync. Unsynced Daten werden nie automatisch entfernt; ohne Server-Kontakt passiert nichts.

Serverseitig nimmt `POST /api/sync` Clubs, Sessions (inklusive Toleranzfeldern) und Schläge transaktional an. Die client-generierten IDs machen Wiederholungen idempotent; ohne konfiguriertes Secret wird jeder Sync abgelehnt (fail closed).

### CSV-Export

- **Einzelne Session:** Button **CSV exportieren** in der Session-Zusammenfassung; die Datei enthält genau die Schläge dieser Session (eine Session ohne Schläge ergibt eine reine Header-Datei). Dateiname: `wedge-session-<datum>.csv`, datiert nach dem Session-Start.
- **Alle lokal gespeicherten Sessions:** Button **Alle exportieren** in den Einstellungen; eine kombinierte Datei, neueste Session zuerst. Ohne Sessions erscheint nur ein Hinweis und es wird keine Datei erzeugt. Dateiname: `wedge-all-sessions-<datum>.csv`.
- **Offline:** Beide Exporte lesen ausschließlich aus IndexedDB und laden über Blob/Anchor herunter – kein Server beteiligt.

Beide Exporte nutzen dasselbe Schema: eine Zeile pro Schlag, Session-Metadaten pro Zeile wiederholt, 16 Spalten in dieser Reihenfolge:

```
session_started, session_ended, club, mode, range_min, range_max,
tolerance_mode, session_tolerance, tolerance_unit, shot_nr, target,
actual, deviation, unit, within_threshold, synced
```

`target`, `actual`, `deviation` und `unit` sind exakt die gespeicherten Rohwerte in der Einheit des Schlags – ohne Umrechnung und ohne Rundung; `deviation` ist `|actual − target|`. `tolerance_mode`, `session_tolerance` und `tolerance_unit` beschreiben die session-eigene Schwelle, `within_threshold` (`yes`/`no`) wird daraus exakt berechnet und ist unabhängig von den aktuellen Einstellungen. Format: Komma-getrennt, Punkt als Dezimalzeichen, ISO-8601-Zeitstempel, UTF-8 mit Header und RFC-4180-Quoting.

Der Server bietet denselben Export unter `GET /api/export` (gesamter Bestand, Sessions neueste zuerst) und `GET /api/export?session=<id>` (nur diese Session; unbekannte ID → 404). Beide verlangen `Authorization: Bearer <WEDGE_SYNC_SECRET>`; fehlendes oder falsches Secret sowie ein Server ohne konfiguriertes Secret ergeben 401 (fail closed). Die Dateien heißen `wedge-server-all-sessions-<datum>.csv` bzw. `wedge-server-session-<datum>.csv`. Bei konfiguriertem Sync (aktiviert, gültige URL, Secret) zeigt die App zusätzlich **Vom Server exportieren**; der Einzel-Export bleibt API-only.

## Entwicklung

### App

```bash
cd app
npm install
npm run dev
```

Der Dev-Server läuft unter http://localhost:5173/.

Produktions-Build und Preview:

```bash
cd app
npm run build
npm run preview
```

Tests:

```bash
cd app
npm test            # Unit-Tests für Logik, Repos und State Machine
npm run test:e2e    # Playwright-E2E-Tests für kritische UI-Flows
```

### Sprache (i18n)

Die Oberfläche ist zweisprachig (Deutsch/Englisch). Alle sichtbaren Texte – Screens, Buttons, Hinweise, Statusmeldungen, Aria-Labels und die Boot-Shell – stammen aus Katalogen, die mit dem App-Bundle ausgeliefert werden (kein Netzwerkabruf; fehlende Schlüssel fallen auf Englisch zurück). Ausnahme: Fehler- und Diagnosemeldungen sind in jeder Oberflächensprache englisch.

- `app/src/i18n/index.js` – i18next-Instanz (`language`, `t()`), Sprachauflösung (gespeicherte Wahl → Browsersprache → Englisch) und `changeLanguage()` (setzt auch `<html lang>`).
- `app/src/i18n/locales/de.json`, `app/src/i18n/locales/en.json` – die Kataloge, hierarchisch nach Screen (`setup.*`, `session.*`, `config.unit.*`, …).
- `app/src/i18n/locales/errors.json` – die **einzige englische Quelle** für Fehler und Diagnosen (`errors.*`). Sie wird beim Init in beide Sprachressourcen gemerged, sodass deutsche und englische Oberfläche denselben Text zeigen; ein Struktur-Test verbietet deutsche Fehlertexte und einen zweiten `errors`-Baum in `de.json`/`en.json`.
- `app/src/i18n/format.js` – `formatDate`/`formatNumber` mit der aktiven Sprache; feste `de-DE`-Literale gibt es nicht mehr.
- `app/public/boot.js` – eigene, eingebettete Kopie der Boot-Texte (klassisches Skript ohne Imports); ein Unit-Test hält sie mit den Katalogen synchron.

**Neuen String hinzufügen:** Schlüssel in **beide** Kataloge eintragen (gleiche Struktur, Pluralformen als `_one`/`_other`), im Code `t('bereich.schluessel', { … })` verwenden. **Fehler-/Diagnosetext?** Nur in `errors.json` unter `errors.*` eintragen (englisch), nie in `de.json`/`en.json`; Buttons und Labels bleiben im lokalisierten Katalog (z. B. `common.reload`). Der Paritäts-Test vergleicht die Schlüsselmengen rekursiv und schlägt bei einer Lücke fehl:

```bash
cd app && npx vitest run src/i18n/index.test.js
# bzw. alle Unit-Tests inkl. Parität:
cd app && npm test
```

**Neue Sprache:** JSON-Katalog unter `app/src/i18n/locales/` anlegen, in `app/src/i18n/index.js` als Ressource registrieren und in `SUPPORTED_LANGUAGES` aufnehmen (Sprachauswahl und `lang`-Attribut folgen automatisch). Die E2E-Suite pinnt Deutsch über `app/e2e/helpers/lang.js`; `app/e2e/i18n.spec.js` prüft Umschaltung und Formate.

**Bewusst nicht übersetzt:** Der CSV-Export bleibt englisch (einheitliches Spalten-Schema), Server-Fehlermeldungen sind immer englisch (siehe [Server](#server)), und Voice-Grammatik/Sprachmodell folgen `voice-multilingual-models`. Nutzerdaten (Clubnamen, Session-Titel, Werte) werden nie übersetzt.

### iPhone-Offline-Test

iOS Safari lädt Service-Worker nur in einem **sicheren Kontext** (HTTPS oder `localhost`). Damit die App auf dem iPhone offline funktioniert, muss sie über HTTPS erreichbar sein.

Die HTTPS-Preview lädt Zertifikat und Key aus `app/certs/` (`cert.pem`/`key.pem`, gitignored). Falls noch keine Zertifikate existieren, zuerst die lokale CA und das Server-Zertifikat erzeugen – die Befehle stehen in [AGENTS.md](AGENTS.md#zertifikats-setup-https-preview).

```bash
cd app
npm run preview:https -- --host 0.0.0.0 --port 4173
```

Damit Safari dem Zertifikat vertraut, einmalig `app/certs/ca-cert.cer` auf dem iPhone installieren (z. B. per AirDrop) und unter **Einstellungen → Allgemein → Info → Zertifikatsvertrauenseinstellungen** das volle Vertrauen für „Wedge Game Local CA“ aktivieren.

Dann im iPhone-Safari eine Adresse aus den SANs des Zertifikats öffnen, z. B. `https://wedge.local:4173/` oder `https://192.168.178.198:4173/` (siehe `app/certs/san.cnf`).

Sobald die App einmal geladen wurde, installiert der Service-Worker die App-Shell und die Sprach-Engine. Sprachmodelle werden erst über die Modell-Liste heruntergeladen; danach funktioniert auch die Spracheingabe im Flugmodus und nach App-Neustart.

### Server

```bash
# aus dem Repo-Root
uv sync --project server
varlock run -- uv run --project server uvicorn server.api:create_app --factory --host 127.0.0.1 --port 8000
```

Der API-Server läuft unter http://localhost:8000/. Der Health-Check ist unter `/api/health` erreichbar. Host, Port und DB-Pfad lassen sich über die in `.env.schema` deklarierten Variablen (`WEDGE_HOST`, `WEDGE_PORT`, `WEDGE_DB_PATH`) überschreiben – als plain Umgebungsvariablen vor dem `varlock run`-Aufruf.

**Sprache der Server-Meldungen:** Nutzersichtbare Fehlertexte der API (die `detail`-Felder von 401 und 404) sind immer englisch und liegen ausschließlich im Katalog `server/src/server/messages.py`. Es gibt keine Sprachverhandlung: Der Server wertet `Accept-Language` nicht aus, es gibt keinen Default und keine Übersetzung, und die App sendet den Header bei Sync, Verbindungstest (`/api/health`) und Server-Export nicht. Statuscode, Header und Antwortstruktur sind für alle Requests identisch; CSV-Inhalte und Dateinamen bleiben bewusst Englisch (einheitliches Spalten-Schema), und FastAPI-Standardmeldungen (422-Feldvalidierung) sind nicht Teil des Katalogs. Die deutsche Oberfläche zeigt damit deutsche Beschriftungen und englische Fehlertexte.

Server-Tests:

```bash
varlock run -- uv run --project server pytest
```

### Deployment (Docker Compose)

Der Stack besteht aus drei Containern: **Caddy** liefert den Produktions-Build der PWA aus und proxyt `/api/*` same-origin an **FastAPI**; im Default-Start laufen nur diese beiden. Der dritte Container, **cloudflared**, verbindet den Stack per Cloudflare Tunnel mit dem Internet und startet ausschließlich über das Compose-Profil `tunnel`. Die SQLite-Datei liegt im benannten Volume `wedge-data` (`WEDGE_DB_PATH=/data/wedge.db`). Voraussetzung ist Docker mit Compose v2.

```bash
# aus dem Repo-Root – lokaler/dev Betrieb ohne Tunnel
sh scripts/docker-build.sh
docker compose up -d
curl http://localhost:8080/api/health   # {"status":"ok"}

# Produktion mit öffentlichem Tunnel (WEDGE_TUNNEL_TOKEN in der .env)
sh scripts/docker-build.sh
docker compose --profile tunnel up -d
docker compose ps                       # web, server und cloudflared
```

- **Build-Stempel:** `sh scripts/docker-build.sh` stempelt den Web-Build mit „`<kurzer HEAD> <UTC>`“ aus dem aktuellen Checkout (funktioniert auch im detached HEAD). Nur so nennt der Footer der Einstellungen den Commit, der wirklich im Image läuft: der Build-Kontext enthält kein `.git` (`.dockerignore`), deshalb kann der Container den HEAD nicht selbst lesen. Ein direktes `docker compose build` **bricht jetzt bewusst ab** (Guard in `app/Dockerfile` via `scripts/check-build-stamp.sh`): ohne Stempel zeigt der Footer „Build: unknown“, und eine veraltete precache-Shell wäre nicht mehr vom aktuellen Build zu unterscheiden. Für ein absichtlich ungestempeltes Entwicklungs-Image: `WEDGE_ALLOW_UNSTAMPED=1 docker compose build` (bzw. `WEDGE_ALLOW_UNSTAMPED=1 sh scripts/docker-build.sh`, wenn kein git vorhanden ist). Ohne git warnt das Skript und bricht ab, außer `WEDGE_ALLOW_UNSTAMPED=1` macht den ungestempelten Build zur bewussten Entscheidung. Eine veraltete precache-Shell auf dem iPhone erkennt man, indem man den Footer-Stempel mit dem deployten Commit vergleicht. Nach einem `docker compose restart` (ohne Rebuild) läuft weiterhin das alte Image – neu bauen und `up -d` ausführen.
- **Nur Loopback-Port:** `WEDGE_HTTP_PORT` (Default `8080`, deklariert in `.env.schema`) wird ausschließlich an `127.0.0.1` gebunden – lokale Prüfungen und die E2E-Suite erreichen ihn, das Gastnetz nicht. Der Server-Container bleibt intern. Öffentliche Erreichbarkeit kommt allein über den Tunnel-Container; Caddy lauscht bewusst nur auf `:80` und erzwingt keine HTTPS-Weiterleitung – so entsteht hinter dem Terminierer kein Redirect-Loop. Für Direktzugriff von einem anderen Gerät dient ein SSH-Port-Forward über Tailscale statt einer LAN-Bindung.
- **Konfiguration:** `WEDGE_HOST`, `WEDGE_PORT`, `WEDGE_DB_PATH`, `WEDGE_ENV` als plain Umgebungsvariablen (Shell oder gitignorierte `.env` neben dem Compose-File). Ohne Overrides gelten container-taugliche Defaults: `0.0.0.0`, `8000`, `/data/wedge.db`, `production`.
- **Secrets:** `WEDGE_SYNC_SECRET` und `WEDGE_TUNNEL_TOKEN` in die gitignorierte `.env` schreiben (Compose reicht sie per `env_file` bzw. als Umgebungsvariable in den jeweiligen Container) oder als Shell-Variable setzen. Weder Compose-Dateien noch Images enthalten einen Secret-Wert.
- **Volume:** `docker compose down` behält das Volume, `docker compose down -v` löscht es. Persistenz prüfen:

  ```bash
  docker compose exec -T server python -c '
  import sqlite3
  con = sqlite3.connect("/data/wedge.db")
  con.execute("CREATE TABLE IF NOT EXISTS probe (v TEXT)")
  con.execute("INSERT INTO probe VALUES (\"persist\")")
  con.commit()'
  docker compose up -d --force-recreate server
  docker compose exec -T server python -c '
  import sqlite3
  print(sqlite3.connect("/data/wedge.db").execute("SELECT * FROM probe").fetchall())'
  ```

- **Nach Codeänderungen:** `sh scripts/docker-build.sh && docker compose up -d` (der Stempel-Schritt, siehe Build-Stempel oben). `--force-recreate` ersetzt Container, ohne das Volume zu verlieren. Ein `docker compose restart` startet nur die vorhandenen Container neu und **baut nichts neu** – Änderungen an App oder Server bleiben dann unsichtbar, der alte Build läuft weiter. Ein direktes `docker compose build` bricht ohne Build-Stempel ab (Guard in `app/Dockerfile`); `WEDGE_ALLOW_UNSTAMPED=1 docker compose build` erlaubt bewusst einen ungestempelten Entwicklungs-Build.

**Optionaler varlock-Modus** (Schema-Validierung beim Start + Redaktion sensibler Werte in den Logs):

```bash
touch .env.local   # einmalig; unverschlüsselte Werte/Overrides eintragen (gitignored)
sh scripts/docker-build.sh -f docker-compose.yml -f docker-compose.varlock.yml
docker compose -f docker-compose.yml -f docker-compose.varlock.yml up -d
```

Das Override tauscht ausschließlich den Server-Entrypoint (`varlock run -- /usr/local/bin/wedge-server`) und mountet `.env.schema` + `.env.local` read-only. Ein ungültiger Wert verhindert den Start mit benannter Fehlermeldung; `@sensitive`-Werte erscheinen in den Logs redigiert (`▒`). Das varlock-Binary wird aus dem versionierten Image `ghcr.io/dmno-dev/varlock:1.25.0` ins Server-Image kopiert (kein curl/Node); die App-Images enthalten kein varlock. Im Plain-Modus arbeitet ein kleiner Entrypoint-Adapter (`server/src/server/container_entrypoint.py`) mit denselben Werten – der App-Code ist in beiden Modi identisch.

- **Werte im Container sind plaintext:** Der varlock-Modus bringt Schema-Validierung beim Start und Log-Redaktion – **keine Verschlüsselung at rest**. Container haben kein Verschlüsselungs-Backend; varlock weicht dort auf einen flüchtigen Datei-Key aus. Host-verschlüsselte Werte (`varlock("local:…")`) scheitern deshalb mit `Decryption failed`, und der Container startet in einer Crash-Schleife. Die Docker-gemountete `.env.local` (oder die plain `.env`) enthält die Werte daher unverschlüsselt; sie ist gitignored, read-only gemountet und verlässt den Host nicht.
- **Grenze des Secrets:** Das Sync-Secret liegt zur Laufzeit im Prozessspeicher (unvermeidbar für ein inbound Secret); varlock schützt es in Logs und in der Agent-Oberfläche. Dev und Prod nutzen unterschiedliche Secret-Werte.

**Cloudflare-Tunnel (öffentlicher Betrieb):** Der Tunnel ist der dritte Compose-Service `cloudflared` (Profil `tunnel`, Image `cloudflare/cloudflared:2026.11.2`, kein veröffentlichter Port). Er ist token-basiert und remotely-managed: Ingress-Regeln liegen im Cloudflare-Dashboard, im Repo steht nur das Token.

1. **Tunnel anlegen:** Im Zero Trust Dashboard unter *Networks → Tunnels* einen Tunnel erzeugen und das Token kopieren.
2. **Token hinterlegen:** `WEDGE_TUNNEL_TOKEN=<token>` in die gitignorierte `.env` neben dem Compose-File schreiben (nie committen; `.env.schema` deklariert die Variable nur).
3. **Ingress-Regel:** Public Hostname → Service `HTTP` → `web:80`. Der Soll-Zustand `http://web:80` steht zusätzlich als Label `wedge.tunnel.ingress` am Service; der Deployment-Smoke prüft ihn, cloudflared selbst liest nur das Token.
4. **Starten und prüfen:**

   ```bash
   sh scripts/docker-build.sh
   docker compose --profile tunnel up -d
   docker compose ps          # web, server und cloudflared; cloudflared ohne Ports
   ```

   Im Dashboard muss genau ein Connector des Tunnels gesund sein; der öffentliche Hostname liefert die App.
5. **Alten host-weiten Dienst deaktivieren:** Läuft `cloudflared` noch als systemd- oder ad-hoc-Prozess, `systemctl disable --now cloudflared` (bzw. den Dienst stoppen) – sonst bedienen zwei Connectoren denselben Tunnel.

- **Fehlender Token:** Der Tunnel-Container startet nicht bzw. bricht sofort ab; `docker compose --profile tunnel up -d` ohne `WEDGE_TUNNEL_TOKEN` zeigt in den Logs des Containers den cloudflared-Fehler, statt still ohne Tunnel weiterzulaufen. `docker compose up -d` ohne Profil ist davon unberührt und startet weiterhin nur `web` und `server`.
- **Rollback:** `docker compose --profile tunnel down` stoppt den Tunnel; `web` und `server` laufen weiter, `curl http://localhost:8080/api/health` bleibt grün, der öffentliche Hostname antwortet nicht mehr.
- **Grenze:** DNS, Public Hostname, Edge-Einstellungen (WAF, Access) und die Ingress-Regeln bleiben im Dashboard; ein späterer Wechsel auf eine lokale `config.yml` wäre ein eigener Change. Der Token ist für jeden mit Docker-/Root-Zugriff auf der VM lesbar – unvermeidbar für ein Runtime-Secret.

### Troubleshooting: Der Browser zeigt noch den alten Build

`docker compose restart` baut nichts neu; nach Codeänderungen immer `sh scripts/docker-build.sh && docker compose up -d` verwenden (siehe oben). Ob der Browser oder die installierte PWA wirklich den neuen Stand ausführt, zeigt der Build-Stempel unten in den Einstellungen. Ohne Blick in die App prüft dieser One-Liner das ausgelieferte Index-Asset:

```bash
curl -s https://dein-server.example/ \
  | grep -oE '/assets/index-[A-Za-z0-9_-]+\.js' | head -n 1 \
  | xargs -I{} curl -s "https://dein-server.example{}" \
  | grep -oE '[0-9a-f]{7} [0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+Z|preventScroll' | sort -u
```

Erwartet wird der aktuelle `git rev-parse --short HEAD` mit UTC-Build-Zeit; `preventScroll` bestätigt den Settings-Draft-Fix im Bundle. Fehlt beides, liefert der Edge oder Browser noch ein altes `index.html`: bei Cloudflare den Cache für `/` bzw. `index.html` purgen, die installierte PWA einmal vollständig schließen und neu öffnen (der Service Worker lädt `sw.js` mit `updateViaCache: 'none'`) und die Seite neu laden.

## Projektstruktur

- `.env.schema` – deklarierte Projektkonfiguration (Typen, Defaults, Sensitivität; keine Secrets)
- `app/` – Vite-PWA mit Service-Worker und Manifest
- `app/src/i18n/` – i18next-Instanz, Sprachkataloge (`locales/de.json`, `locales/en.json`), englischer Fehlerkatalog (`locales/errors.json`) und Format-Helfer
- `server/src/server/api/` – FastAPI-App-Factory und Endpunkte
- `server/src/server/env.py` – generiertes, typisiertes Env-Modul (aus `.env.schema`)
- `server/src/server/training/` – Platzhalter für die ML-Trainings-Pipeline
- `server/data/` – SQLite-Datenbank (gitignored, außer `.gitkeep`)
- `server/models/` – ML-Modelle (gitignored, außer `.gitkeep`)

## Konventionen

- In `app/` wird bewusst kein JS-Framework verwendet.
- Python-Abhängigkeiten werden ausschließlich über `uv` verwaltet.
- Commits sind klein und fokussiert.
