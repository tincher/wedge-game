## ADDED Requirements

### Requirement: Lokalisierung der Server-Meldungen ist CI-/E2E-geprüft

Die Lokalisierung der Server-Meldungen SHALL zweistufig abgesichert sein: (1) pytest-Tests gegen die App-Fabrik (Testclient) behaupten für jeden katalogisierten Fehlerfall identische Statuscodes und sprachkorrekte `detail`-Texte mit `Accept-Language: de`, `en` und ohne Header; (2) die Deployment-Spec `app/e2e/deployment.spec.js` prüft als Smoke-Schritt gegen den gestarteten Stack, dass derselbe Abweisungsfall (401 ohne/falsches Secret) mit `Accept-Language: en` einen englischen und ohne Header einen deutschen Meldungstext liefert. Kein Test darf dafür echte Nutzerdaten benötigen.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), und der Smoke-Block der Deployment-Spec enthält die Sprachprüfung (übersprungen ohne `E2E_BASE_URL` wie bisher)

#### Scenario: pytest deckt beide Sprachen ab

- **WHEN** `varlock run -- uv run --project server pytest` ausgeführt wird
- **THEN** existieren für Auth-401- und Export-404-Fälle Tests in Deutsch und Englisch mit gleichen Statuscodes

#### Scenario: Smoke gegen den Live-Stack

- **WHEN** die Deployment-Spec gegen `E2E_BASE_URL` einen unberechtigten Request mit `Accept-Language: en` sendet
- **THEN** ist der Status 401 und die Meldung englisch, während derselbe Request ohne Header deutsch antwortet
