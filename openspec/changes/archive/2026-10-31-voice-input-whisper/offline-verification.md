# Offline-Verifikation: Spracheingabe im Flugmodus

## Voraussetzungen

- iPhone mit Safari
- App ist installiert / als PWA zum Home Screen hinzugefügt
- Sprachmodell wurde vorab geladen (Einstellungen → "Sprachmodell laden" aktivieren und warten, bis Status "Bereit" anzeigt)
- Gerät wird vor dem Test in den Flugmodus geschaltet

## Ablauf

1. **Modell vorab laden:**
   - App öffnen → Einstellungen → "Sprachmodell laden" einschalten
   - Warten, bis Status "Bereit" anzeigt
   - Falls gewünscht: Netzwerk-Tab prüfen – es werden Modell-Dateien von `huggingface.co` und die `ort-wasm-*.wasm` geladen

2. **Flugmodus aktivieren:**
   - iPhone in den Flugmodus schalten
   - Sicherstellen, dass WLAN und Mobilfunk aus sind

3. **Session starten:**
   - In der App "Session starten" wählen
   - Einen Schläger mit Range wählen (z. B. 60–110)

4. **Drei Distanzen per Sprache eingeben:**
   - Im Ergebnis-Schritt auf "Spracheingabe" tippen
   - Eine Distanz sprechen (z. B. "dreiundsiebzig")
   - Nach Auto-Stop oder erneutem Tippen wartet die App auf die Erkennung
   - Den erkannten Wert im Bestätigungs-View prüfen
   - "Bestätigen" tippen
   - Vorgang für zwei weitere Distanzen wiederholen

5. **Ergebnis prüfen:**
   - Session beenden
   - In der Statistik müssen alle drei Schläge mit den erkannten Distanzen erscheinen

## Erwartete Netzwerk-Aktivität

- Während Schritt 4 und 5 darf **keine** Netzwerk-Anfrage im Safari-Entwickler-Tools-Netzwerk-Tab erscheinen.
- Audio verlässt das Gerät nicht – die Erkennung läuft lokal im Browser.

## Akzeptanzkriterien

- [ ] Alle drei gesprochenen Distanzen werden korrekt erkannt oder liegen innerhalb der Bestätigungs-Routine korrigierbar
- [ ] Alle drei Schläge werden nach Bestätigung gespeichert
- [ ] Der Netzwerk-Tab bleibt während der Spracheingabe leer
- [ ] Die App zeigt keinen "Offline"-Fehler an, der den Flow blockiert
