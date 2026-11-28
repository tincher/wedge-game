# Proposal

## Why

Die Navigation ist über mehrere Changes gewachsen und hat dabei ihre Grammatik verloren:

- **Die Session-Zusammenfassung hat keinen Zurück-Weg im Kopf.** Wer aus der Sessions-Liste kommt, findet zurück nur über „Alle Sessions“ ganz unten – und dieser Button legt einen neuen History-Eintrag an. Sessions → Zusammenfassung → „Alle Sessions“ → Zusammenfassung wächst mit jedem Rundgang; Browser-Zurück landet wieder in der Zusammenfassung.
- **Drei Screens, drei Zurück-Muster.** Einstellungen nutzen den 44-px-Chevron, Sessions einen breiten „← Zurück“-Button, die Zusammenfassung gar keinen. `DESIGN.md` kennt nur den Chevron.
- **Einstellungen sind von der Sessions-Liste nicht erreichbar**, von der Zusammenfassung nur als vierter großer Button im Stapel.
- **„Beenden“ sitzt im Daumenpfad.** In der laufenden Session steht es direkt unter „Weiter“, gleiche Breite, 12 px Abstand. Mit Handschuh ist ein Fehlgriff ein Sessionende mitten im Satz.
- **Der Verlauf zeigt nur Einzelheiten.** Die Sessions-Liste nennt einzelne Einheiten; wie die letzten Sessions zusammen liefen, ist nirgends sichtbar.

Die Einstellungen selbst bleiben unangetastet – sie liefern das Header-Muster, an dem sich die übrigen Screens ausrichten.

## What Changes

- **Ein Kopf-Muster für alle Unterseiten** (aus den Einstellungen): 44×44-Chevron links mit zugänglichem Namen „Zurück“, zentrierter einzeiliger Titel, 57 px Höhe. Sessions und Zusammenfassung übernehmen es; die Einstellungen behalten ihr Aussehen (gemeinsamer Renderer, identisches Markup und identische Klassen). Die Überschrift trägt `tabindex="-1"`, damit Navigation sie fokussiert.
- **Sessions wird der Verlauf-Hub:** oberhalb der Liste eine Kennzahlenzeile mit „Sessions“, „Schläge“ und „Innerhalb Schwelle“. Ehrlich gerechnet: nur abgeschlossene Sessions, jeder Schlag gegen die unveränderliche Schwelle seiner eigenen Session, keine Ø-Abweichung über gemischte Schläger; Altdaten ohne gültige Schwelle zählen bei den Schlägen, nicht in der Trefferquote, und ein leiser Hinweis erklärt das. Ohne abgeschlossene Session erscheint keine Kennzahlenzeile.
- **Die Zusammenfassung bekommt einen echten Zurück-Weg:** Chevron im Kopf zurück zum Ursprung (Sessions-Liste, sonst Setup), ohne neuen History-Eintrag; „Alle Sessions“ entfällt; „Einstellungen“ bleibt als sekundäre Aktion im Fuß; „Neue Session“ bleibt die einzige primäre Aktion.
- **Einstellungen sind überall erreichbar:** von der Sessions-Liste über eine sekundäre Fußaktion; der Zurück-Chevron des Einstellungs-Index kennt die Sessions-Liste als Ursprung.
- **„Beenden“ verlässt den Daumenpfad:** als kompakte 44-px-Aktion in den Kopf der Session, in jedem Zustand; unten bleibt nur die Schlag-Schleife. Die Trefferzahl bleibt im Kopf sichtbar.
- **Der Setup-Kopf bleibt einzeilig:** Titel und die zwei Aktionen „Sessions“/„Einstellungen“ passen bei 390 px vollständig; unter 360 px kürzt eine Ellipse den Titel, statt ihn zweizeilig zu machen, und die Kopfzeile bleibt 57 px hoch.
- **Keine neuen Routen, Screens oder Abhängigkeiten.** Die Zusammenfassung bleibt `#/statistik/<id>`, die Liste `#/sessions`.

## Capabilities

### New Capabilities

- keine (die bestehende `e2e-tests`-Capability wird erweitert und deshalb unter „Modified Capabilities“ geführt)

### Modified Capabilities

- `session-history`: Kennzahlenzeile über der Liste, Verlauf als erreichbarer Hub, Einstellungen-Fußaktion, Chevron-Zurück zum Setup.
- `session-stats`: Kopf-Chevron mit Ursprung, Fuß ohne „Alle Sessions“, Einstellungen als Fußaktion, zentrierter Titel.
- `practice-session`: „Beenden“ im Kopf, getrennt von der primären Aktion, weiterhin in jedem Zustand.
- `screen-routing`: `#stats-back` und Ursprungs-Zurück ohne Doppel-Einträge, Fallback auf Setup bei Deep-Links, Einstellungs-Ursprung Sessions, einheitliche Kopfzeile mit einzeiligem Titel (Setup eingeschlossen).
- `settings-screen`: Zurück-Ziel des Index kennt die Sessions-Liste.
- `e2e-tests`: neue Spec `app/e2e/navigation-hub.spec.js`, angepasste `session-tolerance.spec.js`, alle Specs grün.

## Impact

- **App:** `app/src/ui/viewHeader.js` (neu, gemeinsamer Header-Renderer), `app/src/ui/sessionsView.js`, `app/src/ui/statsView.js`, `app/src/ui/sessionView.js`, `app/src/ui/configView.js` (Header-Delegation), `app/src/ui/app.js` (Verlaufs-Kennzahlen, `configBackTarget`, Stats-Zurück), `app/src/logic/historyStats.js` (neu), `app/src/style.css` (Header, Kennzahlenzeile, Session-Kopf).
- **Tests:** Vitest für `historyStats` und die vier Views; Playwright `app/e2e/navigation-hub.spec.js` plus Anpassungen in `app/e2e/session-tolerance.spec.js` und `app/e2e/navigation.spec.js`.
- **Design:** `DESIGN.md` präzisiert Navigation (Chevron überall, „Beenden“ im Kopf) und Layout (Kennzahlenzeile im Verlauf); kein neues Token, keine neue Fläche.
- **Out of scope:** Undo-Erreichbarkeit im Hands-Free-Flow, offene Sessions in der Liste, Per-Schläger-Trends über Sessions, Tab-Bar oder Start-Übersicht, Filter/Suche, Routen-Umbau.
