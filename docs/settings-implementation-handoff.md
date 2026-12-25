# Handoff: Settings-Kritik → vier OpenSpec-Changes

Stand: 2026-12-22. Dieses Dokument ist der eigenständige Einstieg für eine frische Session, die die Umsetzung der Impeccable-Kritik am Einstellungen-Bereich koordiniert oder durchführt. Die verbindlichen Verträge stehen in den vier Changes unter `openspec/changes/settings-*/`; dieses Dokument beschreibt Ausgangslage, feste Entscheidungen, Reihenfolge, Datei-Eigentum, Gates, Koordinationsprotokoll, Handoff-Prompts und offene Punkte.

## 1. Auftrag und aktueller Stand

- **Kritik:** Impeccable-Kritik vom 2026-12-21 zum Einstellungen-Bereich (`app/src/ui/configView.js`, gerendert `#/einstellungen` inkl. aller Unterseiten), **24/40**, Methode **dual-agent** (A und B, beide `opencode-go/deepseek-v4.1-flash`). Snapshot: `.impeccable/critique/2026-12-21T09-36-03Z__app-src-ui-configview-js.md` (gitignored).
- **Planung abgeschlossen:** Vier OpenSpec-Changes sind angelegt und jeweils mit `openspec validate <name> --strict` grün validiert:
  1. `settings-responsive-reflow` (15 Tasks)
  2. `settings-system-controls` (16 Tasks)
  3. `settings-sync-disclosure` (24 Tasks)
  4. `settings-copy-and-spec` (18 Tasks)
- **Umsetzungsstand:** **0 Tasks umgesetzt**, kein App-Code und keine Haupt-Spec (`openspec/specs/`) geändert. Die vier Change-Ordner liegen auf Branch `groovy-chipmunk` im Worktree `/home/joel/.local/share/opencode/worktree/f750b495e65fd30b4c09d651dd9d306ad7fbe684/groovy-chipmunk` derzeit **untracked/uncommitted** (HEAD `5b94b6a`); über einen späteren Commit wird hier keine Annahme getroffen.
- **Bekannte OpenSpec-INFO bei `settings-copy-and-spec`:** `e2e-tests`/`settings-screen` MODIFIED-Header werden erst nach Archivierung von Change 1 existieren (`Archive would refuse this delta ... not found`). Das ist erwartet und löst sich durch die Reihenfolge/Archivierung **1 → 2 → 3 → 4** auf.
- **Hinweis zu `openspec validate --all --strict`:** Die vier Changes sind einzeln grün; der Gesamtlauf meldet derzeit auch **vorbestehende, unabhängige** Warnungen/Fehler in anderen Changes/Specs (u. a. `training-pipeline`, `model-inference-app`, `untrusted-content-rendering`, `user-auth`, `voice-shot-entry`). Für diese Arbeit gezielt die vier Changes validieren.
- **Umgebung:** In diesem Worktree existieren `app/node_modules` und `app/dist` (beides gitignored); falls fehlend: `cd app && npm install`. Varlock/uv werden für reine App-/OpenSpec-Arbeit nicht gebraucht. Es läuft kein Preview-Server mehr (Port 4332 gestoppt); Playwright startet seinen eigenen Preview auf Port 4173.

## 2. Feste Nutzerentscheidungen (nicht neu verhandeln)

1. **Reihenfolge:** Die vier Changes werden sequenziell in der Reihenfolge **1 → 2 → 3 → 4** umgesetzt und archiviert.
2. **Sync/Konto:** Progressive Disclosure und eine Primäraktion pro Zustand statt des bisherigen dichten Admin-Formulars (Change 3).
3. **DESIGN.md strikt durchsetzen:** eine Schriftfamilie (`system-ui`-Stack), 44-px-Trefferflächen, eine grüne Primäraktion pro Ansicht, Ladetext in Sight Green, Design-System-Switch, eigener Fokusring. `DESIGN.md` und `.impeccable/design.json` werden in Change 1/2 **eng begrenzt** auf die tatsächlich geänderten Regeln aktualisiert.
4. **Fehler-/Diagnosetexte bleiben Englisch** aus `app/src/i18n/locales/errors.json` gemäß `AGENTS.md`; die `settings-screen`-Spec wird in Change 4 entsprechend angepasst.
5. **Subagents** laufen ausschließlich mit `opencode-go/deepseek-v4.1-flash` (andere Modelle nur mit ausdrücklicher Nutzerfreigabe).
6. **App-Code erst nach Freigabe.** Die Umsetzung läuft sequenziell wegen gemeinsamer Dateien (`app/src/style.css`, `app/src/ui/config*.js`, `app/src/ui/app.js`, `app/src/ui/configLabels.js`, i18n-Kataloge, neue Specs). Kritik-Snapshot und Evidenz sind nur Referenz; verbindlich sind die Changes.

## 3. Änderungsübersicht

