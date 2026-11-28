# Roadmap: Setup-Kritik → Pre-Shot-Karte

Stand: 2026-11-28. Koordinationsdokument für eine Lead-Session, die die Umsetzung der Impeccable-Kritik der ersten Seite (Setup, `app/src/ui/setupView.js`, **17/40**) steuert. Die inhaltlichen Verträge stehen in den drei Changes; dieses Dokument beschreibt Reihenfolge, Abhängigkeiten, Datei-Eigentum, Gates und Eskalation.

Quelle der Kritik: `openspec/changes/setup-pre-shot-card/proposal.md` (Why). Die Kritik selbst wurde nicht persistiert, weil die Impeccable-Engine in dieser Umgebung fehlt (`impeccable detect` / `critique-storage` exit 127); die Belege sind Messungen aus Chromium bei 390×844, 375×812, 320×568, 844×390 sowie 20 px/32 px Wurzel-Schrift, Screenshots unter `/home/joel/.cache/opencode/tmp/opencode/wedge-shots/`.

## 1. Auftrag und feste Entscheidungen

Der Nutzer hat entschieden:

- **Hierarchie zuerst:** Die Range wird der Blickfang; die startende Session ist in einem Blick prüfbar.
- **Start-Pfad neu gedacht:** Ein-Tipp-Start aus der letzten Session; Setup bestätigt, statt zu konfigurieren.
- **Scope: alles**, inklusive der Minor Observations, aufgeteilt in mehrere Changes.
- **Toleranz bleibt eine Session-Fähigkeit**, wandert aber hinter ein Disclosure und wird read-only mit exaktem Wert angezeigt (nicht entfernt).
- **Sichtbares Label „Toleranz“** für den konfigurierten Wert; der KPI-Text „Innerhalb Schwelle“ im Verlauf bleibt unverändert.

Diese Punkte sind nicht neu zu verhandeln. Wer sie ändern will, eskaliert an den Nutzer.

## 2. Status

| Change | Tasks | Artefakte | Validierung | Stand |
| --- | --- | --- | --- | --- |
| `escape-untrusted-strings` | 13 | 4/4 | `--strict` grün | Planung fertig, Umsetzung offen |
| `setup-pre-shot-card` | 23 | 4/4 | `--strict` grün | Planung fertig, Umsetzung offen |
| `startup-weight-and-boot` | 15 | 4/4 | `--strict` grün | Planung fertig, Umsetzung offen |

Alle drei liegen als Verzeichnis unter `openspec/changes/<name>/` mit `proposal.md`, `specs/**/spec.md`, `design.md`, `tasks.md`. Kein App-Code wurde bisher geändert.

## 3. Abhängigkeitsgraph

```
escape-untrusted-strings ──> setup-pre-shot-card ──> startup-weight-and-boot
        (P0, allein)              (UI/Start-Pfad)          (Boot + Voice-Gewicht)
              │                                                │
              └──────────── teilt main.js/index.html ──────────┘
```

- **`escape-untrusted-strings` zuerst.** Es ist klein, unabhängig und behebt eine bestätigte Codeausführung. Es legt außerdem den `textContent`-Pfad in `main.js` an, auf dem `startup-weight-and-boot` seine Fehlerfläche aufbaut.
- **`setup-pre-shot-card` danach.** Es baut `setupView.js` neu; das Escaping aus Change 1 muss dabei erhalten bleiben (Optionen per DOM, kein Template-String für den Namen).
- **`startup-weight-and-boot` zuletzt.** Es fasst `index.html`, `main.js`, `app.js` und die Voice-Module an – dieselben Dateien, die Change 1 und 2 bereits berühren. Zuletzt minimiert Konflikte.

## 4. Umsetzungs-Reihenfolge

