## Context

Siehe proposal.md – Why. Die `.env.schema`-Kommentare (Zeilen ~10–11 und der `WEDGE_SYNC_SECRET`-Block) formulieren Verschlüsselung pauschal; `server/src/server/env.py` übernimmt sie als Doku-Strings, weil es per `@generatePythonEnv` aus der Schema entsteht. `docker-compose.varlock.yml` mountet `.env.local` bereits read-only, `.gitignore` ignoriert sie, und der Pre-Commit-Hook scannt unverändert.

## Goals / Non-Goals

**Goals:**

- Spec und Doku beschreiben dieselbe Regel: Host = verschlüsselt, Container = plaintext erlaubt, Repo = nie Klartext.
- Das generierte Env-Modul bleibt exakt aus der Schema ableitbar (nur Kommentare ändern sich).
- Sicherheitsintent unverändert: gitignored, read-only Mount, Pre-Commit-Scan, keine Secrets im Repo.

**Non-Goals:**

- Keine Änderung an Hook-Logik, `.gitignore`, Compose-Dateien, README/AGENTS.md.
- Keine neue Playwright-Spec und keine App-/Server-Logikänderung.

## Decisions

1. **MODIFIED statt ADDED für „Keine Klartext-Secrets im Repo".** Die bestehende Anforderung wird vollständig ersetzt, damit keine zweite, widersprüchliche Regel entsteht. *Alternative:* zusätzliche Ausnahme-Anforderung – verworfen, weil zwei Requirements mit gegensätzlichem Wortlaut die Archivierung überleben würden.

2. **Host/Container als zwei benannte Workflows in derselben Anforderung.** Die Verschlüsselungs-Pflicht bleibt für den Entwickler-Rechner bestehen; der Container-Fall wird als erlaubte Ausnahme mit denselben Schutzauflagen (gitignored, read-only, nie committet) formuliert. *Alternative:* Verschlüsselung ganz streichen – verworfen, weil der Host-Schutz und die Agent-Sicherheit erhalten bleiben müssen.

3. **Schema-Kommentare als einzige Quelle der generierten Doku.** Die Kommentare werden getrennt nach Host- und Container-Workflow formuliert; `env.py` wird per `varlock load` regeneriert und mitcommittet, damit Code-Kommentare und Schema nie auseinanderlaufen. *Alternative:* `env.py` manuell anpassen – verworfen, der Datei-Header verbietet es und die Regeneration würde die Änderung überschreiben.

4. **E2E als CI-/Smoke-Schritte.** Weil kein browser-sichtbares Verhalten betroffen ist, deckt die e2e-tests-Delta-Spec Schema-Validierung, pytest, Hook-Blockade und die unveränderte App-Suite ab, statt eine neue Spec-Datei zu verlangen.

## Risks / Trade-offs

- [Missverständnis „plaintext ist jetzt überall ok"] → Die Spec nennt den Container-Fall ausdrücklich als Ausnahme und wiederholt gitignored/read-only/nie committet; der Host-Absatz bleibt normativ.
- [Drift zwischen Schema-Kommentar und generiertem Modul] → `env.py` wird im selben Commit regeneriert; `varlock load` ist der Verifikationsschritt.
- [Hook deckt den Container-Fall nicht ab] → Bewusst: der Hook schützt das Repo, nicht das Host-Dateisystem; der Container-Mount ist read-only und außerhalb von Git.

## Migration Plan

1. Delta-Specs und Tasks schreiben, `openspec validate --strict` grün.
2. `.env.schema`-Kommentare anpassen, `env.py` regenerieren, pytest laufen lassen.
3. `openspec archive` ausführen; Rollback ist ein Revert der beiden Dateien plus Spec-Änderung – kein Datenbezug.