| # | Change | Tasks | Scope / Kernentscheidungen | Betroffene Capabilities (Delta-Specs) | Neue / migrierte Playwright-Specs | Abhängigkeiten | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `settings-responsive-reflow` | 15 | `em`-basierte Container-Query (`container-type: inline-size`, Schwelle `20em`) statt Pixel-Breakpoint; Header-Reflow (Titel umbrechen, Header-Aktion in eigene Zeile, 44×44-Chevron bleibt), Index-Zeilen mit `.settings-row-text`-Wrapper/Grid, Bag-Zeile mit Namensvorrang (Range/Löschen in zweite Zeile), Voice-Modellzeile stapelt; `DESIGN.md` nur Layout-/Header-Sektion | `settings-screen`, `club-configuration`, `e2e-tests` | **Neu:** `app/e2e/settings-responsive.spec.js` | Keine (erster Change) | `geplant` |
| 2 | `settings-system-controls` | 16 | Globale Control-Typografie (`font-family: inherit`, `line-height: 1.4`), `.btn`/Inputs/Selects ≥44 px, eigener 2-px-Sight-Green-`:focus-visible`; eine grüne Primäraktion auf Nicht-Sync-Seiten (Voice-Downloads sekundär, Empty-Bag genau ein CTA, Header-`#add-club` nur bei nicht-leerer Liste); `.field`-Gruppierung (6 px Label-Control, 16 px Feldabstand); Design-System-Switch (`role="switch"`, `aria-checked`, 48×28); `color-scheme: dark` + `<meta>`; dunkles `<progress>` mit Sight-Green-Füllung; Ladetext Sight Green; Fokus auf `role="alert"`-Banner nach Modell-Download-Fehler; `DESIGN.md` + `.impeccable/design.json` nur für Control-Regeln | `settings-screen`, `club-configuration`, `e2e-tests` | **Neu:** `app/e2e/settings-controls.spec.js`; **angepasst:** `helpers/settings.js` (`addClub`), `clubs.spec.js`, `settings-saves.spec.js` (ohne Assertionsverlust) | Change 1 (gemeinsame Dateien, `DESIGN.md`) | `geplant` |
| 3 | `settings-sync-disclosure` | 24 | Sync aus = kompakte Karte (Toggle, Hinweis, `#sync-status`, Server-URL, geschlossenes „Erweitert“-Disclosure mit Speichermodus/Aufbewahrung); Sync an = geführte Schritte (`#sync-step-server/-credentials/-actions`) mit späteren Schritten erst bei Nutzbarkeit; Discovery-Probe bleibt bei Sync aus aktiv, Credential-Fläche erscheint erst mit Sync an (live override sofort sichtbar); eine Primäraktion pro Zustand (dirty: nur `#save-sync`; Code-Eingabe: `#auth-verify-code` primär, Passkey sekundär); Sticky-Save-Bar nur im Dirty-Zustand, clean in-flow mit verstecktem Button; `#auth-mode-retry` im Modus-Statusblock; Fokus nach Code-Anforderung (`#settings-auth-code`), Abmelde-Warnung (`#auth-signout-warning`) und manuellem Sync-Fehlerbanner (im Viewport, fokussiert, Dismiss zurück zum Trigger); minimale neue zweisprachige Labels; ggf. schmale Sync-Notiz in `DESIGN.md` | `settings-screen`, `e2e-tests` | **Neu:** `app/e2e/settings-sync-disclosure.spec.js`; **migriert:** `settings-controls.spec.js` (Sync-Save-Bar-Assertion clean/dirty), `helpers/settings.js` (`expandSyncAdvanced`), bestehende Sync-/Settings-Specs (`sync`, `settings-index`, `settings`, `settings-reload-drafts`, `navigation`, `account`, `signin-code`, `passkey-signin`, `startup-recovery`, `server-csv-export`, `restore`); `settings-responsive.spec.js` bleibt unverändert grün | Changes 1 + 2 (Tokens, Controls, Reflow) | `geplant` |
| 4 | `settings-copy-and-spec` | 18 | Begriffe im Einstellungen-Bereich vereinheitlichen: „Einheit und Schwelle“ → **„Einheit und Toleranz“** / "Unit and tolerance", „Schwellen-Modus“ → **„Toleranz-Modus“** / "Tolerance mode"; Fehler bleiben Englisch aus `errors.json` (Spec-Angleichung, keine deutschen Fehlerkeys); Sync-Jargon ersetzen (Server-Geheimnis (Shared Secret), Platzhalter, Minimal lokal, Auth-Status ohne „Anmeldeart“, signInHint); Locale-Code (`DE`/`EN`) aus Voice-Modellzeilen entfernen (nur Endonym); Build-Stempel **unverändert**; keine Änderung an `DESIGN.md`, Layout, Controls, Disclosure oder Semantik | `settings-screen`, `screen-routing`, `e2e-tests` | **Neu:** `app/e2e/settings-copy.spec.js`; **angepasst:** `settings-index.spec.js`, `i18n.spec.js`, `account.spec.js`, `voice-settings.spec.js`; **migriert:** Titel-/Copy-Assertions in `settings-responsive.spec.js`, `settings-controls.spec.js`, `settings-sync-disclosure.spec.js` (Labels „Erweitert“/Schrittlabels aus Change 3 bleiben unangetastet) | Changes 1–3 (Copy-Specs und Labels setzen deren Stand voraus) | `geplant` |

