## ADDED Requirements

### Requirement: Sprachmodelle sind über eine Liste verwaltbar

Die App SHALL eine datengetriebene Liste verfügbarer Voice-Modelle führen (zunächst: Deutsch `vosk-model-small-de-0.15`, Englisch `vosk-model-small-en-us-0.15`). Der Nutzer SHALL über die Einstellungen keines, eines oder mehrere Modelle herunterladen und heruntergeladene Modelle wieder löschen können. Jeder Download MUST nur auf ausdrücklichen Nutzerwunsch erfolgen, vom eigenen App-Host (`/models/`) kommen, mit sichtbarem Fortschritt laufen und das Modell so cachen, dass die Erkennung danach offline verfügbar ist. Ein automatischer oder impliziter Download (etwa beim Aktivieren der Spracheingabe) MUST nicht stattfinden.

#### Scenario: Modell herunterladen

- **WHEN** der Nutzer in der Modell-Liste Englisch herunterlädt
- **THEN** zeigt die App den Fortschritt, und danach steht das Modell als geladen (offline nutzbar) in der Liste

#### Scenario: Mehrere Modelle parallel

- **WHEN** der Nutzer beide Modelle lädt
- **THEN** sind beide geladen und die Sprachwahl-Regel kann zwischen ihnen entscheiden

#### Scenario: Modell löschen

- **WHEN** der Nutzer ein geladenes Modell löscht
- **THEN** ist der Cache-Platz wieder frei, die Liste zeigt es als nicht geladen, und die übrigen geladenen Modelle bleiben funktionsfähig

#### Scenario: Frische Installation ohne Modell

- **WHEN** in einer frisch installierten App noch kein Modell geladen ist und der Nutzer in einer Session das Mikrofon nutzt
- **THEN** bleibt die Spracheingabe aktiv, die erste Erkennungs-Nutzung zeigt eine Fehlermeldung (Text englisch aus dem Fehlerkatalog, unabhängig von der UI-Sprache) mit lokalisiertem Verweis (Link/Button) auf die Modell-Liste der Einstellungen, und es startet kein stiller Download

### Requirement: Modell- und Sprachwahl

Die App SHALL für die Erkennung das Modell verwenden, das der aktiven UI-Sprache entspricht, sofern geladen; andernfalls SHALL sie ein beliebiges geladenes Modell verwenden (Präferenz: zuletzt geladenes). Das Zahlen-Parsing SHALL der Sprache des tatsächlich verwendeten Modells folgen, nicht der UI-Sprache. Ist kein Modell geladen, gilt das Fehlerverhalten der Modell-Liste (englischer Fehlertext mit lokalisiertem Link).

#### Scenario: UI und Modell stimmen überein

- **WHEN** die UI-Sprache Englisch ist und das englische Modell geladen ist
- **THEN** wird das englische Modell zur Erkennung verwendet

#### Scenario: Passendes Modell fehlt

- **WHEN** die UI-Sprache Englisch ist, aber nur das deutsche Modell geladen ist
- **THEN** wird das deutsche Modell verwendet, und englisch gesprochene Zahlen werden nicht verstanden, deutsche hingegen schon (Parsing folgt dem Modell)

#### Scenario: Kein Modell geladen

- **WHEN** die Spracheingabe aktiv ist, aber kein Modell geladen ist und der Nutzer eine Zahl sprechen will
- **THEN** meldet die App das fehlende Modell (englischer Fehlertext) mit lokalisiertem Verweis auf die Einstellungen statt zu schweigen oder automatisch herunterzuladen

### Requirement: Ansagesprache folgt der UI-Sprache

Die Sprachausgabe (TTS) SHALL in der aktiven UI-Sprache erfolgen (`de` → `de-DE`, `en` → `en-US`) und angesagte Inhalte (Zahl plus Einheit) aus den Textkatalogen der aktiven Sprache beziehen. Eine separate, nie sichtbare TTS-Sprache-Einstellung existiert nicht.

#### Scenario: Englische Ansage bei englischer UI

- **WHEN** die UI-Sprache Englisch ist und der Wert 73 erkannt wird
- **THEN** sagt die App „73 yards" mit englischer Stimme (`lang="en-US"`) an

#### Scenario: Deutsche Ansage bei deutscher UI

- **WHEN** die UI-Sprache Deutsch ist und der Wert 73 erkannt wird
- **THEN** sagt die App „73 Yards" mit deutscher Stimme (`lang="de-DE"`) an

### Requirement: Sprachabhängiges Zahlen-Parsing

