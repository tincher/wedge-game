## Why

Die env-config-Spec verlangt unter „Keine Klartext-Secrets im Repo" pauschal verschlüsselte Werte in `.env.local` und dass Klartext-Secret-Dateien nicht existieren. Der varlock-Docker-Override braucht aber genau eine plaintext-, gitignored-, read-only gemountete `.env.local`, weil Container kein Verschlüsselungs-Backend haben (host-verschlüsselte Werte crashen mit „Decryption failed"). Die zuletzt korrigierte Deployment-Doku (bdbb670) und die Spec widersprechen sich damit formal – dieselbe Unschärfe spiegelt sich in den `.env.schema`-Kommentaren und im daraus generierten Env-Modul.

## What Changes

- **env-config-Spec präzisiert:** Die Verschlüsselungs-Pflicht gilt für den Host-Workflow (Entwickler-Rechner, `varlock encrypt`). Für Container-Deployment ist eine plaintext `.env.local` ausdrücklich erlaubt, sofern sie gitignored bleibt, read-only gemountet wird und nie committet wird. Der Pre-Commit-Scan und das Verbot von Klartext-Secrets **im Repo** bleiben unverändert.
- **`.env.schema`-Kommentare:** Host-Verschlüsselung und Container-Plaintext klar getrennt (Header-Regeln und `WEDGE_SYNC_SECRET`-Kommentar).
- **`server/src/server/env.py`:** aus dem Schema regeneriert (nur Doku-Strings ändern sich, Code identisch).
- **e2e-tests-Delta:** CI-/Smoke-Schritte (Schema-Validierung, pytest, bestehendes Hook-Verhalten) – kein browser-sichtbares Verhalten ändert sich.

Nicht in Scope: andere Specs, README/AGENTS.md (bereits korrekt), Laufzeitcode, Hook-Logik.

## Capabilities

### New Capabilities

Keine.

### Modified Capabilities

- `env-config`: Requirement „Keine Klartext-Secrets im Repo" wird auf den Host-Workflow eingegrenzt und erlaubt explizit eine plaintext, gitignored, read-only gemountete `.env.local` für Container-Deployment.
- `e2e-tests`: Delta-Spec mit CI-/Smoke-Abdeckung für die geänderte Konfigurations-Doku und die unveränderte Hook-/Scan-Wirkung.

## Impact

- `openspec/specs/env-config/spec.md` (nach Archivierung)
- `.env.schema` (Kommentare), `server/src/server/env.py` (regeneriert)
- Keine App-, Server-Logik- oder Deployment-Änderung; `.gitignore` und Pre-Commit-Hook bleiben unverändert
