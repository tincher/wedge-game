## Context

Strings liegen heute inline in `app/src/ui/*.js` (Views, App-Shell, Fehlerflächen), in `app/src/main.js` (Boot-Fehler) und im klassischen Skript `app/public/boot.js` (Watchdog; CSP-bedingt ohne Imports). Formatierungen sind fest: `Intl.NumberFormat('de-DE', …)` in `logic/units.js` und `ui/setupView.js`, `toLocaleString('de-DE', …)` in `sessionsView.js`/`configView.js`, `localeCompare(…, 'de')` in `configView.js`. Die Einstellungen (`repos/settingsRepo.js`) kennen noch kein Sprachfeld. Projektkonvention ist Vanilla-JS ohne Framework; die Nutzung einer i18n-Bibliothek wurde vom Nutzer ausdrücklich entschieden („as long as offline still works"). Siehe auch proposal.md – Why.

## Goals / Non-Goals

**Goals:**

- Deutsch und Englisch als vollständige UI-Sprachen, offline aus dem Bundle.
- Ein einziger Mechanismus für Text- und Format-Lokalisierung, damit zukünftige Sprachen nur einen Katalog brauchen.
- Sprachwechsel ohne Reload, `lang`-Attribut konsistent.
- Bestehende Tests/E2E bleiben stabil (Suite läuft fest auf Deutsch).

**Non-Goals:**

- Übersetzung von CSV-Exporten (bleibt englisch), von Server-Meldungen (Change `server-message-localization`) und von Voice-Grammatik/TTS (Change `voice-multilingual-models`).
- Weitere Sprachen als de/en; RTL-Unterstützung; Manifest-Lokalisierung (Markenname „Wedge Game" ist sprachneutral).
- Rechtschreib-/Regiolekt-Varianten (nur `de`, nicht `de-AT` …).

## Decisions

1. **Bibliothek: `i18next` (Core, ohne Plugins).** Ressourcen werden als JS-Objekte inline registriert (`resources: { de: { translation: … }, en: … }`); `HttpBackend`/`LanguageDetector`-Plugins entfallen, weil alles offline aus dem Bundle kommen muss und die Erkennung eine Einzeiler-Fallback-Regel ist. Alternative (eigenes 40-Zeilen-Modul) wurde vom Nutzer zugunsten der Bibliothek verworfen; Framework-Konvention bleibt bei UI-Rendering unangetastet.
2. **Katalog-Layout: `app/src/i18n/locales/{de,en}.json`, ein Namespace, hierarchische Schlüssel nach Screen** (`setup.title`, `session.end`, `common.saved`, …). Unit-Test erzwingt Schlüssel-Parität beider Kataloge (Rekursiver Diff) – das ist der Guard gegen „halbe" Übersetzungen; zur Laufzeit greift der Fallback `en`.
3. **Sprachauflösung** in `app/src/i18n/index.js`: `settings.language` (nur `'de'|'en'`, explizit gesetzt) schlägt Browsersprache (`navigator.language`, `de*→de`, sonst `en`), diese schlägt Default `en`. `language === undefined` im Settings-Repo bedeutet „nie gewählt" → Ermittlung läuft (bei Bestandsinstallation damit genau einmal, weil das Speichern der App die ermittelte Sprache persistiert). Die ermittelte/feste Sprache wird als Settingswert gespeichert; Sync sendet das Feld im Settings-Payload mit, Pull findet nicht statt (Settings-Sync ist push-only).
4. **Umschalten:** `i18next.on('languageChanged')` → `render()` des aktuellen Routers (die Views sind rein deklarativ aufgebaut, ein Re-Render ist der etablierte Mechanismus); zusätzlich `document.documentElement.lang`. Kein Reload, kein State-Verlust (Session-Maschine bleibt unberührt).
5. **Formate:** Neue Helpers `formatDate(d)`, `formatNumber(n)` in `app/src/i18n/format.js`, intern `Intl` mit `i18n.language` (Datum: `dateStyle: 'medium', timeStyle: 'short'`; Zahl: `maximumFractionDigits: 1` wie heute). Alle festen `'de-DE'`/`'de'`-Literals in Format-/Sortieraufrufen werden ersetzt; Zeitstempel-Sortierungen (`localeCompare` auf ISO-Strings) bleiben sprachunabhängig.
6. **Boot-Shell:** `boot.js` bekommt ein eingebettetes Wörterbuch `{ de: {...}, en: {...} }` (gleiche Strings wie Katalog, dupliziert, weil das Skript CSP-bedingt kein Modul importieren darf) und setzt `document.documentElement.lang` vor dem Timeout. Der `noscript`-Block nennt beide Sprachen in einer Zeile. Nach erfolgreichem Boot ist der Katalog Maßstab; das Duplikat wird durch einen Test gegen Drift gesichert (ein Unit-Test vergleicht die Watchdog-Strings gegen `de.json`/`en.json`).
7. **Benennung im Picker:** Optionen heißen immer „Deutsch"/„English" (Endonym-Konvention), sonst folgt die Zeile der aktiven Sprache.

## Risks / Trade-offs

- **String-Extraktion ist eine Breitwand-Änderung** über alle Views: Fehler sind still (falscher Schlüssel). Gegenmittel: Paritäts-Test, View-Tests, die beide Sprachen rendern (bestehende Tests werden auf `t()`-Aufrufe umgestellt), sowie ein Test, dass kein deutsch aussehendes Literal (> 2 Wörter) in `src/ui` verbleibt (Graylist-Kommentare ausgenommen).
- **Duplikat der Boot-Strings** (Beschluss 6) kann driftet; abgedeckt durch den Drift-Test.
- **Update wechselt Bestandsnuttersprache**, wenn deren Browser Englisch ist – vom Nutzer bewusst entschieden („Everyone gets browser detection once").
- **Bundle-Wachstum** um i18next (~40 KB min) + Kataloge (zweistellig KB) – unkritisch gegenüber dem Vosk-Modell; Precache-Manifest ändert sich nur um die neuen Chunks.
- **E2e-Bruch bei Umbenennung**: Deutsche Literal-Assertions bleiben gültig, weil die Suite fest auf Deutsch gepinnt wird (e2e-Delta).