Die App SHALL aus dem Transkript die gesprochene Distanz als Zahl extrahieren – aus deutschen Zahlenwörtern (z. B. „dreiundsiebzig", „hundertfünf"), englischen Zahlenwörtern (z. B. „seventy three", „one hundred five", „two hundred fifty") sowie aus Ziffern. Die Parsing-Sprache folgt der Sprache des verwendeten Modells. Unterstützt werden ausschließlich Werte von **1 bis 250**; erkannte Werte außerhalb der plausiblen Range werden nicht übernommen.

#### Scenario: Deutsches Zahlenwort wird erkannt

- **WHEN** das Transkript „dreiundsiebzig" enthält und die aktive Range 60–110 ist
- **THEN** wird der Wert 73 im Bestätigungsdialog angezeigt

#### Scenario: Englisches Zahlenwort wird erkannt

- **WHEN** das Transkript „one hundred five" enthält
- **THEN** wird der Wert 105 im Bestätigungsdialog angezeigt

#### Scenario: Zahl außerhalb von 1–250

- **WHEN** das Transkript eine Zahl größer als 250 oder 0 enthält (z. B. „dreihundert" / „three hundred")
- **THEN** wird kein Wert übernommen und die App meldet „nicht verstanden" mit Angebot zur erneuten Eingabe

#### Scenario: Unverständliche Eingabe

- **WHEN** aus dem Transkript keine plausible Zahl extrahiert werden kann
- **THEN** zeigt die App eine Meldung und bietet erneute Spracheingabe oder manuelle Eingabe an

## MODIFIED Requirements

### Requirement: Modell-Management

Das Laden der Modelle erfolgt ausschließlich über die Modell-Liste der Einstellungen (siehe Requirement „Sprachmodelle sind über eine Liste verwaltbar"); Modell-Dateien werden nicht in den Service-Worker-Precache aufgenommen. Davon getrennt SHALL der ausführbare ASR-Code (das `vosk-browser`-Bündel) erst geladen werden, wenn die Sprachfunktion aktiviert ist oder eine Session mit aktivierter Sprache startet; ein bloßer Aufruf des Setups mit deaktivierter Sprache MUST diesen Code nicht anfordern. Nach dem ersten Laden SHALL der Code wie die übrigen App-Assets aus dem Service-Worker-Precache kommen, damit die Erkennungs-Engine ohne Netzwerk startet. Das Laden des Codes MUST die TTS-Ansage beim Session-Start nicht verzögern.

#### Scenario: Erstmaliger Modell-Download

- **WHEN** der Nutzer in der Modell-Liste der Einstellungen den Download eines Modells auslöst
- **THEN** lädt die App die Modell-Dateien mit sichtbarem Fortschritt und meldet die Bereitschaft danach

#### Scenario: Modell ist gecacht

- **WHEN** der Nutzer die Sprachfunktion nach erfolgreichem Download erneut nutzt
- **THEN** steht die Erkennung ohne erneuten Download bereit

#### Scenario: Modell kommt nicht aus dem Precache

- **WHEN** die frisch installierte PWA im Flugmodus zum ersten Mal eine Session mit aktivierter Sprache öffnet und kein Modell über die Liste geladen wurde
- **THEN** startet die Engine aus dem Precache, aber die Erkennung meldet das fehlende Modell (englischer Fehlertext) mit lokalisiertem Link zu den Einstellungen

#### Scenario: ASR-Code kommt aus dem Precache

- **WHEN** die installierte PWA im Flugmodus eine Session mit aktivierter Sprache startet
- **THEN** lädt der ASR-Code aus dem Service-Worker-Precache und die Engine startet ohne Netzwerk

#### Scenario: Setup ohne Sprache lädt keinen ASR-Code

- **WHEN** die App mit deaktivierter Spracheingabe geöffnet wird
- **THEN** wird das `vosk-browser`-Bündel nicht angefordert

### Requirement: Vollständig lokale Erkennung

Die Spracherkennung SHALL ausschließlich auf dem Gerät stattfinden. Während Aufnahme und Erkennung MUST keine Netzwerkverbindung erforderlich sein und Audio MUST das Gerät nicht verlassen. Der Download von Modell-Dateien über die Modell-Liste ist der einzige erlaubte Netzwerkzugriff dieser Funktion. Die Erkennung SHALL mittels einer grammatik-beschränkten Spracherkennung (Vosk, WebAssembly) erfolgen, deren erlaubte Phrasen genau die Zahlenwörter 1–250 der Sprache des verwendeten Modells (Deutsch oder Englisch) und das Token `[unk]` umfassen.

#### Scenario: Erkennung im Flugmodus

- **WHEN** das verwendete Sprachmodell einmal geladen wurde und das Gerät im Flugmodus ist
- **THEN** funktioniert Aufnahme und Erkennung einer Distanz ohne Einschränkung

#### Scenario: Grammatik-beschränkte Erkennung einer Distanz

- **WHEN** der Nutzer „dreiundsiebzig" sagt und die Grammatik des deutschen Modells auf Zahlenwörter 1–250 beschränkt ist
- **THEN** liefert die Erkennung „dreiundsiebzig" als Transkript

#### Scenario: Englische Grammatik

- **WHEN** das englische Modell aktiv ist und der Nutzer „seventy three" sagt
- **THEN** liefert die Erkennung „seventy three" als Transkript

#### Scenario: Eingabe außerhalb der Grammatik

- **WHEN** der Nutzer etwas sagt, das keinem Zahlenwort 1–250 der Modell-Sprache entspricht (z. B. „hallo" / „hello")
- **THEN** liefert die Erkennung `[unk]` oder ein leeres Transkript, und die App meldet „nicht verstanden" mit Angebot zur erneuten Eingabe

### Requirement: Audio-Feedback für erkannte Werte

Die App SHALL jeden erkannten gültigen Wert sofort per TTS ansagen, damit der Nutzer weiß, was verstanden wurde; die Ansage erfolgt in der aktiven UI-Sprache mit lokalisiertem Zahlen-/Einheitentext.

#### Scenario: Erkannten Wert vorlesen

- **WHEN** die App den Wert 73 aus dem Audiostream erkannt hat
- **THEN** sagt sie „73 Yards" (Deutsch) bzw. „73 yards" (Englisch), je nach aktiver Einheit und UI-Sprache, an, bevor die 3-Sekunden-Phase beginnt

## REMOVED Requirements

### Requirement: Deutsches Zahlen-Parsing

**Reason**: Ersetzt durch das sprachabhängige Zahlen-Parsing (siehe ADDED-Anforderung); die deutsche Funktionalität bleibt vollständig enthalten.

**Migration**: Alle bisherigen deutschen Szenarien gelten unverändert weiter; englische Zahlenwörter kommen neu hinzu.