**Summe:** 73 Tasks. Stats/History behalten ihr bestehendes „Schwelle“ (außerhalb des Scopes; eigenes Vorhaben).

Querschnitts-Entscheidungen:

- **Change 1** dokumentiert die Header-Reflow-Regeln in `DESIGN.md`; Control-/Farb-/Token-Regeln bleiben Change 2 vorbehalten.
- **Change 2** lässt Sync/Konto strukturell für Change 3 unangetastet (nur globale Styles, Feldgruppierung, Fokus/44 px); Voice-Downloads werden sekundär, Empty-Bag erhält genau einen CTA; `DESIGN.md`/`.impeccable/design.json` werden auf den Control-Stand gebracht.
- **Change 3** hält Discovery bei Sync aus aktiv, blendet die Credential-Fläche aber erst mit Sync an ein; Dirty-only-Sticky-Save; Fehlerbanner-Fokus nur bei manuellem Sync (nicht bei Auto-/Boot-Sync); migriert `settings-controls.spec.js`, ohne Assertions zu löschen oder abzuschwächen.
- **Change 4** benennt „Einheit und Schwelle“ → „Einheit und Toleranz“ und „Schwellen-Modus“ → „Toleranz-Modus“; Build-Stempel bleibt unverändert (offene Entscheidung in `design.md` dokumentiert); migriert die Titel-/Copy-Assertions der in Changes 1–3 neu entstandenen Specs. Stats/History bleiben bei „Schwelle“.

## 4. Reihenfolge, Abhängigkeiten und Datei-Eigentum

### Abhängigkeitsgraph

```
settings-responsive-reflow (1)
          │  style.css, config*-Views, DESIGN.md (Header)
          ▼
settings-system-controls (2)
          │  style.css, Controls/Fields, DESIGN.md + design.json, settings-controls.spec.js
          ▼
settings-sync-disclosure (3)
          │  configSync*.js, appConfigScreen/app*.js, style.css, Kataloge (minimal), Sync-Spec-Migration
          ▼
settings-copy-and-spec (4)
             Kataloge, configVoiceView-Markup, Copy-Assertions aller neuen Specs, settings-copy.spec.js
```

- **Change n+1 erst starten, wenn Change n umgesetzt, committet und sein Gate grün ist** (oder ausdrücklich sequenziell durch die Lead-Session freigegeben). Keine parallele Arbeit in gemeinsamen Dateien; eine Implementierungs-Session pro Change.
- **Change 4 zuletzt**, weil es Copy-Assertions und Kataloge der Changes 1–3 migriert und deren Verhalten erhalten muss.

### Konfliktmatrix (typische Berührung laut Proposal/Design/Tasks)

