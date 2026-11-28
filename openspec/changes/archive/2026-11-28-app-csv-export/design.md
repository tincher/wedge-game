# Design

## Context

Daten liegen lokal in IndexedDB (`sessionsRepo`, `shotsRepo`); `session-tolerance` liefert die session-eigenen Toleranz-Felder und den exakten Innerhalb-Check. Die App ist offline-first; iOS Safari ist die Zielplattform. Siehe proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Rohwerttreuer, self-describing CSV-Export (Einzel + Alle), offline
- Identisches Schema für App- und Server-Export (Wiederverwendung der Spalten-Definition)

**Non-Goals:**
- Server-seitiger Export (Change `server-csv-export`)
- ZIP/Mehrdatei-Export, andere Formate (JSON etc.)
- Export der globalen Einstellungen (nur Session-Daten)

## Decisions

1. **Eine Zeile pro Schlag, Session-Metadaten wiederholt.** Flat, analysefreundlich (Excel/pandas-Pivots). *Alternativen:* eine Zeile pro Session (verworfen – Verlust der Rohdaten); zwei Dateien Summary+Detail (verworfen – zwei Downloads auf iOS, unnötig).

2. **Rohwerte in gespeicherter Einheit, keine Rundung.** Ziel/Ist wie gespeichert, `unit` pro Zeile (gemischte Einheiten möglich – Nutzerentscheidung). `deviation` = |Ist − Ziel|, exakte Ganzzahl-Arithmetik in Schlag-Einheit. *Alternative:* Anzeige-Einheit wie in der Statistik – verworfen (Nutzer will maximale Präzision).

3. **Self-describing Toleranz-Spalten, immer gefüllt.** `tolerance_mode`, `session_tolerance`, `tolerance_unit` (auch im Prozent-Modus mit der Session-Einheit gefüllt – Nutzerentscheidung). `within_threshold` wird aus der Session-Schwelle berechnet (exakter Check aus `session-tolerance`), nicht aus den aktuellen Settings. *Alternative:* globale Schwelle zum Exportzeitpunkt – verworfen (nicht reproduzierbar).

4. **Einheitliches Spalten-Set als gemeinsame Definition.** Reihenfolge: `session_started, session_ended, club, mode, range_min, range_max, tolerance_mode, session_tolerance, tolerance_unit, shot_nr, target, actual, deviation, unit, within_threshold, synced`. Booleans als `yes`/`no`. `shot_nr` = Reihenfolge innerhalb der Session nach `createdAt`. Alle-Export sortiert Sessions neueste zuerst (konsistent mit `session-history`). Dieselbe Spalten-Definition wird vom Server-Export gespiegelt (Design dort).

5. **Format:** Komma, Punkt-Dezimal, ISO-8601-Zeitstempel (wie gespeichert), UTF-8 ohne BOM, Header; RFC-4180-Quoting für Felder mit Komma/Quote/Newline. *Alternative:* Semikolon für deutsches Excel – verworfen (Standard-CSV; Nutzer hat Format bestätigt).

6. **Download als Blob + Anchor-Click** (`URL.createObjectURL`, `download`-Attribut), iOS-Safari-tauglich; eine Datei pro Export (kein ZIP). Dateinamen mit Datum (`wedge-session-2026-11-27.csv`).

7. **UI-Platzierung (Nutzerentscheidung):** "Alle exportieren" in den Einstellungen; Einzel-Export-Button in der Session-Zusammenfassung. Kein Export-Button in der Sessions-Übersicht.

8. **Keine Alt-Sessions** (Nutzerentscheidung): Sessions ohne Toleranz-Felder existieren nicht; kein Fallback.

9. **Leerfälle:** Session ohne Schläge → Header-only-Datei; keine Sessions → Hinweis, keine Datei.

## Risks / Trade-offs

- [Gemischte Einheiten in einer Datei] → bewusst (Rohwerttreue); `unit`-Spalte macht es eindeutig
- [iOS-Download-Verhalten (Share-Sheet statt Datei-Download)] → Blob+Anchor ist der etablierte Weg; manueller iPhone-Test als Verifikation
- [Große Historie im Alle-Export] → Datenmenge klein (wenige hundert Bytes pro Schlag); In-Memory-Erzeugung unkritisch
- [Schema-Drift zwischen App- und Server-Export] → gemeinsame Spalten-Definition/Doku; beide Changes referenzieren dieselbe Reihenfolge

## Migration Plan

1. CSV-Modul + Export-Service mit Tests
2. Buttons in statsView/configView
3. Manueller iPhone-Test (Download/Share, Flugmodus)
4. Rollback: Buttons entfernen; keine Datenänderung
