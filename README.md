# Börsentool

Kurse, Analyse, Signale und Spielgeld als private Webseite. Keine Orders, keine Verbindung zu Brokern, keine Anlageberatung.

GitHub holt die Daten mehrmals am Tag, verschlüsselt sie mit einem Passwort und stellt die Seite bereit. Ohne Passwort ist nur die leere Oberfläche zu sehen.

## Einrichten
1. **Passwort hinterlegen:** Settings → Secrets and variables → Actions → New repository secret. Name `PASSWORT`, dazu ein langes Passwort mit mindestens 14 Zeichen, das du nirgends sonst benutzt.
2. **Seite einschalten:** Settings → Pages → Source: „GitHub Actions“.
3. **Starten:** Actions → „Börsentool aktualisieren“ → Run workflow. Nach ein paar Minuten steht die Adresse unter Settings → Pages.
4. **iPad:** Adresse in Safari öffnen, „Teilen“, „Zum Home-Bildschirm“.

## Was läuft wann
- Zwischenstände der Kurse: werktags etwa alle 10 Minuten, am Wochenende stündlich
- Nachrichten: etwa alle 30 Minuten, nachts nicht
- Schlusskurse, Termine, Signale: werktags am späten Abend

GitHub startet geplante Läufe oft einige Minuten später. Passiert im Projekt 60 Tage lang nichts, schaltet GitHub sie ab. Dann unter Actions wieder einschalten.

## Gut zu wissen
- Eigene Einträge liegen nur auf dem Gerät. Unter „Daten“ lässt sich eine Sicherung speichern und wieder einspielen.
- Neues Passwort: das Secret ändern und den Ablauf neu starten.
- Fällt eine Quelle aus, bleibt der alte Stand stehen und der Lauf wird als fehlgeschlagen angezeigt.
- Yahoo Finance ist keine offizielle Schnittstelle und nur für den privaten Gebrauch gedacht. Gib das Passwort deshalb nicht weiter.

Charts: TradingView Lightweight Charts, Apache-Lizenz 2.0.
