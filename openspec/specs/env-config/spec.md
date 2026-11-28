# env-config Specification

## Purpose

Deklariert, validiert und typisiert die Projektkonfiguration (DB-Pfad, Host/Port, künftige Secrets) über eine committete `.env.schema`, sodass Werte nie im Klartext im Repo liegen und Konfigurationsfehler beim Start scheitern – nicht zur Laufzeit.

## Requirements

### Requirement: Deklarierte Konfigurationsoberfläche

Alle Projekt-Umgebungsvariablen SHALL in einer committeten `.env.schema` deklariert sein – mit Name, Typ, Default (wo sinnvoll), Sensitivitäts-Markierung und Beschreibung. Neue Variablen SHALL dort ergänzt werden, bevor Code sie liest. Die Schema-Datei MUST keine geheimen Werte enthalten und MUST für Personen, Tools und AI-Agents lesbar im Repo liegen.

#### Scenario: Neue Variable ergänzen

- **WHEN** eine neue konfigurierbare Größe (z. B. `WEDGE_RATE_LIMIT`) eingeführt wird
- **THEN** ist sie mit Typ und Beschreibung in der `.env.schema` deklariert, und der Server-Code greift über das typisierte Env-Modul darauf zu (Regeneration inklusive)

#### Scenario: Agent-Kontext ohne Secret-Exposition

- **WHEN** ein AI-Agent (OpenCode) die Konfiguration des Projekts erkundet
- **THEN** findet er Namen, Typen, Defaults und Beschreibungen aller Variablen in der `.env.schema`, aber keinen einzigen geheimen Wert

### Requirement: Validierung scheitert früh beim Start

Server-, Test- und Skript-Prozesse SHALL mit aufgelöster, validierter Konfiguration gestartet werden. Ein als `@required` deklarierter Wert, der fehlt, oder ein Wert, der gegen seinen deklarierten Typ verstößt, MUST den Prozessstart mit einer klaren, benannten Fehlermeldung verhindern – nicht erst zur Laufzeit auffallen.

#### Scenario: Fehlender Pflichtwert

- **WHEN** ein Prozess mit einer Schema-Validierung startet, in der ein als erforderlich deklarierter Wert nicht auflösbar ist
- **THEN** bricht der Start ab und nennt die betroffene Variable und den Grund

#### Scenario: Typverstoß

- **WHEN** ein deklarierter Zahlenwert mit einem nicht-numerischen Inhalt belegt wird
- **THEN** bricht der Start ab und meldet die Variable mit dem erwarteten Typ

### Requirement: Kompatible Umgebungsvariablen-Injektion

Jede deklarierte Variable SHALL dem gestarteten Prozess auch als plain Umgebungsvariable zur Verfügung stehen, sodass bestehendes Verhalten erhalten bleibt. Insbesondere bleibt `WEDGE_DB_PATH` wirksam mit unverändertem Default `server/data/wedge.db`.

#### Scenario: DB-Pfad ohne Überschreibung

- **WHEN** der Server ohne Überschreibung von `WEDGE_DB_PATH` startet
- **THEN** nutzt er wie bisher `server/data/wedge.db`

#### Scenario: DB-Pfad überschreibt weiter

- **WHEN** der Server mit überschriebenem `WEDGE_DB_PATH` startet
- **THEN** nutzt er den überschriebenen Pfad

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

### Requirement: Redaktion sensibler Werte in Ausgaben

Als sensitiv deklarierte Werte MUST aus der Standardausgabe (Logs, Konsole) der unter aufgelöster Konfiguration laufenden Prozesse redigiert werden, damit Transkripte und Terminal-Mitschnitte (z. B. OpenChamber-Browser-/Handy-Ansicht) keine Secrets enthalten.

#### Scenario: Kein Secret im Server-Log

- **WHEN** ein unter aufgelöster Konfiguration laufender Prozess einen als sensitiv deklarierten Wert in seine Standardausgabe schreibt
- **THEN** erscheint der Wert dort redigiert, nicht im Klartext

### Requirement: Sync-Secret als sensitive Deklaration

Das Shared Secret des Sync-Endpunkts SHALL als `WEDGE_SYNC_SECRET` mit `@sensitive` in der `.env.schema` deklariert sein, und der Server SHALL es über das typisierte Env-Modul lesen. Der Wert MUST niemals im Klartext im Repo liegen; Dev- und Prod-Umgebung SHALL unterschiedliche Werte nutzen.

#### Scenario: Secret deklariert ohne Klartext

- **WHEN** ein Agent oder Mensch die `.env.schema` liest
- **THEN** findet er `WEDGE_SYNC_SECRET` mit Typ, Sensitivitäts-Markierung und Beschreibung, aber keinen geheimen Wert

#### Scenario: Server liest das Secret typisiert

- **WHEN** der Server mit aufgelöster Konfiguration startet
- **THEN** steht `WEDGE_SYNC_SECRET` über das typisierte Env-Modul zur Verfügung und wird zur Bearer-Prüfung des Sync-Endpunkts genutzt

### Requirement: Container-Betrieb ohne varlock möglich

Containerisierte Prozesse SHALL allein mit plain Umgebungsvariablen starten können (Self-Hoster-Default); varlock ist dort optional. Der optionale varlock-Modus (Entrypoint `varlock run --`) SHALL dieselben Variablen injizieren, sodass der App-Code in beiden Modi identisch bleibt, und SHALL Validierung sowie Redaktion sensibler Werte bieten.

#### Scenario: Self-Hoster ohne varlock

- **WHEN** ein Container nur mit gesetzten plain Umgebungsvariablen startet
- **THEN** läuft der Prozess ohne varlock-Installation mit denselben Werten

#### Scenario: Optionaler varlock-Modus im Container

- **WHEN** der Container über `varlock run --` gestartet wird
- **THEN** wird die Konfiguration beim Start gegen die Schema validiert und sensitive Werte erscheinen redigiert in den Logs
