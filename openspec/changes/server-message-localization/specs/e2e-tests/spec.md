## ADDED Requirements

### Requirement: Englische Server-Meldungen sind CI-/E2E-geprüft

Die englische Meldungsregel SHALL zweistufig abgesichert sein: (1) pytest-Tests gegen die App-Fabrik (Testclient) behaupten für jeden katalogisierten Fehlerfall identische Statuscodes, Header und englische `detail`-Texte mit `Accept-Language: de`, `en` und ohne Header; (2) die Deployment-Spec `app/e2e/deployment.spec.js` prüft als Smoke-Schritt gegen den gestarteten Stack, dass derselbe Abweisungsfall (401 ohne/falsches Secret) mit und ohne `Accept-Language` denselben Status und denselben englischen Meldungstext liefert. Zusätzlich belegt eine client-seitige Playwright-Spec, dass die deutsch gepinnte Oberfläche bei einem fehlgeschlagenen Server-Export englische Fehlertexte zeigt (siehe `ui-internationalization`). Kein Test darf dafür echte Nutzerdaten benötigen.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), und der Smoke-Block der Deployment-Spec enthält die Sprachprüfung (übersprungen ohne `E2E_BASE_URL` wie bisher)

#### Scenario: pytest ignoriert den Sprachheader

- **WHEN** `varlock run -- uv run --project server pytest` ausgeführt wird
- **THEN** existieren für Auth-401- und Export-404-Fälle Tests mit `Accept-Language: de`, `en` und ohne Header, die jeweils identische Statuscodes und denselben englischen Text behaupten

#### Scenario: Smoke gegen den Live-Stack

- **WHEN** die Deployment-Spec gegen `E2E_BASE_URL` denselben unberechtigten Request mit und ohne `Accept-Language: de` sendet
- **THEN** ist der Status beide Male 401, der `WWW-Authenticate`-Header identisch und die Meldung beide Male derselbe englische Text

#### Scenario: Deutscher Client zeigt englischen Export-Fehler

- **WHEN** die deutsch gepinnte Oberfläche einen Server-Export gegen einen nicht erreichbaren Server oder mit falschem Secret auslöst
- **THEN** zeigt die Meldung einen englischen Fehlertext ohne deutsches Fehlerfragment