| Datei / Bereich | C1 | C2 | C3 | C4 | Regel |
| --- | --- | --- | --- | --- | --- |
| `app/src/style.css` | Header/Index/Bag/Voice-Reflow | globale Controls, `.field`, Switch, Progress, Fokus | Sync-spezifische Klassen (Disclosure, Steps, Save-Bar, Signout-Warnung) | – (nicht ändern; ungenutzte `.voice-model-code`-Regel bleibt) | Streng sequenziell; jede Änderung nur additiv/ergänzend zum Vorstand |
| `app/index.html` | – | `<meta name="color-scheme" content="dark">` | – | – | Nur Change 2 |
| `DESIGN.md` | nur Layout-/Header-Sektion | nur Control-Regeln (Buttons, Inputs/Fields, Switch, Fokus, Laden, Progress, color-scheme) | ggf. schmale Sync-Notiz mit Verweis auf Change-2-Tokens | – (unverändert) | Jeder Change dokumentiert nur seinen ausdrücklich genannten Abschnitt |
| `.impeccable/design.json` | – | Sidecar an Control-Regeln angleichen | – | – | Nur Change 2 |
| `app/src/ui/configIndexView.js` | `.settings-row-text`-Wrapper | – | – | – | Nur Change 1 |
| `app/src/ui/configBagView.js` | Row-Struktur (Name/Range/Delete), zugänglicher Vollname | Empty-State-CTA / `#add-club` nur bei nicht-leerer Liste | – | – | C1 → C2; bestehende IDs/Klassen erhalten |
| `app/src/ui/configUnitView.js` | – | `.field`-Wrapper | – | Kommentar „Einheit und Toleranz“; Fehlerquellen-Check | C2 → C4 |
| `app/src/ui/configVoiceView.js` | – | Download-Button `btn-secondary` | – | `.voice-model-code`-Span entfernen | C2 → C4 |
| `app/src/ui/configSyncView.js` | – | `.field`-Wrapper (Server-URL, Speichermodus, Aufbewahrung) | Disclosure, Steps, Dirty-Bar, Primäraktion, Discovery-Anbindung | – (nur Katalogwerte/Tests) | C2 → C3; Sync-Struktur in C2 nicht umbauen |
| `app/src/ui/configSyncAccountView.js` | – | `.field`-Wrapper (Secret, E-Mail, Code) | Auth-Hierarchie, `#auth-mode-retry` im Statusblock, Code-/Signout-Fokus | – (nur Katalogwerte/Tests) | C2 → C3 |
| `app/src/ui/configView.js` | ggf. lesend | ggf. lesend | nur falls Exporte nötig | ggf. lesend | Keine unnötigen Änderungen |
| `app/src/ui/configLabels.js` | gelesen | gelesen | gelesen | gelesen | Keine explizite Änderung in den Changes; nur anfassen, wenn ein Task es fordert |
| `app/src/ui/appConfigScreen.js` | – | Download-Fehler-Fokus auf Banner | `buildAuthState`/`updateAuthSection`-Wiring (dirty/primary), Credential-Fokus | – | C2 → C3 |
| `app/src/ui/appErrorBanner.js` | – | `tabindex="-1"` für Gefahr-Banner | `tabindex="-1"` + Dismiss-Fokus für Sync-Banner | – | C2 → C3 |
| `app/src/ui/app.js`, `appSync.js`, `appInPlaceUpdates.js` | ggf. lesend | ggf. lesend | Einmaliger Fokus-Request für manuellen Sync | – | Nur Change 3 |
| `app/src/i18n/locales/de.json`, `en.json` | – | – (nur bestehende Labels) | minimale neue Labels (`config.sync.advanced` „Erweitert“, Schrittlabels) | Terminologie- und Sync-Copy-Keys gemäß `design.md`; Change-3-Keys nicht überschreiben | C3 → C4; Parität + Fehlerkatalog-Test |
| `app/src/i18n/locales/errors.json` | – | – | – | – | **Unverändert** |
| `openspec/specs/**` | – | – | – | – | Haupt-Specs erst beim Archivieren aktualisieren |
| `app/e2e/helpers/settings.js` | nutzt | `addClub` an Empty-CTA anpassen | `expandSyncAdvanced` ergänzen | Kommentar Index-Gruppe | C2 → C3 → C4 |
| `app/e2e/helpers/voiceMocks.js`, `accountMocks.js`, `lang.js` | nutzt | nutzt (voiceMocks) | nutzt (accountMocks) | nutzt beide | Nur bei Bedarf und ohne Bruch bestehender Importeure |
| `app/e2e/settings-responsive.spec.js` | **neu** | bleibt grün | bleibt unverändert grün | Titel-/Copy-Assertions migrieren | Existiert erst nach C1 |
| `app/e2e/settings-controls.spec.js` | – | **neu** | Sync-Save-Bar-Assertion clean/dirty migrieren | Label-/Copy-Assertions migrieren | Existiert erst nach C2 |
| `app/e2e/settings-sync-disclosure.spec.js` | – | – | **neu** | Copy-Assertions migrieren, „Erweitert“/Schrittlabels erhalten | Existiert erst nach C3 |
| `app/e2e/settings-copy.spec.js` | – | – | – | **neu** | Existiert erst nach C4 |
| `app/e2e/{clubs,bag-screen,settings-saves}.spec.js` | nutzt | Empty-CTA-Anpassung | – (nur falls in Tasks der Sync-Migration gelistet) | – | Keine Assertions entfernen |
| `app/e2e/{sync,settings-index,settings,settings-reload-drafts,navigation,account,signin-code,passkey-signin,startup-recovery,server-csv-export,restore}.spec.js` | – | – | Sync-Disclosure-Migration | Text-/Terminologie-Anpassungen | C3 → C4 |
| Unit-Tests `app/src/ui/*.test.js` | – | `configView`, `configSyncAccountView`, `app` | `configView`, `configSyncAccountView`, `app`, `appSync` | `configView`, `configSyncAccountView` | Sequenziell |

Die vier neuen Specs existieren im aktuellen Stand noch **nicht**; sie entstehen erst in der jeweiligen Umsetzung.

## 5. Gates und Kommandos

**Pro Task-Gruppe:** im Task genanntes Kommando, typischerweise

```bash
cd app && npm test                                    # Vitest inkl. i18n-Parität/Strukturtests
cd app && npm run build && npx playwright test e2e/<spec>.spec.js
```

**Pflicht-Gate pro Change (exakt, vor Commit/Freigabe):**

```bash
cd app && npm run build && npm run test:e2e && npm test
openspec validate <change> --strict                   # aus dem Repo-Root
```

