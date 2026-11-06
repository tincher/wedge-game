# Gerätetest: ios-offline-robustness

Datum: 2026-11-06
Gerät: iPhone (Home-Screen-PWA)
Verbindung: lokales WLAN → Mac HTTPS-Preview (`npm run preview:https -- --host 0.0.0.0 --port 4173`, `https://192.168.178.116:4173`)

## Setup

- Alte PWA vom Home-Bildschirm gelöscht, Safari-Websitedaten für die Adresse geleert (alter, kaputter Worker entfernt)
- Neu installiert via „Zum Home-Bildschirm", Zertifikatswarnung akzeptiert
- Gewartet bis Statusleiste „Offline-fähig" zeigt (SW aktiv, 13 Precache-Einträge)

## Testschritte

1. **Flugmodus nach App-Kill:** App aus dem Task-Manager gewischt → Flugmodus an → PWA über Home-Bildschirm geöffnet → App-Shell lädt aus dem Precache, Spielflow nutzbar. ✅
2. **Flugmodus nach iPhone-Neustart:** iPhone komplett neu gestartet → Flugmodus an → PWA geöffnet → App-Shell lädt, alles funktioniert. ✅
3. **Statusanzeige:** Zeigt nach dem Kaltstart „Offline-fähig" (nicht mehr „Initialisieren …“), da der SW-Status jetzt über `serviceWorker.ready` / `getRegistration().active` erkannt wird statt nur über `navigator.serviceWorker.controller` (in iOS-PWAs oft `null`). ✅

## Ergebnis

Alle Szenarien bestanden. Bekannte Restrisiken bleiben dokumentiert (WebKit-Bug 225083: theoretischer intermittierender Fehlstart nach Neustart+Offline; 7-Tage-Löschregel bei Nichtnutzung).
