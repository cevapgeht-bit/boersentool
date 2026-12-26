# Börsentool

Kurse, Analyse, Signale und Spielgeld als private Webseite. Keine Orders, keine Verbindung zu Brokern, keine Anlageberatung.

GitHub holt die Daten mehrmals am Tag, verschlüsselt sie mit einem Passwort und stellt die Seite bereit. Ohne Passwort ist nur die leere Oberfläche zu sehen.

## Einrichten
1. **Passwort hinterlegen:** Settings → Secrets and variables → Actions → New repository secret. Name `PASSWORT`, dazu ein langes Passwort mit mindestens 14 Zeichen, das du nirgends sonst benutzt.
2. **Seite einschalten:** Settings → Pages → Source: „GitHub Actions“.
3. **Starten:** Actions → „Börsentool aktualisieren“ → Run workflow. Nach ein paar Minuten steht die Adresse unter Settings → Pages.
4. **iPad:** Adresse in Safari öffnen, „Teilen“, „Zum Home-Bildschirm“.

## Was läuft wann
- Zwischenstände der Kurse: geplant werktags alle 10 Minuten, am Wochenende stündlich. GitHub startet sie oft später oder lässt sie aus
- Nachrichten: etwa alle 30 Minuten, nachts nicht
- Schlusskurse, Termine, Signale: werktags am späten Abend

GitHub startet geplante Läufe oft einige Minuten später. Passiert im Projekt 60 Tage lang nichts, schaltet GitHub sie ab. Dann unter Actions wieder einschalten.

## Live-Kurse

**Live-Chart:** Die Marktansicht zeigt den eingebetteten Chart von TradingView, ohne Anmeldung. Aktien und ETFs kommen von der Börse gettex in Euro. Der Chart läuft in einem abgeschotteten Rahmen. Welcher Titel zu welchem Kürzel gehört, steht in `seite/livechart.js`.

Bitcoin, Ethereum, Solana und XRP kommen in Euro direkt von der Kryptobörse Kraken, solange die Seite offen ist. Dafür braucht es keinen Schlüssel.

US-Aktien (freiwillig): Unter Depot → Daten → „Live-Kurse“ lässt sich ein eigener Schlüssel von finnhub.io eintragen. Dann kommen die Kurse der US-Aktien während des US-Handels direkt, solange die Seite offen ist. Der Schlüssel bleibt in diesem Browser und gehört nicht ins Projekt.

## Kurs-Helfer (freiwillig)

Unter Depot → Daten → „Kurs-Helfer“ lässt sich ein kleines eigenes Programm bei Cloudflare einrichten (Ordner `helfer`). Es holt jede Minute Kurse, solange die Seite offen ist. Schlüssel und Adresse bleiben in diesem Browser und bei Cloudflare, nicht im Projekt.

## Gut zu wissen
- Trade Republic: Unter Depot → „Trade Republic einlesen“ lässt sich der Transaktionsexport (CSV) der App einlesen. Die Datei wird nur im Browser gelesen. Prüfung: `node test/einlesen.js`.
- Eigene Einträge liegen nur auf dem Gerät. Unter „Daten“ lässt sich eine Sicherung speichern und wieder einspielen.
- Neues Passwort: das Secret ändern und den Ablauf neu starten.
- Fällt eine Quelle aus, bleibt der alte Stand stehen und der Lauf wird als fehlgeschlagen angezeigt.
- Yahoo Finance ist keine offizielle Schnittstelle und nur für den privaten Gebrauch gedacht. Gib das Passwort deshalb nicht weiter.

Charts: TradingView Lightweight Charts, Apache-Lizenz 2.0.