**Am Gesamtende (nach Change 4):**

```bash
cd app && npm run build && npm run test:e2e && npm test
openspec validate settings-responsive-reflow --strict
openspec validate settings-system-controls --strict
openspec validate settings-sync-disclosure --strict
openspec validate settings-copy-and-spec --strict
git status
git diff --stat   # Scope-Prüfung: nur Dateien des jeweiligen Changes
```

Hinweise:

- `cd app && npm run test:e2e` baut vorher neu und startet `vite preview` auf Port 4173 (`playwright.config.js`); `E2E_BASE_URL` ist nur für den Stack-Lauf gedacht und hier nicht nötig.
- Einzelne Specs schneller: `cd app && npm run build && npx playwright test e2e/<spec>.spec.js`.
- `app/node_modules` und `app/dist` sind vorhanden (gitignored); bei Bedarf `cd app && npm install`.
- Kein Varlock/uv für diese Arbeit; kein Preview-Server auf 4332 mehr.
- Scope-Prüfung je Change: keine Änderungen an `openspec/specs/`, `errors.json` (außer ausdrücklich in Changes genannt, hier nie), Datenmodell/Sync-Semantik; `DESIGN.md` nur im dokumentierten engen Rahmen; Change 4 ändert weder Build-Stempel noch `DESIGN.md`.

## 6. Koordinationsprotokoll

- **Rollen:** Die **Lead-Session** koordiniert sequenziell 1 → 2 → 3 → 4, prüft Gates und Diffs, committet klein und fokussiert pro Task-Gruppe/Change und pflegt das Statusboard unten. Inhaltliche Arbeit übernimmt je Change eine **Subagent-Session auf `opencode-go/deepseek-v4.1-flash`** (andere Modelle nur mit ausdrücklicher Nutzerfreigabe).
- **Keine Parallelität in gemeinsamen Dateien:** erst Change n abschließen und committen, dann n+1 starten. Change 4 zuletzt.
- **Bestehende E2E-Assertions nie still löschen oder abschwächen.** Wenn sich eine Erwartung durch die Änderung ändert (z. B. Sync-Save-Bar clean/dirty, Empty-CTA, umbenannte Labels), wird sie im selben Task/Commit migriert und in der Task-Notiz vermerkt; keine Assertion verschwindet.
- **Spec-first bei Abweichung:** Weicht die Umsetzung inhaltlich vom Delta ab, zuerst die Delta-Spec im Change-Ordner anpassen (und validieren), dann implementieren – nie Haupt-Specs direkt editieren.
- **Commits:** klein und fokussiert pro Task-Gruppe/Change; Pre-Commit-Hook führt `varlock scan --staged` aus und blockiert Secret-Funde fail closed. `WEDGE_SKIP_LEAK_SCAN=1` ist nur eine bewusste Einzelausnahme, nie für echte Secrets.
- **Publishing/Push:** Der Sandbox blockiert `git push` absichtlich. Agents umgehen das nicht (keine alternativen Remotes, kein bundle/format-patch). Nach Umsetzung Push beim Nutzer anfragen (`git -C /home/joel/projects/wedge_game push origin groovy-chipmunk`) oder ausdrücklich Freigabe einholen.
- **Testgerät-Handover:** Test läuft auf anderer Maschine. Branch nennen und Push anfragen; dort `git fetch && git checkout groovy-chipmunk` (oder Clone), `cd app && npm install && npm run dev` (bzw. `npm run test:e2e`). Falls die Übergabe Sync/Auth gegen den laufenden Stack betrifft, zusätzlich `sh scripts/dev-tunnel.sh up` starten und die `https://<name>.trycloudflare.com`-URL nennen; Tunnel bis zur Nutzerbestätigung laufen lassen, danach `sh scripts/dev-tunnel.sh stop`.
- **Archivierung:** `/opsx-archive <change>` erst nach grünem Gate **und Nutzerbestätigung**, in Reihenfolge 1 → 2 → 3 → 4. Dadurch lösen sich die OpenSpec-INFOs von Change 4 auf. Worktree erst nach bestätigtem Merge entfernen, niemals mit `--force`.
- **Lead-Report:** Pro Change eine Zeile im Statusboard (Status, letzter Gate-Lauf/Commit, offene Punkte); Abweichungen/Blocker an den Nutzer eskalieren.

### Statusboard (von der Lead-Session zu pflegen)