| # | Change | Arbeitspakete (aus `tasks.md`) | Warum jetzt |
| --- | --- | --- | --- |
| 1 | `escape-untrusted-strings` | 1 Escaping-Helfer · 2 Render-Stellen · 3 CSP · 4 Sicherheits-Spec · 5 Gate | Blockiert jede Weitergabe; keine Abhängigkeit; kleinster Diff |
| 2 | `setup-pre-shot-card` | 1 Setup-Zustand · 2 Karte · 3 Disclosure/Toleranz · 4 Validierung/Start · 5 Gestaltung/DESIGN · 6 E2E · 7 Abschluss | Größter Nutzen; definiert die Struktur, in die Change 3 seine Boot-Fläche einpasst |
| 3 | `startup-weight-and-boot` | 1 Boot-Shell · 2 Statuszeile · 3 Voice-Entkopplung · 4 Precache/Offline · 5 E2E · 6 Gate | Baut auf Change 1 (Fehlertext-Pfad) auf und teilt `app.js`/`style.css` mit Change 2 – deshalb zuletzt |

### Erlaubte Parallelisierung

Nachdem Change 1 gemergt ist, kann eine zweite Session **nur** die Voice-Entkopplung aus Change 3 vorziehen (`startup-weight-and-boot` Tasks 3.1, 3.2 und 4.1) – `app/src/voice/asr.js` und die neuen `voice/*`-Module sind zu Change 2 disjoint. Alles andere (Boot-Shell, `main.js`, `style.css`, `app.js`, `index.html`) läuft strikt sequenziell. Bei Zweifeln: sequenziell.

## 5. Datei-Eigentum (Konfliktmatrix)

| Datei | Change 1 | Change 2 | Change 3 | Regel |
| --- | --- | --- | --- | --- |
| `app/src/ui/setupView.js` | Optionen per DOM, `escapeHtml` | Neubau der Karte | – | Change 2 darf Change 1 nicht zurückdrehen; Test aus Change 1 bleibt grün |
| `app/src/ui/sessionView.js`, `sessionsView.js`, `statsView.js` | `escapeHtml` | `statsView`-Label „Toleranz“ | – | Change 2 rebased auf Change 1 |
| `app/src/ui/configView.js` | Import statt lokaler Helfer | Label/Hinweis „Toleranz“ | – | Reihenfolge 1 → 2 |
| `app/src/main.js` | `err.message` als Text | – | `__wedgeBooted`, Fehlerfläche | Change 3 baut auf Change 1 auf |
| `app/index.html` | Meta-CSP | `viewport-fit=cover` | Boot-Shell + `boot.js` | Change 3 ergänzt, CSP bleibt |
| `app/src/style.css` | – | Karte, Segmente, Fuß, Reflow | Boot-/Fehlerfläche | Change 3 nur additiv; nach Change 2 |
| `app/src/ui/app.js` | – | Setup-Zustand, Start-Guard, Fuß-Navigation | Status-Copy, Lazy-Voice | Change 3 nach Change 2 |
| `app/src/voice/*` | – | – | dynamischer Vosk-Import, `voiceRuntime` | Parallel zu Change 2 möglich |
| `DESIGN.md` | – | Karte, Segmente, Fuß | – | Ein Autor, Change 2 |
| `app/e2e/*` | neu `security.spec.js` | neu `setup-card.spec.js` + Anpassungen | neu `startup.spec.js` + 3 Specs | Nach jedem Code-Change die betroffenen Specs laufen lassen |

## 6. Gates und Verifikation

**Pro Arbeitsgruppe:** `cd app && npm test` (Vitest, schnell) und die im Task genannte Einzel-Spec.

**Pro Change (Pflicht, exakt):**

```bash
cd app && npm run build && npm run test:e2e && npm test
openspec validate <change> --strict
```

**Zusätzliche Nachweise:**

- `escape-untrusted-strings`: `security.spec.js` beweist, dass kein Payload ausgeführt wird; CSP-Konsole ohne Verletzung in Dev **und** Preview; `sh scripts/docker-build.sh` + `deployment.spec.js` gegen den Container.
- `setup-pre-shot-card`: Screenshots 390×844, 320×700, 390/32 px; Start-Aktion ohne Scrollen sichtbar; `scrollWidth === clientWidth` bei 320 und 200 % Text; Toleranzzeile zeigt exakt den gespeicherten Wert.
- `startup-weight-and-boot`: `dist/sw.js` enthält den `vosk-browser-*.js`-Chunk; `offline.spec.js` grün; auf `/` keine Vosk-/Modell-Anfrage; Ansage vor dem `await` (manueller iPhone-Test).

