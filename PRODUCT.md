# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primärer Nutzer ist heute der Erbauer selbst: ein Golfer, der Distanzkontrolle auf der Range trainiert, mit dem iPhone als einzigem Gerät – oft offline oder im Flugmodus, mit Schläger und Handschuh in der Hand. Die App ist für den eigenen Gebrauch gebaut und soll geteilt werden; eine öffentliche Version ist geplant, aber ohne Wachstums- oder Umsatzziel.

Für die öffentliche Version sind ausdrücklich **beide Erfahrungsstufen gleichrangig** angesprochen: Einsteiger, die vor allem wissen wollen, wie weit sie schlagen, und ambitionierte Hobby-Golfer, die gezielt an ihrem Distanzspiel arbeiten. Kein Level wird bevorzugt.

Sprache: Deutsch ist der heutige Stand; **Mehrsprachigkeit ist ein geplantes Produktziel** (UI, Ansagen und Zahlenwörter).

## Product Purpose

Wedge Game macht Range-Training zu einer freihändigen Schleife: Die App sagt eine zufällige Ziel-Distanz für den gewählten Schläger an, hört kontinuierlich auf das gesprochene Ergebnis, liest den erkannten Wert zurück und speichert den Schlag nach 3 Sekunden Stille automatisch. Am Session-Ende stehen Treffergüte (Anteil innerhalb der Fehlschlag-Schwelle) und durchschnittliche Abweichung – gesamt und pro Schläger.