| Change | Owner-Session | Status | Letzter Gate-Lauf | Offen |
| --- | --- | --- | --- | --- |
| `settings-responsive-reflow` | `Change-1-Session (opencode-go/deepseek-v4.1-flash)` | `umgesetzt, committet, Specs synchronisiert, archiviert (2026-12-25)` | `42698ca` | `keine (5.2-Gate-Ausnahme dokumentiert)` |
| `settings-system-controls` | `Change-2-Session (opencode-go/deepseek-v4.1-flash)` | `umgesetzt, committet, Specs synchronisiert, archiviert (2026-12-25)` | `8cfec60` | `keine (bekannte vorbestehende security.spec.js-Restfehler im Gate)` |
| `settings-sync-disclosure` | `Change-3-Session (opencode-go/deepseek-v4.1-flash)` | `umgesetzt, committet, Specs synchronisiert, archiviert (2026-12-25)` | `693ce86` | `keine (bekannte vorbestehende security.spec.js-Restfehler im Gate; Task 7.5 Push-Anfrage offen)` |
| `settings-copy-and-spec` | `Change-4-Session (opencode-go/deepseek-v4.1-flash)` | `umgesetzt, committet, Specs synchronisiert, archiviert (2026-12-25)` | `f70b8cf` | `keine (bekannte vorbestehende security.spec.js-Restfehler im Gate; Archivierung und Push offen)` |

## 7. Handoff-Prompts

**An die Implementierungs-Session von Change 1 (`settings-responsive-reflow`):**

> Du implementierst ausschließlich `openspec/changes/settings-responsive-reflow` vollständig nach `proposal.md`, `design.md`, `tasks.md` und `specs/**/spec.md`. Lies zuerst `docs/settings-implementation-handoff.md`, `AGENTS.md` und `openspec/config.yaml`. Voraussetzung: keine; dies ist Change 1 von 4. Arbeite die Tasks in Reihenfolge, ticke sie nach Verifikation, halte dich strikt an den Scope (nur `app/src/style.css`, `app/src/ui/configIndexView.js`, `configBagView.js`, ggf. `viewHeader.js`, `app/e2e/settings-responsive.spec.js`, eng begrenzter Header-Abschnitt in `DESIGN.md`; keine `errors.json`-/Katalog-/Haupt-Spec-Änderungen, keine Control-/Farb-/Token-Änderungen). Gates: pro Gruppe `cd app && npm test` und gezielte Playwright-Specs; Pflicht-Gate vor Abschluss `cd app && npm run build && npm run test:e2e && npm test` sowie `openspec validate settings-responsive-reflow --strict`. Keine bestehenden Assertions löschen/abschwächen; keine anderen Changes anfassen. Kein Commit/Push ohne Lead-Vorgabe; melde am Ende an die Lead-Session: geänderte Dateien, Testergebnisse, offene Punkte.

**An die Implementierungs-Session von Change 2 (`settings-system-controls`):**

> Du implementierst ausschließlich `openspec/changes/settings-system-controls` vollständig nach `proposal.md`, `design.md`, `tasks.md` und `specs/**/spec.md`. Lies zuerst `docs/settings-implementation-handoff.md`, `AGENTS.md` und `openspec/config.yaml`. Voraussetzung: Change 1 ist umgesetzt/committet und sein Gate ist grün; sein Header-Reflow bleibt erhalten. Scope: globale Control-Grundlagen in `app/src/style.css`, `app/index.html` (`color-scheme`-Meta), `.field`-Gruppierung in `configUnitView.js`/`configSyncView.js`/`configSyncAccountView.js`, Voice-Downloads sekundär, Empty-Bag mit genau einem CTA (`configVoiceView.js`, `configBagView.js`), Switch/Progress/Ladefarbe/Fokus, Fehlerbanner-Fokus in `appErrorBanner.js`/`appConfigScreen.js`, `app/e2e/settings-controls.spec.js` neu, Anpassung von `helpers/settings.js`/`clubs.spec.js`/`settings-saves.spec.js` und Unit-Tests; `DESIGN.md` und `.impeccable/design.json` nur für die geänderten Control-Regeln. Sync/Konto-Struktur **nicht** umbauen, `errors.json`/Kataloge/Haupt-Specs nicht ändern, keine neuen Tokens. Gates: pro Gruppe `cd app && npm test` und gezielte Playwright-Specs; Pflicht-Gate `cd app && npm run build && npm run test:e2e && npm test` sowie `openspec validate settings-system-controls --strict`. Keine bestehenden Assertions still entfernen/abschwächen. Melde am Ende an die Lead-Session: geänderte Dateien, Testergebnisse, offene Punkte.

**An die Implementierungs-Session von Change 3 (`settings-sync-disclosure`):**

