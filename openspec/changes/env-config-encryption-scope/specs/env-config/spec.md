## MODIFIED Requirements

### Requirement: Keine Klartext-Secrets im Repo

Werte lokaler Overrides SHALL im Host-Workflow (Entwickler-Rechner) verschlüsselt in der gitignored `.env.local` gespeichert werden (`varlock encrypt --file .env.local`). Für Container-Deployment SHALL eine **plaintext** `.env.local` ausdrücklich erlaubt sein, weil Container kein varlock-Verschlüsselungs-Backend haben; diese Datei MUST gitignored bleiben und dem Container read-only gemountet werden. In beiden Workflows MUST im Repo keine Klartext-Secret-Datei existieren, `.env.local` MUST niemals committet werden, und ein Commit, der einen aufgelösten Secret-Wert enthält, MUST durch den unveränderten Pre-Commit-Scan (`varlock scan --staged`) blockiert werden.

#### Scenario: Host-Override verschlüsselt

- **WHEN** ein Entwickler auf seinem Rechner ein lokales Secret in der `.env.local` ablegt
- **THEN** ist der Wert mit `varlock encrypt --file .env.local` verschlüsselt, die Datei bleibt gitignored, und ein Agent oder Reviewer findet in der `.env.schema` nur Name, Typ und Beschreibung

#### Scenario: Plaintext-Override im Container erlaubt

- **WHEN** der Server-Container im varlock-Override mit einer plaintext `.env.local` als read-only Mount startet
- **THEN** validiert varlock die Werte gegen die `.env.schema` und der Start gelingt ohne Verschlüsselungs-Backend; es wird keine Entschlüsselung erwartet und kein Klartext-Secret im Image oder Repo abgelegt

#### Scenario: `.env.local` bleibt in beiden Workflows unversioniert

- **WHEN** `git check-ignore .env.local` bzw. `git status --short` nach dem Anlegen einer verschlüsselten (Host) oder plaintext (Container) `.env.local` ausgeführt wird
- **THEN** meldet Git die Datei als ignoriert, und kein Commit enthält sie oder einen daraus aufgelösten Secret-Wert

#### Scenario: Secret-Wert im Commit blockieren

- **WHEN** ein Commit einen im Schema als sensitiv deklarierten Wert im Klartext enthält
- **THEN** verhindert der Pre-Commit-Hook den Commit mit Hinweis auf den Fund – unabhängig davon, ob der Wert aus einem Host- oder Container-Override stammt
