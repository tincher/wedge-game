# Proposal

## Why

Die Navigation ist über mehrere Changes gewachsen und hat dabei ihre Grammatik verloren:

- **Die Session-Zusammenfassung hat keinen Zurück-Weg im Kopf.** Wer aus der Sessions-Liste kommt, findet zurück nur über „Alle Sessions“ ganz unten – und dieser Button legt einen neuen History-Eintrag an. Sessions → Zusammenfassung → „Alle Sessions“ → Zusammenfassung wächst mit jedem Rundgang; Browser-Zurück landet wieder in der Zusammenfassung.
- **Drei Screens, drei Zurück-Muster.** Einstellungen nutzen den 44-px-Chevron, Sessions einen breiten „← Zurück“-Button, die Zusammenfassung gar keinen. `DESIGN.md` kennt nur den Chevron.
- **Einstellungen sind von der Sessions-Liste nicht erreichbar**, von der Zusammenfassung nur als vierter großer Button im Stapel.
- **„Beenden“ sitzt im Daumenpfad.** In der laufenden Session steht es direkt unter „Weiter“, gleiche Breite, 12 px Abstand. Mit Handschuh ist ein Fehlgriff ein Sessionende mitten im Satz.
- **Der Verlauf zeigt nur Einzelheiten.** Die Sessions-Liste nennt einzelne Einheiten; wie die letzten Sessions zusammen liefen, ist nirgends sichtbar.
- **Eine Undo-Schaltfläche existiert, ist aber unerreichbar.** „↩ Rückgängig“ steht nur im transienten `announcing`-Zustand, den kein Flow rendert. Die Aktion ist toter Code, nicht eine Funktion.
- **Abgebrochene Sessions bleiben für immer offen.** Wer eine Session per Browser-Zurück oder App-Kill verlässt, hinterlässt eine Zeile ohne `endedAt`; sie erscheint in der Liste, lässt sich aber nie abschließen und verfälscht mit den neuen Kennzahlen den Eindruck (Liste 3 Zeilen, Karten 2 Sessions).

Die Einstellungen selbst bleiben unangetastet – sie liefern das Header-Muster, an dem sich die übrigen Screens ausrichten.

## What Changes

- **Ein Kopf-Muster für alle Unterseiten** (aus den Einstellungen): 44×44-Chevron links mit zugänglichem Namen „Zurück“, zentrierter einzeiliger Titel, 57 px Höhe. Sessions und Zusammenfassung übernehmen es; die Einstellungen behalten ihr Aussehen (gemeinsamer Renderer, identisches Markup und identische Klassen). Die Überschrift trägt `tabindex="-1"`, damit Navigation sie fokussiert.
- **Sessions wird der Verlauf-Hub:** oberhalb der Liste eine Kennzahlenzeile mit „Sessions“, „Schläge“ und „Innerhalb Schwelle“. Ehrlich gerechnet: nur abgeschlossene Sessions, jeder Schlag gegen die unveränderliche Schwelle seiner eigenen Session, keine Ø-Abweichung über gemischte Schläger; Altdaten ohne gültige Schwelle zählen bei den Schlägen, nicht in der Trefferquote, und ein leiser Hinweis erklärt das. Ohne abgeschlossene Session erscheint keine Kennzahlenzeile.
- **Die Zusammenfassung bekommt einen echten Zurück-Weg:** Chevron im Kopf zurück zum Ursprung (Sessions-Liste, sonst Setup), ohne neuen History-Eintrag; „Alle Sessions“ entfällt; „Einstellungen“ bleibt als sekundäre Aktion im Fuß; „Neue Session“ bleibt die einzige primäre Aktion.
- **Einstellungen sind überall erreichbar:** von der Sessions-Liste über eine sekundäre Fußaktion; der Zurück-Chevron des Einstellungs-Index kennt die Sessions-Liste als Ursprung.
- **„Beenden“ verlässt den Daumenpfad:** als kompakte 44-px-Aktion in den Kopf der Session, in jedem Zustand; unten bleibt nur die Schlag-Schleife. Die Trefferzahl bleibt im Kopf sichtbar.
- **Tote Undo-UI wird entfernt:** `#undo-shot`, der `onUndoShot`-Handler, das `undoShot`-Event der Maschine und der ungenutzte `lastShot`-Kontext entfallen. Korrekturen bleiben in der Zusammenfassung.
- **Verwaiste Sessions werden nach 24 Stunden geschlossen:** beim App-Start und vor dem Laden der Sessions-Übersicht, mit `endedAt` = letzter Aktivität (spätester Schlag, sonst Startzeit). Jüngere offene Sessions bleiben fortsetzbar; ungültige Zeitstempel werden nicht angefasst. Ein bereits als offen synchronisiertes Session-Ende erreicht den Server über einen Session-Upsert (`ended_at = COALESCE(...)`).
- **Der Setup-Kopf bleibt einzeilig:** Titel und die zwei Aktionen „Sessions“/„Einstellungen“ passen bei 390 px vollständig; unter 360 px kürzt eine Ellipse den Titel, statt ihn zweizeilig zu machen, und die Kopfzeile bleibt 57 px hoch.
- **Keine neuen Routen, Screens oder Abhängigkeiten.** Die Zusammenfassung bleibt `#/statistik/<id>`, die Liste `#/sessions`.

