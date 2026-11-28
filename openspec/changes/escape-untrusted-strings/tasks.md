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
- [ ] 3.3 Build-/Deployment-Pfad prüfen: `sh scripts/docker-build.sh` und ein Container-Start, danach `E2E_BASE_URL=… npx playwright test e2e/deployment.spec.js`; Verifikation: Setup lädt, Spracheingabe-Download startet, keine CSP-Verletzung im Container-Log. **Blockiert (Sandbox):** `docker compose` ist in dieser Session nicht ausführbar – das Compose-Plugin liegt unter `/usr/libexec/docker/cli-plugins`, das im aktiven nono-Profil nicht lesbar ist (Capability-Datei ohne `/usr/libexec`-Grant; `~/.docker` steht explizit auf der Deny-Liste). `nono why --self --path /usr/libexec/docker/cli-plugins --op read` scheitert an einem eigenen Fehler (`Path does not exist: /dev/stdout`), der Befund stammt aus `nono_status`/`NONO_CAP_FILE`. Kein Workaround versucht; Nachweis muss outside der Sandbox oder mit erweitertem Profil (`nono run --read /usr/libexec/docker …`) nachgeholt werden.

## 4. Sicherheits-Regression

- [x] 4.1 `app/e2e/security.spec.js` schreiben: Payload-Schläger über IndexedDB anlegen (Helfer in `app/e2e/helpers/`), Setup, Session (Voice-Mocks), Sessions-Liste und Statistik öffnen, `window.__xss`-Marker und Konsolen-Fehler prüfen; Verifikation: `cd app && npx playwright test e2e/security.spec.js` grün.
- [x] 4.2 Zweiten Payload mit Anführungszeichen/`onfocus=` und einen mit `</option>` abdecken; Verifikation: beide Szenarien im selben Spec grün, Literal in der Liste sichtbar.

## 5. Gate

- [x] 5.1 `cd app && npm run build && npm run test:e2e && npm test` — Build exit 0, E2E 0 failures (inklusive `security.spec.js`), Vitest grün. Gelaufen mit dem in den archivierten Changes dokumentierten Sandbox-Env: `export PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg" UV_NO_CONFIG=1` (varlock-Sandbox-Kopie wie im Pre-Commit-Hook; ohne sie scheitert `env-config.spec.js` mit `spawn varlock ENOENT` bzw. uv an `/etc/uv/uv.toml` EACCES). Ergebnis: Build exit 0; E2E 116 passed, 3 skipped (`deployment.spec.js` ohne `E2E_BASE_URL`), 0 failures; Vitest 381/381 (31 Dateien).
- [x] 5.2 `openspec validate escape-untrusted-strings --strict` erfolgreich; Verifikation: Exit 0.
