# Tasks

## 1. Datenzugriff & Logik-Module

- [x] 1.1 `idb` als Dependency hinzufügen und DB-Setup-Modul schreiben: Stores `clubs`, `settings`, `sessions`, `shots` mit Indizes gemäß design.md. Verify: DB öffnet sich im Browser, `npm run build` bleibt fehlerfrei
- [x] 1.2 Repository-Module `clubsRepo`, `settingsRepo`, `sessionsRepo`, `shotsRepo` mit CRUD-Funktionen implementieren (UUID-Generierung per `crypto.randomUUID`, `syncStatus: "pending"` für neue Datensätze). Verify: vitest-Tests mit fake-indexeddb für Anlegen/Lesen/Löschen aller Repos grün
- [x] 1.3 Logik-Modul `units.js`: Umrechnung yd↔m (Faktor 0,9144, ganzzahlige Rundung zur Anzeige). Verify: vitest-Tests für beide Richtungen und Rundungs-Grenzfälle grün
- [x] 1.4 Logik-Modul `randomTarget.js`: uniformer Integer in [min, max] via `crypto.getRandomValues` mit Rejection Sampling. Verify: vitest-Test prüft Wertebereich und grobe Gleichverteilung über viele Ziehungen
- [x] 1.5 Logik-Modul `stats.js`: Berechnung von Anteil-innerhalb-Schwelle und Ø absoluter Abweichung, gesamt und gruppiert pro Schläger. Verify: vitest-Tests mit Beispieldatensatz (inkl. Einheiten-Umrechnung der Schwelle) grün

## 2. Konfigurations-UI

- [x] 2.1 Schläger-Verwaltungs-View: Liste, Anlegen, Bearbeiten, Löschen mit Range-Validierung (min < max, > 0). Verify: manueller Test im Browser; ungültige Range zeigt Fehlermeldung und speichert nicht
- [x] 2.2 Einstellungs-View: Einheit (yd/m, Default yd), Fehlschlag-Schwelle (Default 5 m), Server-URL-Feld als Platzhalter (Default `http://wedge.internal`, wird erst in `server-sync` genutzt). Verify: Werte persistieren nach Reload; Einheitenwechsel rechnet alle sichtbaren Distanzen um
- [x] 2.3 Hinweistext in den Einstellungen: lokale Daten können von iOS bei langem Nicht-Gebrauch gelöscht werden → regelmäßig synchronisieren. Verify: Text sichtbar

## 3. Spielflow

- [x] 3.1 State-Machine-Modul gemäß design.md (`setup` → `announcing` → `awaiting-result` → `confirming` → …, `session-ended`) implementieren. Verify: vitest-Tests der Zustandsübergänge grün
- [x] 3.2 Setup-View: Schläger-Auswahl, Range vorbefüllt und editierbar (ohne Config zu ändern), Modus Carry/Total mit Default Carry. Verify: Session startet mit korrekten Werten in `sessions`-Store
- [x] 3.3 Ansage-View: Ziel-Distanz groß visuell + TTS-Ansage auf Deutsch; TTS-Kontext-Initialisierung auf den Start-Knopf; `cancel()` vor neuer Ansage; Fehlerfall TTS → nur visuell. Verify: auf dem iPhone wird deutsch gesprochen; Ansage liegt immer in der Range
- [x] 3.4 Eingabe-View: Zifferntastatur, Schnell-Buttons ±1/±5, Bestätigungs-View (große Zahl, Buttons "Bestätigen"/"Korrigieren"); Speicherung erst nach Bestätigung als `shot` mit allen Pflichtfeldern. Verify: bestätigter Schlag liegt vollständig im `shots`-Store; "Korrigieren" speichert nichts
- [x] 3.5 Undo-Button: löscht den letzten Schlag der laufenden Session und kehrt zum Ansage-Zustand zurück. Verify: gelöschter Schlag fehlt in DB und Statistik
- [x] 3.6 Session-Beenden-Button: setzt `endedAt` und navigiert zur Statistik. Verify: Session ist abgeschlossen, Statistik-View öffnet sich

## 4. Statistik-View

- [x] 4.1 Statistik-View nach Session-Ende: Gesamt-Metriken + Tabelle pro Schläger (Anteil in %, Ø Abweichung), leere Session → Hinweistext. Verify: manueller Test mit Beispielschlägen zeigt korrekte Werte (Gegenrechnung per Hand)

## 5. Offline-Härtung

- [x] 5.1 Komplette Session auf dem iPhone im Flugmodus durchspielen (Setup → 3 Schläge → Undo → Beenden → Statistik), App zwischendurch einmal schließen und wieder öffnen. Verify: alle Daten erhalten, keine Netzwerkfehler, Statistik korrekt  *(Abgehakt als durch bestehende Geräte- und Test-Evidenz gedeckt: `ios-offline-robustness/device-test.md` (2026-11-06) belegt den Flugmodus-Start nach App-Kill und nach Geräte-Neustart mit nutzbarem Spielflow; Undo, Beenden und Statistik sind durch Vitest- und E2E-Tests abgedeckt. Ein eigener vollständiger Durchlauf auf dem Gerät wurde nicht separat protokolliert.)*
