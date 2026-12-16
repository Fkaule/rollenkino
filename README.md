# Rollenkino

![Rollenkino](bilder/banner.png)

Intervalltraining auf dem Smart-Trainer, bei dem das YouTube-Video die Hauptsache ist. Vom Training ist nur eine schmale Leiste zu sehen. Kurz vor einem Intervall hält das Video an und Musik läuft, ebenso bei zu hohem Puls.

## Starten

Zwei Wege, Bluetooth geht jeweils nur in Chrome oder Edge, nicht in Safari, Firefox oder DuckDuckGo (die Startseite sagt es dann):

- **Online:** https://fkaule.github.io/rollenkino/ öffnen. Die Fahrt wird dort nicht von selbst gespeichert, am Ende die FIT-Datei herunterladen. Musik ist der eingebaute Takt.
- **Lokal:** Repo laden, Doppelklick auf `start.command` (oder `python3 server.py` und http://localhost:8925/ öffnen). Dann gibt es zusätzlich den Musikordner und das Speichern der Fahrten in `fahrten/`.

Einstellungen und die Liste der gesehenen Videos bleiben im Browser, getrennt je Adresse.

1. Adresse einer YouTube-Playlist einfügen. Gesehene Videos werden übersprungen, angefangene laufen an ihrer Stelle weiter (gemerkt im Browser, nicht im YouTube-Konto).
2. Training wählen: 31 Stück, 30 bis 45 min, fünf Stufen, sortiert nach Grundlage, Tempo, Sweet Spot, Schwelle, VO2max, Sprint und Gemischt.
3. Trainer und Pulsgurt verbinden. Ohne Trainer läuft ein Simulator.
4. FTP und Pulsgrenze eintragen, Start.

## Was es tut

- Trainer über Bluetooth FTMS (Kickr Core): Leistung und Trittfrequenz lesen, im ERG-Modus die Zielleistung setzen.
- Pulsgurt über Bluetooth (Heart Rate Service).
- 10 s vor einem Intervall geht das Video aus: die Kurve wächst aus der Leiste nach oben und zoomt auf das Intervall, Watt und Puls gleiten mit, das Video wird dunkel. In der Mitte steht ein Ring mit der Zeit, dazu läuft Musik. Danach sinkt alles wieder in die Leiste zurück. Um den Ring läuft eine Animation im Takt der Musik (bei Spotify im Takt der Trittfrequenz, weil der eingebettete Player keine Klangdaten herausgibt).
- Wie lange das Video aus bleibt: bei einem starken Intervall (Einstellung „Video aus ab“, voreingestellt 106 % der FTP) bis zu dessen Ende, bei einem leichteren 20 s. Ist die Erholung bis zum nächsten Intervall kürzer als „Video erst ab“ (voreingestellt 90 s), bleibt das Video aus.
- Puls 10 s über der Grenze: das Video geht für 20 s aus, Hinweis und Musik, danach 2 min Ruhe vor dem nächsten Hinweis. Die Vorgabe bleibt, wie sie ist.
- Musik: eine Spotify-Playlist (Adresse auf der Startseite; ganze Lieder nur, wenn man im selben Browser bei Spotify angemeldet ist, sonst kurze Ausschnitte), sonst Dateien im Ordner `musik/` (mp3, m4a, ogg, wav, flac), sonst ein einfacher Takt aus dem Rechner.
- Am Ende Sterne für das Training vergeben; die Karten zeigen den Schnitt, der Filter „Bewertet“ die besten zuerst (bleibt im Browser).
- Aufzeichnung als FIT-Datei in `fahrten/`, jede Minute zwischengespeichert, eine Runde je Abschnitt.

## Tasten während der Fahrt

Leertaste Pause, Pfeil hoch und runter Intensität in Schritten von 5 % (auch über die Knöpfe in der Leiste), Pfeil rechts Abschnitt überspringen, N Video als gesehen abhaken und weiter, H Leiste aus und ein, F Vollbild, Esc beenden. Im Simulator setzt P den Puls über die Grenze, um den Hinweis anzusehen.

## Trainings

Selbst zusammengestellt aus den üblichen Bausteinen des Radtrainings, Vorgaben in Prozent der FTP (Bereiche nach Coggan). Die Stufe ist eine Einschätzung. Eigene Trainings: Eintrag in `js/trainings.js` ergänzen.

## Aufbau

- `index.html`, `css/style.css`: Oberfläche
- `js/app.js`: Ablauf der Fahrt
- `js/trainings.js`: die Trainings (Abschnitte in Prozent der FTP)
- `js/geraete.js`: Bluetooth und Simulator
- `js/medien.js`: YouTube, Musik, Signaltöne
- `js/fit.js`: FIT-Export
- `js/melden.js`: Fenster „Fehler oder Wunsch melden“, ohne Anmeldung
- `meldungen/`: der Empfänger dazu (kleiner Dienst auf Fly.io, speichert nur die Meldung, keine IP-Adressen); `meldungen/holen.sh` holt und zeigt die Meldungen
- `server.py`: lokaler Server (nur 127.0.0.1), listet die Musik, speichert die Fahrten
- `tests/fit_test.mjs`: prüft den FIT-Export mit Garmins Leser (`npm install`, dann `npm test`)

Ansatz für Bluetooth nach [golden-hour-ride](https://github.com/jamiemarsland/golden-hour-ride) (MIT).