**Gesamt-Gate vor dem Abschluss:** alle drei Changes umgesetzt, `cd app && npm run build && npm run test:e2e && npm test` grün auf dem letzten Commit, `openspec list` zeigt keine offenen Tasks der drei Changes, alle drei validiert.

## 7. Koordinationsprotokoll

- **Eine Session pro Change.** Die Lead-Session koordiniert, prüft Gates und committet; sie implementiert nicht parallel denselben Change.
- **Commit-Regel:** klein und fokussiert, ein Commit pro Task-Gruppe (Repo-Konvention). Pre-Commit-Hook (`scripts/install-hooks.sh`) muss installiert sein; er blockiert Secret-Funde fail closed.
- **Reihenfolge der Archivierung:** nach jedem grünen Change `/opsx-archive <name>` – Change 1 zuerst, dann 2, dann 3. Archivieren aktualisiert die Haupt-Specs; wer später rebased, liest die aktualisierten Specs, nicht die Deltas.
- **Kein stilles Abschneiden:** Wenn eine bestehende E2E-Zusicherung durch das neue Setup nicht mehr passt, wird sie im selben Commit angepasst und im Task vermerkt – nie gelöscht, um grün zu werden.
- **Spec-first bei Abweichung:** Weicht die Umsetzung inhaltlich ab (z. B. Toleranz doch wieder sichtbar, Segmentauswahl als `<select>`), erst die Delta-Spec ändern, dann implementieren.
- **Lead-Report:** pro Change eine Zeile in Abschnitt 9 (Status, Commit, Gate-Ergebnis, offene Punkte).

## 8. Eskalation an den Nutzer

Diese Punkte kann die Lead-Session nicht allein entscheiden:

1. **iPhone-Test der Sprachschleife** nach Change 3: Ansage hörbar, Aufnahme startet danach, Flugmodus. Nicht automatisierbar; braucht das Gerät.
2. **Optische Abnahme** der Karte (Screenshots 390/320/200 %) – es gibt keinen Detektor, die Kritik war rein manuell.
3. **Änderung der festen Entscheidungen** aus Abschnitt 1 (Toleranz-Term, Disclosure statt Entfernen, Ein-Tipp-Start).
4. **CSP-Aufweichung**, falls Vosk/WASM mehr als `'wasm-unsafe-eval'`/`worker-src blob:` braucht: nur mit Notiz in `design.md` und Blick des Nutzers.
5. **Neue Produktfakten** (z. B. „zuletzt benutzter Schläger“ anders definiert als „letzte abgeschlossene Session“) – die Spec sagt Letzteres.

## 9. Statusboard (von der Lead-Session zu pflegen)

| Change | Owner | Status | Letzter Gate-Lauf | Offen |
| --- | --- | --- | --- | --- |
| `escape-untrusted-strings` | `Change-1-Session (deepseek-v4.1-flash)` | `umgesetzt, archiviert` | `2026-11-28 · 9193dc5 · Build 0 · E2E 116/3 skipped · Vitest 381 · validate grün` | `– (3.3 ohne Compose belegt; deployment-Test 3 manuell äquivalent)` |
| `setup-pre-shot-card` | `Change-2-Session (deepseek-v4.1-flash)` | `umgesetzt, archiviert` | `2026-11-28 · 75669e3 · Build 0 · E2E 128/3 skipped · Vitest 414 · validate grün` | `– (optische Abnahme gesammelt am Ende; iPhone-Safe-Area beim Nutzer)` |
| `startup-weight-and-boot` | `Change-3-Session (deepseek-v4.1-flash)` | `umgesetzt, Gate grün; iPhone-Test offen` | `2026-11-28 · 158a4a6 · Build 0 · E2E 133/3 skipped · Vitest 432 · validate grün · Precache/CSP geprüft` | `3.4 iPhone-Test (Ansage/Aufnahme/Flugmodus) + optische Abnahme; Archivierung danach` |

