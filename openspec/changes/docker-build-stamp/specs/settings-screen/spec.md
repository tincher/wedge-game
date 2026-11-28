# Settings Screen Specification

## ADDED Requirements

### Requirement: Build-Stempel folgt dem gebauten Commit auch ohne Git-Metadaten

Der Build-Stempel (`__WEDGE_BUILD__`, angezeigt als `#build-stamp`) SHALL aus folgender Rangfolge entstehen: (1) `WEDGE_BUILD_STAMP` aus der Build-Umgebung, getrimmt und unverändert als Stempel übernommen; (2) sonst `<kurzer Git-HEAD> <UTC-Build-Zeit>` aus dem Checkout; (3) sonst `unknown`. Ein leerer oder nur aus Leerzeichen bestehender `WEDGE_BUILD_STAMP` MUST wie „nicht gesetzt“ behandelt werden. Damit nennt der Footer auch in einem Container-Build, dessen Kontext kein `.git` enthält, den Commit, aus dem das Image gebaut wurde. Das Stempelformat und die Anzeige im Footer („Build: <Stempel>“, ≥12 px, gedämpft, zusätzlich einmal in der Konsole) bleiben unverändert.

#### Scenario: Build-Env gewinnt gegen den Git-Fallback

- **WHEN** der Build mit `WEDGE_BUILD_STAMP="deadbeef 2026-11-28T00:00:00Z"` ausgeführt wird
- **THEN** enthält das gebaute Bundle genau diesen Stempel, und der Footer zeigt „Build: deadbeef 2026-11-28T00:00:00Z“ – auch wenn im Build-Kontext ein anderer HEAD oder gar kein `.git` vorhanden ist

#### Scenario: Ohne Env-Wert bleibt der lokale Git-Fallback

- **WHEN** `npm run build` ohne `WEDGE_BUILD_STAMP` ausgeführt wird
- **THEN** besteht der Stempel aus dem kurzen HEAD des Checkouts und der UTC-Build-Zeit

#### Scenario: Container ohne Stempel und ohne Git bleibt „unknown“

- **WHEN** ein Docker-Build ohne `WEDGE_BUILD_STAMP` läuft (Kontext ohne `.git`)
- **THEN** bricht der Build nicht ab, und der Footer zeigt „Build: unknown <UTC-Build-Zeit>“
