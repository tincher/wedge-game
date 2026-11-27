# Change-Roadmap

Stand: 2026-11-27. Übersicht der aktiven OpenSpec-Changes, ihrer Abhängigkeiten und der empfohlenen Implementierungs-Reihenfolge. Entscheidungen im Detail stehen in den `design.md` der jeweiligen Changes (`openspec/changes/<name>/`).

## Abhängigkeitsgraph

```
varlock-env-config ─────────────┐
(revision)                      v
                          server-sync ──────> server-csv-export
                          (revision)
session-tolerance ──────────┘
        |
        └──────────────────> app-csv-export

docker-deployment   (unabhängig, jederzeit möglich)
```

- `session-tolerance` liefert die Toleranz-Felder pro Session, die `server-sync` (Payload) und beide Exporte (Schema) brauchen.
- `server-sync` liefert Datenbestand, Auth und Storage-Schicht für `server-csv-export`.
- `varlock-env-config` deklariert `WEDGE_SYNC_SECRET` und das Docker-Pattern, die `server-sync` und `docker-deployment` nutzen.
- `docker-deployment` hat keine harten Abhängigkeiten; der optionale varlock-Modus setzt die Schema aus `varlock-env-config` voraus.

## Empfohlene Implementierungs-Reihenfolge

| # | Change | Art | Begründung |
|---|--------|-----|------------|
| 1 | `varlock-env-config` | Revision (bestehend, 0/14 Tasks) | Fundament: Schema, typisiertes Env-Modul, `WEDGE_SYNC_SECRET`, Docker-Pattern |
| 2 | `session-tolerance` | Neu (8 Tasks) | Toleranz-Felder pro Session; Voraussetzung für Sync-Payload und Export-Schema |
| 3 | `docker-deployment` | Neu (11 Tasks) | Unabhängig; kann auch vorgezogen oder parallel laufen |
| 4 | `server-sync` | Revision (bestehend, 0/14 Tasks) | Braucht 1 + 2; Datenbestand + Auth für den Server-Export |
| 5 | `app-csv-export` | Neu (9 Tasks) | Braucht 2; offline, jederzeit nach `session-tolerance` möglich |
| 6 | `server-csv-export` | Neu (8 Tasks) | Braucht 4; letztes Glied der Kette |

### Bereits erledigt (archiviert)

- **`shorten-confirm-countdown`** → `archive/2026-11-27-shorten-confirm-countdown`: `CONFIRM_DELAY_MS` von 5 s auf **3 s** gesetzt, Unit-Tests und die Main-Specs `practice-session`/`voice-shot-entry` entsprechend angepasst.
- **`update-e2e-specs-hands-free`** → `archive/2026-11-27-update-e2e-specs-hands-free`: Playwright-Suite auf den Hands-Free-Flow umgestellt (Commit `5e66f68`), `e2e-tests`-Spec ergänzt. Die E2E-Suite ist damit wieder der Regression-Schutz für `session-tolerance` und `app-csv-export`.

## Getroffene Entscheidungen (2026-11-27, vor Implementierungsbeginn festgelegt)

- **Korrektur-/Auto-Bestätigungs-Phase: 3 Sekunden.** `CONFIRM_DELAY_MS = 3000` in `app/src/ui/app.js`; die Main-Specs `practice-session` und `voice-shot-entry` sagen 3 Sekunden. Umgesetzt und archiviert via `shorten-confirm-countdown` (2026-11-27).
- **Server-URL immer explizit, vorgefüllt.** `server-sync`: Sync bleibt default-mäßig aus, aber `serverUrl` ist mit der öffentlichen Cloudflare-Produktions-URL vorbefüllt (Dev: `tincher.de`); leere URL = nicht konfiguriert, **kein** same-origin-`/api`-Fallback in der App. Der `/api/*`-Proxy im `docker-deployment` bleibt für interne Aufrufe bestehen.

## Scope je Change (Kurzfassung)

- **`varlock-env-config`** (Revision): committete `.env.schema`, typisiertes Env-Modul, `varlock run` im Dev-Workflow, Leak-Scan-Hook, Agent-Skill; neu: `WEDGE_SYNC_SECRET` (`@sensitive`, Dev ≠ Prod) und optionales varlock-Docker-Pattern (plain env als Self-Hoster-Default).
- **`session-tolerance`** (neu): Fehlschlag-Schwelle mit zwei Modi (absolut / prozentual vom Ziel), Default in den Einstellungen, Override nur im Session-Setup, dauerhaft mit der Session gespeichert; exakter, modusabhängiger Innerhalb-Check.
- **`docker-deployment`** (neu): Compose-Stack aus Caddy (PWA-Build + `/api`-Proxy) und FastAPI; SQLite-Volume (austauschbar, später z. B. Postgres); Multi-Stage-Builds; ein öffentlicher Hostname, Cloudflare-ready (Tunnel selbst Non-Goal); optionaler varlock-Modus per Compose-Override.
- **`server-sync`** (Revision): Sync standardmäßig aus, Server-URL vorgefüllt mit der öffentlichen Cloudflare-Produktions-URL (Dev: `tincher.de`; nie leer, kein same-origin-Fallback), Auto-Sync bei App-Öffnen und Session-Ende (online); Keep-and-Mark statt Delete-after-ACK; Speichermodus "local first" (Default) / "minimal local" mit konfigurierbarer Frist (Default 30 Tage), Cleanup nur nach erfolgreichem Server-Kontakt; Shared-Secret-Auth (fail closed); Toleranz-Felder im Session-Payload.
- **`app-csv-export`** (neu): CSV-Export einer Session (Button in der Zusammenfassung) und aller lokalen Sessions (Button in den Einstellungen); eine Zeile pro Schlag, Rohwerte in gespeicherter Einheit, self-describing Toleranz-Spalten, exakte Treffer-Entscheidung; vollständig offline.
- **`server-csv-export`** (neu): `GET /api/export` (+ `?session=<id>`, API-only) im einheitlichen Schema, secret-geschützt; App-Button "Vom Server exportieren" in den Einstellungen bei konfiguriertem Sync (Alle-Export).

## Nicht angefasste ältere Changes

`training-pipeline` und `model-inference-app` (beide 0 Tasks, Stand 2026-11-06) wurden nicht revidiert. Prüfen, sobald die Public-/Multi-User-Richtung konkret wird: Trainings-Pipeline und Modell-Inferenz betreffen dann ggf. Per-User-Daten und Auth. (`update-e2e-specs-hands-free` ist inzwischen umgesetzt und archiviert, siehe „Bereits erledigt".)

## Nützliche Kommandos

```bash
openspec view                          # interaktives Dashboard (Specs + Changes)
openspec list                          # aktive Changes mit Task-Fortschritt
openspec status --change <name>        # Artefakt-Status eines Changes
openspec show <name>                   # Proposal/Specs eines Changes anzeigen
openspec validate <name> --strict      # Validierung
```

Hinweis: OpenSpec trackt Abhängigkeiten nur zwischen Artefakten *innerhalb* eines Changes (proposal → specs/design → tasks). Der Graph oben ist die zwischen-Change-Ebene und wird hier gepflegt; die Impact-Abschnitte der Proposals nennen die jeweiligen Abhängigkeiten ebenfalls.
