# Tasks

## 1. Escaping helper and unit tests

- [x] 1.1 Create `app/src/ui/escapeHtml.js` with `escapeHtml(value)` (`&`, `<`, `>`, `"`, `'`, `null`/`undefined` → empty string) and replace the local copy in `configView.js` with the import; verification: `app/src/ui/escapeHtml.test.js` covers all five characters, multiple occurrences and non-strings, existing `configView.test.js` stays green.
- [x] 1.2 Provide evidence that the helper is applied only once per render site (no double escaping in `configView`); verification: a name `Driver & 3W` appears unchanged in the club list.

## 2. Securing render sites

- [x] 2.1 `setupView.js`: build `<option>` elements via `document.createElement`/`textContent`/`dataset` instead of a template string; verification: vitest checks that a name `<b>Eisen</b>` stands as text in `option.textContent` and that no `b` child arises.
- [x] 2.2 `sessionView.js`, `sessionsView.js`, `statsView.js`: route every `clubName`/`clubName ?? …` use through `escapeHtml`, including `aria-label` and `data-id` contexts; verification: one vitest case per file with a payload name and assertion on literal + missing markup.
- [x] 2.3 `statsView.js`: escape the values of the shot editing (`value`, `data-id`); verification: vitest with a manipulated shot record produces no additional element.
- [x] 2.4 `main.js`: output start errors via `document.createElement('p')` + `textContent`; verification: `app/src/main.test.js` (or an existing test) with an error message containing markup finds pure text in `#app`.

## 3. Content Security Policy

- [x] 3.1 Insert the meta CSP into `app/index.html` per design, including `script-src 'self' 'wasm-unsafe-eval'`, `object-src 'none'`, `base-uri 'self'`, `worker-src 'self' blob:` and the `connect-src` exceptions; verification: `npm run build && npm run preview` loads the app without a CSP violation, and a manually injected `<img onerror>` is blocked (console).
- [x] 3.2 Check voice input and sync under the CSP: `npm run test:e2e -- voice-session voice-input voice-settings sync` green as well as `npm run dev` without CSP errors in the HMR client; verification: the console contains only expected Vite messages, no `Refused to …`.
- [x] 3.3 Check the build/deployment path: `sh scripts/docker-build.sh` and a container start, then `E2E_BASE_URL=… npx playwright test e2e/deployment.spec.js`; verification: setup loads, voice model download starts, no CSP violation in the container log. **Evidence (without compose, sandbox-compatible):** `docker compose` remains not executable in this session (plugin under `/usr/libexec/docker/cli-plugins` not readable in the nono profile), hence the same path with the legacy builder and a manually started stack: `DOCKER_BUILDKIT=0 docker build --build-arg WEDGE_BUILD_STAMP="a1e62fb <UTC>" --build-arg WEDGE_ALLOW_UNSTAMPED=0 -f app/Dockerfile …` and `DOCKER_BUILDKIT=0 docker build -f server/Dockerfile …`, both exit 0; server container with `--network-alias server`, volume on `/data`, `WEDGE_HOST=0.0.0.0`, `WEDGE_PORT=8000`, `WEDGE_DB_PATH=/data/wedge.db`, `WEDGE_ENV=production`, web container on port 18080 (values as in `docker-compose.yml`). `E2E_BASE_URL=http://localhost:18080 npx playwright test e2e/deployment.spec.js --grep "liefert App-Shell|proxyt"` → 2 passed (app shell/service worker/offline + Vosk ZIP, `/api/health` via Caddy); `e2e/security.spec.js` against the same image → 4 passed (CSP active also in the built image, payloads inert). The third scenario (`SQLite-Daten überleben eine Container-Neuerstellung`) internally calls `docker compose exec/up` and is therefore sandbox-blocked; the same assurance proven manually: probe written into `$WEDGE_DB_PATH` via `docker exec -e PROBE_VALUE=…`, server container re-created with the same volume, `/api/health` again 200 after 2 s, probe read back unchanged. Container, network and probe volume removed afterwards; no CSP message in the web log, only an expected 502 on `/api/health` during the deliberate server re-creation.

## 4. Security regression

- [x] 4.1 Write `app/e2e/security.spec.js`: create payload clubs via IndexedDB (helpers in `app/e2e/helpers/`), open setup, session (voice mocks), sessions list and statistics, check `window.__xss` markers and console errors; verification: `cd app && npx playwright test e2e/security.spec.js` green.
- [x] 4.2 Cover a second payload with quotation marks/`onfocus=` and one with `</option>`; verification: both scenarios green in the same spec, literal visible in the list.

## 5. Gate

- [x] 5.1 `cd app && npm run build && npm run test:e2e && npm test` — build exit 0, E2E 0 failures (including `security.spec.js`), vitest green. Run with the sandbox env documented in the archived changes: `export PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg" UV_NO_CONFIG=1` (varlock sandbox copy as in the pre-commit hook; without it `env-config.spec.js` fails with `spawn varlock ENOENT` or uv with EACCES on `/etc/uv/uv.toml`). Result: build exit 0; E2E 116 passed, 3 skipped (`deployment.spec.js` without `E2E_BASE_URL`), 0 failures; vitest 381/381 (31 files).
- [x] 5.2 `openspec validate escape-untrusted-strings --strict` succeeds; verification: exit 0.
