# Tasks

## 1. Escaping-Helfer und Unit-Tests

- [x] 1.1 `app/src/ui/escapeHtml.js` mit `escapeHtml(value)` anlegen (`&`, `<`, `>`, `"`, `'`, `null`/`undefined` → leerer String) und in `configView.js` die lokale Kopie durch den Import ersetzen; Verifikation: `app/src/ui/escapeHtml.test.js` deckt alle fünf Zeichen, mehrfaches Vorkommen und Nicht-Strings ab, bestehende `configView.test.js` bleibt grün.
- [x] 1.2 Nachweise führen, dass der Helfer nur einmal pro Render-Stelle angewandt wird (kein doppeltes Escaping in `configView`); Verifikation: ein Name `Driver & 3W` erscheint unverändert in der Schlägerliste.

## 2. Render-Stellen absichern

- [x] 2.1 `setupView.js`: `<option>`-Elemente per `document.createElement`/`textContent`/`dataset` bauen statt per Template-String; Verifikation: Vitest prüft, dass ein Name `<b>Eisen</b>` als Text im `option.textContent` steht und kein `b`-Kind entsteht.
- [x] 2.2 `sessionView.js`, `sessionsView.js`, `statsView.js`: jeden `clubName`/`clubName ?? …`-Einsatz durch `escapeHtml` führen, inklusive `aria-label`- und `data-id`-Kontexten; Verifikation: je ein Vitest-Fall pro Datei mit Payload-Namen und Assertion auf Literal + fehlendes Markup.
- [x] 2.3 `statsView.js`: Werte der Schlag-Bearbeitung (`value`, `data-id`) escapen; Verifikation: Vitest mit einem manipulierten Shot-Datensatz erzeugt kein zusätzliches Element.
- [x] 2.4 `main.js`: Startfehler per `document.createElement('p')` + `textContent` ausgeben; Verifikation: `app/src/main.test.js` (oder ein bestehender Test) mit einer Fehlermeldung, die Markup enthält, findet reinen Text im `#app`.

## 3. Content-Security-Policy

- [x] 3.1 Meta-CSP in `app/index.html` gemäß Design einsetzen, inklusive `script-src 'self' 'wasm-unsafe-eval'`, `object-src 'none'`, `base-uri 'self'`, `worker-src 'self' blob:` und der `connect-src`-Ausnahmen; Verifikation: `npm run build && npm run preview` lädt die App ohne CSP-Verletzung, und ein manuell eingeschleustes `<img onerror>` wird blockiert (Konsole).
- [x] 3.2 Spracheingabe und Sync unter CSP prüfen: `npm run test:e2e -- voice-session voice-input voice-settings sync` grün sowie `npm run dev` ohne CSP-Fehler im HMR-Client; Verifikation: Konsole enthält nur erwartete Vite-Meldungen, kein `Refused to …`.
- [x] 3.3 Build-/Deployment-Pfad prüfen: `sh scripts/docker-build.sh` und ein Container-Start, danach `E2E_BASE_URL=… npx playwright test e2e/deployment.spec.js`; Verifikation: Setup lädt, Spracheingabe-Download startet, keine CSP-Verletzung im Container-Log. **Nachweis (ohne Compose, Sandbox-kompatibel):** `docker compose` bleibt in dieser Session nicht ausführbar (Plugin unter `/usr/libexec/docker/cli-plugins` im nono-Profil nicht lesbar), deshalb derselbe Pfad mit dem Legacy-Builder und einem manuell gestarteten Stack: `DOCKER_BUILDKIT=0 docker build --build-arg WEDGE_BUILD_STAMP="a1e62fb <UTC>" --build-arg WEDGE_ALLOW_UNSTAMPED=0 -f app/Dockerfile …` und `DOCKER_BUILDKIT=0 docker build -f server/Dockerfile …`, beide Exit 0; Server-Container mit `--network-alias server`, Volume auf `/data`, `WEDGE_HOST=0.0.0.0`, `WEDGE_PORT=8000`, `WEDGE_DB_PATH=/data/wedge.db`, `WEDGE_ENV=production`, Web-Container auf Port 18080 (Werte wie `docker-compose.yml`). `E2E_BASE_URL=http://localhost:18080 npx playwright test e2e/deployment.spec.js --grep "liefert App-Shell|proxyt"` → 2 passed (App-Shell/Service-Worker/Offline + Vosk-ZIP, `/api/health` über Caddy); `e2e/security.spec.js` gegen dasselbe Image → 4 passed (CSP auch im gebauten Image aktiv, Payloads inert). Das dritte Szenario (`SQLite-Daten überleben eine Container-Neuerstellung`) ruft intern `docker compose exec/up` auf und ist damit sandbox-blockiert; dieselbe Zusicherung manuell belegt: Probe per `docker exec -e PROBE_VALUE=…` in `$WEDGE_DB_PATH` geschrieben, Server-Container mit demselben Volume neu erstellt, `/api/health` nach 2 s wieder 200, Probe unverändert zurückgelesen. Container-, Netz- und Probe-Volume danach entfernt; im Web-Log keine CSP-Meldung, nur ein erwarteter 502 auf `/api/health` während der bewussten Server-Neuerstellung.

## 4. Sicherheits-Regression

- [x] 4.1 `app/e2e/security.spec.js` schreiben: Payload-Schläger über IndexedDB anlegen (Helfer in `app/e2e/helpers/`), Setup, Session (Voice-Mocks), Sessions-Liste und Statistik öffnen, `window.__xss`-Marker und Konsolen-Fehler prüfen; Verifikation: `cd app && npx playwright test e2e/security.spec.js` grün.
- [x] 4.2 Zweiten Payload mit Anführungszeichen/`onfocus=` und einen mit `</option>` abdecken; Verifikation: beide Szenarien im selben Spec grün, Literal in der Liste sichtbar.

## 5. Gate

- [x] 5.1 `cd app && npm run build && npm run test:e2e && npm test` — Build exit 0, E2E 0 failures (inklusive `security.spec.js`), Vitest grün. Gelaufen mit dem in den archivierten Changes dokumentierten Sandbox-Env: `export PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg" UV_NO_CONFIG=1` (varlock-Sandbox-Kopie wie im Pre-Commit-Hook; ohne sie scheitert `env-config.spec.js` mit `spawn varlock ENOENT` bzw. uv an `/etc/uv/uv.toml` EACCES). Ergebnis: Build exit 0; E2E 116 passed, 3 skipped (`deployment.spec.js` ohne `E2E_BASE_URL`), 0 failures; Vitest 381/381 (31 Dateien).
- [x] 5.2 `openspec validate escape-untrusted-strings --strict` erfolgreich; Verifikation: Exit 0.