## Capabilities

### New Capabilities

- keine (die bestehende `e2e-tests`-Capability wird erweitert und deshalb unter „Modified Capabilities“ geführt)

### Modified Capabilities

- `session-history`: Kennzahlenzeile über der Liste, Verlauf als erreichbarer Hub, Einstellungen-Fußaktion, Chevron-Zurück zum Setup, offene Sessions nur noch für 24 Stunden.
- `session-stats`: Kopf-Chevron mit Ursprung, Fuß ohne „Alle Sessions“, Einstellungen als Fußaktion, zentrierter Titel.
- `practice-session`: „Beenden“ im Kopf, getrennt von der primären Aktion, weiterhin in jedem Zustand; das unerreichbare Undo entfällt; verwaiste Sessions werden nach 24 Stunden geschlossen.
- `screen-routing`: `#stats-back` und Ursprungs-Zurück ohne Doppel-Einträge, Fallback auf Setup bei Deep-Links, Einstellungs-Ursprung Sessions, einheitliche Kopfzeile mit einzeiligem Titel (Setup eingeschlossen).
- `settings-screen`: Zurück-Ziel des Index kennt die Sessions-Liste.
- `shot-sync`: ein nachgereichtes `endedAt` einer bereits synchronisierten Session erreicht den Server über einen Session-Upsert; ein späteres `null` löscht kein gespeichertes Ende.
- `e2e-tests`: neue Spec `app/e2e/navigation-hub.spec.js`, angepasste `session-tolerance.spec.js`, alle Specs grün.

## Impact

- **App:** `app/src/ui/viewHeader.js` (neu, gemeinsamer Header-Renderer), `app/src/ui/sessionsView.js`, `app/src/ui/statsView.js`, `app/src/ui/sessionView.js`, `app/src/ui/configView.js` (Header-Delegation), `app/src/ui/app.js` (Verlaufs-Kennzahlen, `configBackTarget`, Stats-Zurück, Auto-Close beim Start, Undo-Verdrahtung entfernen), `app/src/logic/historyStats.js` (neu), `app/src/logic/staleSessions.js` (neu), `app/src/repos/sessionsRepo.js` (`closeStaleSessions`), `app/src/state/sessionMachine.js` (Undo-Event und `lastShot` entfernen), `app/src/style.css` (Header, Kennzahlenzeile, Session-Kopf).
- **Server:** `server/src/server/db.py` (Session-Upsert für `ended_at`), `server/tests/test_db.py` (Upsert- und COALESCE-Test).
- **Tests:** Vitest für `historyStats`, `staleSessions`, `sessionsRepo` und die vier Views; Playwright `app/e2e/navigation-hub.spec.js` plus Anpassungen in `app/e2e/session-tolerance.spec.js` und `app/e2e/navigation.spec.js`; Server-Pytest für den Session-Upsert.
- **Design:** `DESIGN.md` präzisiert Navigation (Chevron überall, „Beenden“ im Kopf) und Layout (Kennzahlenzeile im Verlauf); kein neues Token, keine neue Fläche.
- **Out of scope:** In-Session-Undo wieder einführen, automatisch geschlossene Sessions wieder öffnen, offene Sessions jünger als 24 Stunden aus der Liste nehmen, Per-Schläger-Trends über Sessions, Tab-Bar oder Start-Übersicht, Filter/Suche, Routen-Umbau.
