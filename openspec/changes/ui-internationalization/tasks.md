## 1. i18n-Grundlage

- [x] 1.1 `i18next` als Abhängigkeit in `app/package.json` ergänzen; Initialisierung in `app/src/i18n/index.js` mit inline registrierten Ressourcen `{ de, en }`, `fallbackLng: 'en'`, ohne Plugins. Verify: `cd app && npm run build` erzeugt den Bundle ohne neue Warnungen; ein Unit-Test prüft `t()` auf beide Sprachen
- [x] 1.2 Sprachauflösung implementieren: `settings.language` schlägt Browser-Ermittlung (`de* → de`, sonst `en`) schlägt Default `en`; ermittelte Sprache wird persistiert. Verify: Unit-Tests für alle vier Fälle (gesetzt de, gesetzt en, nie gesetzt + Browser de, nie gesetzt + Browser fr)
- [x] 1.3 Kataloggerüst `app/src/i18n/locales/de.json` und `en.json` mit hierarchischen Screen-Schlüsseln anlegen; Paritäts-Test (rekursiver Schlüssel-Diff beider Kataloge, Fehler bei Lücke). Verify: `cd app && npm test` mit absichtlich entfernten Schlüssel wird rot, normal grün

## 2. Settings-Feld und Sync

- [x] 2.1 `settingsRepo.js`: Feld `language` (`'de' | 'en' | undefined`) zu DefaultSettings und Kommentar der DB-Store-Struktur ergänzen (kein Schema-Migration nötig – IndexedDB-Wert-Objekte sind schemafrei). Verify: Unit-Test speichert/lädt die Sprache; Bestandssettings ohne Feld bleiben unverändert
- [x] 2.2 Sicherstellen, dass `language` im Settings-Payload des Sync mitgesendet wird und eingehende Serverdaten die Geräteauswahl nicht überschreiben (Settings-Sync bleibt push-only). Verify: Test in `syncService.test.js` zeigt das Feld im ausgehenden Payload und ignoriert ein hypothetisches eingehendes Feld

## 3. String-Extraktion

- [x] 3.1 Alle deutschsprachigen Literale aus `app/src/ui/*.js` (Views, `app.js`, `viewHeader.js`, `firstRunHints.js`, Dialoge, Aria-Labels) in die Kataloge überführen und durch `t()`-Aufrufe ersetzen. Verify: `grep -rn "[A-ZÄÖÜ][a-zä-öü]+ [a-zä-öü]+" app/src/ui --include=*.js | grep -v test` findet keine deutschen Satzliterale mehr außerhalb von Kommentaren; alle View-Tests grün
- [x] 3.2 Boot-/Startup-Fehlerstrings in `main.js` katalogisieren; Watchdog-Strings in `public/boot.js` als eingebettetes de/en-Wörterbuch umsetzen und `document.documentElement.lang` nach Browsersprache setzen; `noscript`-Block zweisprachig machen; `index.html` `lang`-Default bleibt `de`. Verify: Drift-Test vergleicht die Watchdog-Strings gegen die Katalogschlüssel; Unit-Test für `main.js`-Fehlerstrings in beiden Sprachen
- [x] 3.3 Englische Katalogtexte vollständig ausformulieren (inkl. Fachbegriffe: yards/meters, threshold, session). Verify: Paritäts-Test aus 1.3 grün; englische Texte durchlesen und in einem Review-Hinweis in diesem Task festhalten
  - Review-Hinweis: Einheitliche Begriffe sind „yards“/„meters“ (Einheitenkürzel `yd`/`m` bleiben), „threshold“ (nicht „tolerance limit“), „session“, „tolerance“ für die Fehlschlag-Schwelle, „club“ für Schläger, „carry“/„total“ unverändert, „hit rate“/„Ø deviation“, „voice input“. Die Sprachoptionen bleiben Endonyme („Deutsch“/„English“).

## 4. Formate

- [x] 4.1 Helpers `formatDate`/`formatNumber` in `app/src/i18n/format.js` (Intl mit aktiver Sprache; Datum `medium`/`short`, Zahl `maximumFractionDigits: 1`). Verify: Unit-Tests pinschen de/en und prüfen „30.11.2026" vs. englisches Format, „1,5" vs. „1.5"
- [x] 4.2 Alle festen `de-DE`/`de`-Literals in `logic/units.js`, `ui/setupView.js`, `ui/sessionsView.js`, `ui/configView.js` durch die Helpers bzw. `localeCompare(…, i18n.language)` ersetzen; ISO-Zeitstempel-Sortierungen unverändert lassen. Verify: `grep -rn "'de-DE'\|, 'de'" app/src --include=*.js` liefert nur Treffer in Katalog-/Testdateien

## 5. Sprachwechsel und Settings-UI

- [x] 5.1 `languageChanged`-Listener an Router-Render koppeln und `document.documentElement.lang` nachziehen. Verify: Unit-Test wechselt die Sprache und erwartet genau einen Re-Render des aktuellen Screens
- [x] 5.2 Einstellungsseite: Zeile „Anzeigesprache" (bzw. „Interface language") mit Endonym-Optionen „Deutsch"/„English" in die Anzeige-Gruppe einfügen, Autosave-Debounce wie Einheit/Schwelle, Index-Zusammenfassung nennt die aktive Sprache. Verify: `configView.test.js`-Ergänzung prüft Auswahl, gespeicherten Wert und Zusammenfassung

## 6. Tests

- [x] 6.1 Bestehende Vitest-Tests, die deutsche Literal-Strings asserten, auf beide Sprachen parametrisieren (mindestens: ein representative Screen-Test pro View in `en`). Verify: `cd app && npm test` grün
- [x] 6.2 Playwright-Helfer `app/e2e/helpers/lang.js` (setzt Sprache deterministisch auf Deutsch, analog zu `helpers/voiceMocks.js` strukturiert) und in allen bestehenden Specs als Setup einbinden. Verify: Bestehende Specs grün ohne Änderung ihrer deutschen Assertionen
- [x] 6.3 Spec `app/e2e/i18n.spec.js` schreiben: Umschalten auf Englisch ohne Reload, `lang`-Attribut, native Optionsnamen, englisches Datums-/Zahlenformat in der Historie. Verify: `cd app && npm run test:e2e` grün (0 failures), inklusive der neuen Spec

## 7. Dokumentation

- [x] 7.1 README (Abschnitt App) und `AGENTS.md` (Konventionen) um i18n ergänzen: Katalogdateien, Paritäts-Test, wie ein neuer String/Sprache hinzugefügt wird, Hinweis dass CSV-Export und Server-Meldungen hier nicht übersetzt werden. Verify: Ein Leser findet die Katalogpfade und das Kommando für den Paritätscheck

## 8. Abnahme

- [ ] 8.1 Manueller Rundlauf: App im Browser mit `en`-Systemsprache frisch öffnen (Deutsch), Sprache umschalten, jeden Screen einmal in beiden Sprachen ansehen, Formate prüfen. Verify: keine deutsch/englischen Mischscreens, keine rohen Schlüssel, `npm run build` + `npm run test:e2e` grün