## 10. Bekannte Risiken

- **E2E-Churn:** `session-tolerance.spec.js` und die Navigations-Specs hängen an Kopfaktionen und Toleranzfeldern. Die IDs bleiben, die Disclosure ist neu – Change 2 Task 6.2 listet alle Dateien.
- **Vorbelegung „letzte Session“:** falsch verstandene Defaults sind der teuerste Fehler. Die Karte muss Herkunft, Schläger, Range und Toleranz sichtbar nennen; „Wie letzte Session“ ist die einzige stille Annahme und deshalb benannt.
- **iOS-Geste:** Ein `await` vor `speechSynthesis.speak()` kann die Ansage stumm machen. Change 3 Design Entscheidung 4 ist bindend.
- **Precache:** Der dynamische Vosk-Chunk muss im Precache landen; sonst bricht die Offline-Spracheingabe. Build-Check und `offline.spec.js` sind Gate.
- **Doppeltes Escaping:** Change 1 darf nicht in Change 2 kopiert werden; der Helfer wird einmal pro Render-Stelle angewandt.
- **Parallelität:** `app.js` und `style.css` sind die heißesten Dateien. Wer parallel arbeitet, arbeitet an `voice/*` – sonst sequenziell.

## 11. Handoff-Prompts

**An die Implementierungs-Session von Change 1:**

> Implementiere `openspec/changes/escape-untrusted-strings` vollständig nach `tasks.md` und `design.md`. Arbeite die Gruppen in Reihenfolge ab, ticke Tasks nach Verifikation, halte dich an die Datei-Eigentumsliste in `docs/setup-critique-roadmap.md`. Gate: `cd app && npm run build && npm run test:e2e && npm test` und `openspec validate escape-untrusted-strings --strict`. Keine anderen Changes anfassen.

**An die Implementierungs-Session von Change 2:**

> Implementiere `openspec/changes/setup-pre-shot-card` nach `tasks.md`/`design.md`. Voraussetzung: `escape-untrusted-strings` ist gemergt; das Escaping im Setup bleibt erhalten. Die festen Entscheidungen stehen in `docs/setup-critique-roadmap.md` Abschnitt 1. Gate wie in `tasks.md`; Screenshots 390/320/200 % + `npm run test:e2e` inklusive angepasster Specs.

**An die Implementierungs-Session von Change 3:**

> Implementiere `openspec/changes/startup-weight-and-boot` nach `tasks.md`/`design.md`. Voraussetzung: Changes 1 und 2 sind gemergt. Die Ansage-Reihenfolge (TTS vor `await`) ist bindend; Precache-Check und `offline.spec.js` sind Gate. iPhone-Test an den Nutzer eskalieren.

**An die Lead-Session:**

> Koordiniere die drei Changes in der Reihenfolge aus `docs/setup-critique-roadmap.md`: escape → setup-card → startup. Vergib je Change eine Session (Prompts oben), prüfe nach jedem Change das Gate, archiviere erst nach grünem Gate, pflege das Statusboard in Abschnitt 9 und eskaliere die fünf Punkte aus Abschnitt 8. Öffne keine der festen Entscheidungen ohne den Nutzer.

## 12. Definition of Done

- Alle 51 Tasks der drei Changes sind abgehakt.
- Drei Changes sind archiviert; die Haupt-Specs enthalten die neuen Anforderungen.
- `cd app && npm run build && npm run test:e2e && npm test` ist auf dem letzten Commit grün.
- `openspec validate --strict` ist für alle drei Changes grün (vor der Archivierung).
- `DESIGN.md` beschreibt Pre-Shot-Karte, Segmente, Fuß-Navigation und Toleranzzeile.
- iPhone-Test (Ansage, Aufnahme, Flugmodus) ist vom Nutzer bestätigt und im Change notiert.
- Kein offener Punkt aus Abschnitt 8 ohne Entscheidung des Nutzers.
