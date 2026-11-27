# Tasks

## 1. Modell-Ablage & Download

- [ ] 1.1 IndexedDB-Store `models` (`{ clubId, payload, fetchedAt }`) zur DB-Migration hinzufügen. Verify: vitest mit fake-indexeddb – Speichern, Ersetzen, Lesen pro `clubId` grün
- [ ] 1.2 Modul `modelService.js`: Download von `GET /api/model/{club_id}` (Timeout, Fehlerunterscheidung 404 vs. technisch), Minimal-Validierung (`club_id`, nicht-leere `weights`), Ablage; bei Fehlern bleibt Bestand unverändert. Verify: vitest mit gemocktem fetch – Erfolg, 404, Netzwerkfehler, ungültiges JSON grün

## 2. Sampling

- [ ] 2.1 Modul `weightedSampler.js`: CDF aus `weights` aufbauen, Ziehung per Inversionsmethode (injizierbare Zufallsquelle für Tests, Default `crypto.getRandomValues`). Verify: vitest – deterministische Ziehung mit fixer Zufallsfolge; Häufigkeitstest über ≥ 10.000 Ziehungen folgt den Gewichten innerhalb grober Toleranzbänder; Ergebnis immer innerhalb der Modell-Range
- [ ] 2.2 `TargetSelector`: modellgestützte Ziehung (Umrechnung m → Anzeige-Einheit, Rundung) oder uniformer Random-Fallback aus der konfigurierten Range, je nach Modell-Vorhandensein. Verify: vitest – beide Pfade, Umrechnung 80 m → 87 yd, Fallback exakt uniform im Bereich

## 3. UI-Integration

- [ ] 3.1 Session-Setup: Button "Modell laden" für den gewählten Schläger, Statusanzeige (kein Modell / Modell aktiv mit `generated_at` und `sample_count`), Hinweise bei 404, Download-Fehler und Range-Abweichung. Verify: manueller Test gegen lokalen Server mit trainiertem Modell
- [ ] 3.2 State Machine: Ziel-Ansage nutzt den `TargetSelector`; Badge "Modell aktiv" im Ansage-View. Verify: manueller Test – Ansagen folgen dem Modell, Badge sichtbar; nach Löschen/ohne Modell wieder uniform

## 4. End-to-End-Verifikation

- [ ] 4.1 E2E: `app/e2e/model-inference.spec.js` (Playwright, `/api/model/*` via `page.route`-Mocks) gemäß e2e-tests-Spec-DELTA – Modell laden + Statusanzeige (inkl. Persistenz über Reload), 404/Netzfehler-Hinweise, modellgestützte Ansagen mit Badge, Random-Fallback ohne Modell, Aufzeichnung läuft weiter. Verify: `npm run test:e2e` grün, inkl. neuer Spec
- [ ] 4.2 Kompletter Pfad auf dem iPhone: Training auf dem Server (`uv run train`) → Modell in der App laden → Session mit modellgestützten Ansagen im Flugmodus spielen → Schläge aufzeichnen → hochladen. Verify: Ansagen gewichtet (Stichprobe notieren), Schläge landen nach Upload in der Server-DB, lokale Löschung nach ACK wie bisher