> Du implementierst ausschließlich `openspec/changes/settings-sync-disclosure` vollständig nach `proposal.md`, `design.md`, `tasks.md` und `specs/**/spec.md`. Lies zuerst `docs/settings-implementation-handoff.md`, `AGENTS.md` und `openspec/config.yaml`. Voraussetzung: Changes 1 und 2 sind umgesetzt/committet und ihre Gates grün; deren Controls/Tokens/Reflow bleiben erhalten. Scope: progressive Disclosure und geführter Sync-Flow in `configSyncView.js`/`configSyncAccountView.js`, In-place-Aktualisierung ohne Re-Render-Verlust, Discovery bleibt bei Sync aus aktiv (Credential-Fläche erst mit Sync an sichtbar), eine Primäraktion pro Zustand, Dirty-only-Sticky-Save-Bar, `#auth-mode-retry` im Modus-Statusblock, deterministischer Fokus nach Code-Anforderung/Abmelde-Warnung, fokussiertes sichtbares Fehlerbanner nach manuellem Sync-Fehler inkl. Dismiss-Fokus, minimale neue Labels in `de.json`/`en.json`, Sync-CSS in `style.css`, ggf. schmale Sync-Notiz in `DESIGN.md`, neue Spec `app/e2e/settings-sync-disclosure.spec.js`. Migriere `app/e2e/settings-controls.spec.js` (Sync-Save-Bar-Assertion clean/dirty) und die in `tasks.md` gelisteten bestehenden Specs über `expandSyncAdvanced` – keine Assertions löschen/abschwächen, die drei Sync-Draft-Szenarien bleiben wortgleich, `settings-responsive.spec.js` bleibt unverändert grün, Labels „Erweitert“ und Schrittlabels sind vorbereitet (Umbenennung nur in Change 4). Keine Änderung an Sync-/Auth-/Export-Semantik, Datenmodell, Endpunkten, `configSyncDraft.js`, `settingsDraftStorage.js`, `errors.json` oder Haupt-Specs. Gates: pro Gruppe `cd app && npm test` und gezielte Playwright-Specs; Pflicht-Gate `cd app && npm run build && npm run test:e2e && npm test` sowie `openspec validate settings-sync-disclosure --strict`. Melde am Ende an die Lead-Session: geänderte Dateien, Testergebnisse, offene Punkte.

**An die Implementierungs-Session von Change 4 (`settings-copy-and-spec`):**

> Du implementierst ausschließlich `openspec/changes/settings-copy-and-spec` vollständig nach `proposal.md`, `design.md`, `tasks.md` und `specs/**/spec.md`. Lies zuerst `docs/settings-implementation-handoff.md`, `AGENTS.md` und `openspec/config.yaml`. Voraussetzung: Changes 1–3 sind umgesetzt/committet und ihre Gates grün; deren Verhalten und die neuen Labels „Erweitert“/Schrittlabels aus Change 3 bleiben erhalten. Scope: Terminologie in `de.json`/`en.json` („Einheit und Toleranz“, „Toleranz-Modus“), Sync-Copy gemäß `design.md` Abschnitt 3, Kommentare in `configUnitView.js`/`helpers/settings.js`, Locale-Code-Span in `configVoiceView.js` entfernen (`.voice-model-code`-CSS nicht anfassen), `errors.json` bleibt unverändert (Fehler sind Englisch), Copy-Assertions in `settings-index.spec.js`, `i18n.spec.js`, `account.spec.js`, `voice-settings.spec.js` und Unit-Tests aktualisieren, Titel-/Copy-Assertions der Specs aus Changes 1–3 (`settings-responsive.spec.js`, `settings-controls.spec.js`, `settings-sync-disclosure.spec.js`) migrieren, neue Spec `app/e2e/settings-copy.spec.js`. Build-Stempel nicht ändern, `DESIGN.md` nicht ändern, Stats/History-„Schwelle“ nicht anfassen, keine Semantik-/Datenmodell-/Endpoint-Änderungen, keine Haupt-Specs direkt editieren. Gates: pro Gruppe `cd app && npm test` und gezielte Playwright-Specs; Pflicht-Gate `cd app && npm run build && npm run test:e2e && npm test` sowie `openspec validate settings-copy-and-spec --strict` (die erwarteten OpenSpec-INFOs zu MODIFIED-Header sollten nach Archivierung von Changes 1–3 verschwinden). Keine Assertions abschwächen/entfernen. Melde am Ende an die Lead-Session: geänderte Dateien, Testergebnisse, offene Punkte.

**An die Lead-Session:**

> Koordiniere die vier Settings-Changes strikt in der Reihenfolge `settings-responsive-reflow` → `settings-system-controls` → `settings-sync-disclosure` → `settings-copy-and-spec` gemäß `docs/settings-implementation-handoff.md`. Vergib je Change genau eine Implementierungs-Session auf `opencode-go/deepseek-v4.1-flash` mit dem passenden Prompt aus Abschnitt 7 und starte den nächsten Change erst nach grünem Pflicht-Gate des vorherigen. Prüfe nach jedem Change Diff-Scope und Gates (`cd app && npm run build && npm run test:e2e && npm test`, `openspec validate <change> --strict`), committe klein und fokussiert pro Task-Gruppe/Change, pflege das Statusboard in Abschnitt 6 und stelle sicher, dass keine bestehenden E2E-Assertions still gelöscht oder abgeschwächt wurden und bei Abweichungen zuerst die Delta-Spec geändert wird. Archive die Changes erst nach grünem Gate und Nutzerbestätigung in derselben Reihenfolge (`/opsx-archive`), frage den Push für Branch `groovy-chipmunk` beim Nutzer an (nie umgehen), organisiere ggf. das Testgerät-Handover bzw. den Dev-Tunnel und eskaliere die Punkte aus Abschnitt 8. Öffne keine feste Entscheidung aus Abschnitt 2 ohne den Nutzer.