Erfolg ist bewusst nicht als Kennzahl definiert: kein kommerzielles Ziel, kein Abo, keine Reichweitenvorgabe. Das Produkt wurde für den Eigenbedarf gebaut und wird geteilt („ich will es einfach teilen"). Ein Aufruf-Zähler auf einer späteren Website ist eine vage Idee, kein festgelegtes Erfolgsmaß; eine Website existiert noch nicht.

## Positioning

Coach-Stimme und Notizblock in einem – ohne dass das Telefon in die Hand genommen wird. Ziel-Ansage, dauerhaftes Zuhören, gesprochene Korrektur und Auto-Bestätigung laufen ohne Tipp, ohne Netz, ohne Konto und ohne Kosten. Die Erkennung läuft auf dem Gerät (Vosk/WASM, Grammatik auf deutsche Zahlenwörter 1–250 beschränkt); Audio verlässt das Telefon nie. Ein Nachbarprodukt kann die Schlagstatistik kopieren, nicht aber die freihändige Schleife, ohne lokale Spracherkennung selbst zu bauen.

## Operating Context

- **Range / Übungsabschlag**, iPhone als installierte Home-Screen-PWA, häufig im Flugmodus.
- Draußen: helles Licht, Wetter, Hintergrundgeräusche; Golfhandschuh; Bedienung einhändig oder gar nicht – das Telefon kann in Tasche oder Bag bleiben.
- Deutsche Oberfläche, deutsche TTS-Ansagen, deutsche Zahlenwörter (1–250) als einzige Sprachgrammatik.
- Lokale Speicherung in IndexedDB; optionaler Sync zu einem Heimserver (FastAPI) – standardmäßig aus, Server-URL vorbefüllt.
- iOS kann lokale Daten bei langer Nichtnutzung verwerfen; die App weist darauf hin, regelmäßig zu synchronisieren.
- Entwicklungsumgebung: macOS/Linux-Heimserver (`http://wedge.internal`), HTTPS ist für den Service-Worker auf dem iPhone Pflicht.

## Capabilities and Constraints

**Vorhanden:** Schlägerverwaltung mit Distanz-Range (Min/Max, validiert), Session-Setup mit Range-Override nur für die Session, Modus Carry/Total (Default Carry), uniform zufällige Ziel-Distanz, deutsche TTS-Ansage plus visuelle Anzeige, kontinuierliche freihändige Spracheingabe mit 3-Sekunden-Korrekturfenster, Auto-Bestätigung mit tiefem Bestätigungston, gleichwertige Numpad-Eingabe, Undo des letzten Schlags, Sessions-Übersicht, Session-Statistik mit Bearbeiten/Löschen einzelner Schläge, Einheiten-Umschaltung Yards/Meter, Fehlschlag-Schwelle.

**Geplant (OpenSpec-Changes):** CSV-Export einer Session und aller Sessions, Server-Sync (Keep-and-Mark, Shared-Secret-Auth), Toleranz-Felder pro Session (absolut/prozentual), Docker-Deployment, später ML-gestützte Ziel-Ansagen und Trainings-Pipeline.

**Technische Constraints:**

- App bewusst ohne JS-Framework: Vanilla JS + Vite (`app/`).
- Offline ist Kernversprechen: kompletter Spielflow nach einmaligem Laden, inklusive App-Shell und Vosk-Modell im Precache; Audio verlässt das Gerät nie.
- iOS/Safari-Härtung: HTTPS nötig, `sw.js` als einzelne Datei ohne `importScripts`, `/` explizit im Precache.
- Werte werden in der Einheit gespeichert, in der sie eingegeben/angesagt wurden; Umrechnung nur zur Anzeige (1 Yard = 0,9144 m, gerundet).
- Spracheingabe akzeptiert heute ausschließlich deutsche Zahlenwörter/Ziffern von 1 bis 250.
- Server ausschließlich über `uv`; SQLite-Pfad über `WEDGE_DB_PATH` überschreibbar.

**Offene Produktentscheidungen (nicht erfunden):** Wie die öffentliche Mehrbenutzer-Version aussieht – Konten/Auth, Per-User-Daten, ob der Heimserver Sync-Ziel bleibt – ist nicht entschieden; die Roadmap verlangt, Trainings-Pipeline und Modell-Inferenz dann auf Per-User-Daten und Auth zu prüfen. Ebenso offen: Preismodell (heute keines), konkrete Zielsprachen und der Zeitpunkt einer Website.

**Terminologie:** Session, Schlag, Ziel-Distanz, Ist-Distanz, Range, Carry/Total, Fehlschlag-Schwelle, Yards/Meter.

## Brand Commitments

- **Name:** Wedge Game.
- **Icon-Motiv:** das Golf-Wedge-Motiv aus `Polished Golf Wedge on Lush Fairway.png`, randlos, ohne hellen Rand und ohne doppelte Eckenrundung, in 192×192 und 512×512 (Spec `pwa-home-screen-branding`).
- **Tonalität:** deutsche UI, informelle Ansprache („du", z. B. „Lege in den Einstellungen mindestens einen Schläger an."), sachlich und knapp; Ansagen nennen Zahl und Einheit („73 Yards").
- **Versprechen:** freihändig, offline, ohne Konto, ohne Kosten; gesprochene Daten bleiben auf dem Gerät.

## Evidence on Hand

- `openspec/specs/` – acht Haupt-Specs (practice-session, voice-shot-entry, club-configuration, local-shot-log, session-stats, session-history, pwa-home-screen-branding, e2e-tests) als verbindliche Verhaltensbeschreibung.
- `openspec/changes/` und `docs/change-roadmap.md` – geplanter Scope und Abhängigkeiten (Sync, Toleranz, Exporte, Docker).
- `app/e2e/` – Playwright-Suite inklusive deterministischer Voice-/TTS-Mocks (`app/e2e/helpers/voiceMocks.js`); Vitest-Unit-Tests für Logik, Repos und State Machine.
- `Polished Golf Wedge on Lush Fairway.png` – Logo-/Icon-Quelle im Repo-Root.
- **Nicht vorhanden:** Testimonials, Kunden, Presse, Benchmarks, Nutzungszahlen, Preise. Zukünftige Arbeit darf solche Belege nicht erfinden. Ein Aufruf-Zähler ist nur eine Idee.

## Product Principles

1. **Freihändig zuerst.** Braucht ein Schritt mitten im Schlag einen Tipp, ist die Schleife kaputt.
2. **Offline ist das Produkt, kein Modus.** Komplette Session und Sprachmodell funktionieren im Flugmodus; Audio verlässt das Gerät nie.
3. **Das Telefon ist Coach, nicht Dashboard.** Es spricht, hört zu, bestätigt – und tritt sonst zurück.
4. **Ehrliche Daten statt schmeichelhafter.** Ziele sind zufällig, Werte werden wie eingegeben gespeichert, Statistik nutzt die konfigurierte Schwelle.
5. **Teilen bleibt niedrigschwellig.** Heute ohne Konto, Kosten oder Tracking; öffentliche Funktionen dürfen das persönliche Werkzeug nicht in ein Datensammelprodukt verwandeln.

## Accessibility & Inclusion

- Freihändige, einhändige Bedienung und Lesbarkeit bei Außenlicht sind Produktanforderungen, keine Extras (Sprachschleife, große Bedienelemente).
- Kein formeller Standard (z. B. WCAG-Stufe) wurde bestätigt; Konformität darf nicht behauptet werden.
- Heute nur deutsche Spracheingabe; Mehrsprachigkeit ist geplant, konkrete Sprachen und Reihenfolge sind offen.