## 8. Eskalation und offene Entscheidungen

Diese Punkte kann eine Implementierungs-Session nicht allein entscheiden:

1. **Build-Stempel:** Change 4 lässt Format/Sichtbarkeit von `#build-stamp` bewusst unverändert (dokumentierte offene Entscheidung in `design.md`). Eine Verkürzung/Diagnose-Geste wäre ein separates Vorhaben (`buildInfo.js`, `vite.config.js`, Docker-Stamp-Guard, `settings-build-stamp.spec.js`) und braucht Nutzerentscheidung.
2. **Copy-Umbenennung:** „Einheit und Toleranz“ / „Toleranz-Modus“ ist in Change 4 festgelegt. Bei Wunschänderung zuerst Change 4 anpassen und neu validieren, nicht ad hoc im Code abweichen.
3. **DESIGN.md-Grenzen:** Änderungen nur im dokumentierten engen Rahmen (Change 1 Header, Change 2 Controls/Sidecar, Change 3 ggf. schmale Sync-Notiz). Alles darüber hinaus (neue Tokens, Schatten, andere Komponenten) ist nicht freigegeben.
4. **Manuelle Geräteprüfung:** Die Kritik lief in Chromium (primär 390×844, zusätzlich 320×568, 200 % Text); es gab kein echtes iOS-Safari, keine echte Safe-Area-/Notch-Optik, kein echtes Vosk-Modell und keine echte WebAuthn-Zeremonie. iPhone-/Safe-Area-/echte Safari-Optik ggf. manuell am Gerät prüfen (Testgerät-Handover mit Branch/Push).
5. **Stack-/Tunnel-Fragen:** Falls die Übergabe Sync/Auth gegen den laufenden Stack prüft, Dev-Tunnel starten und URL nennen; reine App-/Build-Prüfung braucht keinen Stack. Ein laufender Tunnel/Tunnel-Wechsel betrifft Passkeys (Hostname-gebunden) – Magic-Link-Recovery beachten.
6. **Keine neuen Produktfakten erfinden:** Änderungen an Auth-/Speicher-/Retention-Semantik, neue Modell-Empfehlungen, Auto-Sync, Pflicht-Passkeys oder andere Terminologie außerhalb des Change-Scopes sind nicht Teil dieser Arbeit. Bei Unklarheit oder fehlendem Produktentscheid an den Nutzer eskalieren.
7. **OpenSpec-Validierung:** Sollte `openspec validate <change> --strict` oder die Archivierung unerwartet scheitern (außer der bekannten INFO bei Change 4 vor Archivierung 1), nicht die Haupt-Spec direkt ändern, sondern Change-Delta prüfen und eskalieren. `openspec validate --all --strict` enthält vorbestehende fremde Befunde und ist kein Gate für diese vier Changes.

## 9. Evidenz- und Referenzpfade

- **Kritik-Snapshot (gitignored, nur Referenz):** `.impeccable/critique/2026-12-21T09-36-03Z__app-src-ui-configview-js.md` (24/40, dual-agent, Ziel `app/src/ui/configView.js`, URL `http://127.0.0.1:4332/#/einstellungen`, Build `5b94b6a`).
- **Evidenz Assessment A:** `/home/joel/.cache/opencode/tmp/opencode/settings-critique/A/` mit `data/run1.json`…`run6.json`, `shots/` (Screenshots u. a. `12-unit-error.png`, `22-sync-default-unknown.png`, `37-voice-loaded.png`) und Skripten `run*.mjs`/`lib.mjs`.
- **Evidenz Assessment B:** `/home/joel/.cache/opencode/tmp/opencode/settings-critique/B/` mit `browser-evidence.json`, `supplement.json`, `screens/` (u. a. `small-index-320.png`, `text200-index.png`, `text200-clubs.png`, `sync-multi-link-sent.png`, `sync-multi-signout-confirm.png`).
- **Verbindliche Changes:** `openspec/changes/settings-responsive-reflow/`, `openspec/changes/settings-system-controls/`, `openspec/changes/settings-sync-disclosure/`, `openspec/changes/settings-copy-and-spec/` (jeweils `proposal.md`, `design.md`, `tasks.md`, `specs/**/spec.md`).
- **Projektregeln:** `AGENTS.md`, `openspec/config.yaml`, `DESIGN.md`, `.impeccable/design.json`, `app/package.json`, `app/playwright.config.js`.
- **Stil-/Strukturvorbilder:** `docs/setup-critique-roadmap.md`, `docs/critique-roadmap.md`.
