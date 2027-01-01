# Rollenkino

![Rollenkino](bilder/banner.png)

Intervalltraining auf dem Smart-Trainer, bei dem das YouTube-Video die Hauptsache ist. Vom Training ist nur eine schmale Leiste zu sehen. Kurz vor einem Intervall hält das Video an und Musik läuft, ebenso wenn der Puls voraussichtlich länger über der Grenze bleibt.

## Starten

Drei Wege, Bluetooth geht jeweils nur in Chrome oder Edge (Rechner oder Android), nicht in Safari, Firefox oder DuckDuckGo (die Startseite sagt es dann):

- **Online:** https://fkaule.github.io/rollenkino/ öffnen. Die Fahrt wird dort nicht von selbst gespeichert, am Ende die FIT-Datei herunterladen. Musik ist der eingebaute Takt.
- **Mit Konto:** https://rollenkino.fly.dev/ (nur mit Google-Anmeldung und Einladung; alle anderen nutzen die Fassung auf GitHub Pages). Videos und Playlists laufen auf jedem Gerät an der gemerkten Stelle weiter, Fahrten gehen auf Klick zu Strava, am Ende oder später, und Freunde vergleichen ihre Woche und sehen sich gegenseitig die Fahrten an.
- **Lokal:** Repo laden, Doppelklick auf `start.command` (oder `python3 server.py` und http://localhost:8925/ öffnen). Dann gibt es zusätzlich den Musikordner und das Speichern der Fahrten in `fahrten/`.

Ohne Konto bleiben Einstellungen und die Liste der gesehenen Videos im Browser, getrennt je Adresse.

**Am Handy und Tablet:** quer und hochkant, mit Knöpfen statt Tasten. Am Handy quer hat die Leiste vier große Knöpfe, alles Seltenere liegt beschriftet hinter den drei Punkten. „Nur Video“ blendet sie aus, dann füllt das Video den Schirm. Auf Android in Chrome mit Trainer und Pulsgurt. Auf iPhone und iPad kann kein üblicher Browser Bluetooth, dort braucht es einen eigenen wie [Bluefy](https://apps.apple.com/de/app/id1492822055), das Trainer und Pulsgurt verbindet. Bluefy legt die Seite am iPhone quer zwischen Kerbe und rundes Eck und färbt den Streifen daneben selbst; die App nutzt dort die ganze Seite, den Streifen erreicht sie nicht. Startet das Video nicht von selbst, einmal darauf tippen. Während der Fahrt in der Seite bleiben: im Hintergrund hält das Handy sie an.

1. Adresse einer YouTube-Playlist einfügen. Statt der Adresse stehen danach Name und Bild da, ein Klick darauf öffnet sie wieder (bei der Musik genauso). Die Playlist geht bei dem Video weiter, das zuletzt lief, an der gemerkten Stelle. Gesehene Videos werden übersprungen (gemerkt in Rollenkino, nicht im YouTube-Konto). Über „Videos auswählen“ lassen sich aus den noch offenen Videos welche aussuchen, sie laufen in der Reihenfolge des Antippens, danach geht es mit den übrigen weiter (YouTube nennt höchstens die ersten 200 einer Playlist). Bei jedem Video steht, ob es in die Zeit passt, in der das gewählte Training Video zeigt. Andere angefangene Playlists stehen darunter zum Antippen. Das Häkchen an einem Video heißt: schon gesehen (den Verlauf von YouTube kann keine App lesen).
- Radfilme: nach „Filme zeigen“ schlägt die Startseite Filme vor, die in die Zeit ohne Intervalle passen: eine feste Auswahl (`js/filme.js`), dazu einmal am Tag das Neueste ab 15 min aus drei Kanälen. Der gewählte Film läuft zuerst, danach die eigene Playlist.
2. Training wählen: 58 Stück, 30 min bis 2 h, fünf Stufen, filterbar nach Art (Grundlage, Tempo, Sweet Spot, Schwelle, VO2max, Sprint, Gemischt) und Länge.
3. Trainer und Pulsgurt verbinden. Fehlt einer davon, fragt die App beim Start nach. Ohne Trainer läuft ein Simulator, ein Streifen oben sagt es die ganze Fahrt über. Verbindet man den Trainer unterwegs, beginnt die Aufzeichnung von da an.
4. FTP und Pulsgrenze eintragen, Start.

## Was es tut

- Trainer über Bluetooth FTMS (Kickr Core): Leistung und Trittfrequenz lesen, im ERG-Modus die Zielleistung setzen.
- Filme von Netflix, Disney+, aus Mediatheken und anderen (Auswahl „Kleines Fenster über dem Film“): Sie lassen sich nicht einbetten und laufen in einem anderen Tab. Beim Start öffnet Rollenkino ein kleines Fenster mit Zeit, Watt, Puls und Profil, das immer vorn bleibt, auch über einem Film im Vollbild (Document Picture-in-Picture, Chrome und Edge am Rechner). Es öffnet als flacher Streifen für den oberen oder unteren Rand, so breit, wie Chrome es zulässt (80 % des Bildschirms). Wer am Rand zieht, bekommt je nach Form eine andere Anordnung (Streifen, zwei Zeilen, Block, Säule), die Schrift ist immer so groß, wie es passt, und beim nächsten Mal öffnet es in dieser Größe. Vor harten Intervallen steht dort „Film anhalten“, danach „Film weiter“. Anhalten muss man selbst, eine Webseite kommt an den anderen Tab nicht heran.
- Virtuelle Gänge für Räder ohne Schaltung (Zwift Cog), 24 Gänge, bei voller Kraft (FTP-Tests) und ohne ERG-Modus. Schalten mit Zwift Click, Play oder Ride, mit den Pfeiltasten oder den Knöpfen in der Leiste. Im ERG-Modus ändern dieselben Tasten die Intensität.
  - Rechnung (`js/gaenge.js`): aus Trittfrequenz und Gang folgt das Tempo auf einer gedachten Straße mit 1 % Steigung und daraus die Leistung; der Trainer bekommt die Steigung, bei der er im echten Gang genauso viel verlangt. Die echte Übersetzung misst die App aus Tempo und Trittfrequenz des Trainers.
  - Click v2 und Play bestehen aus zwei Teilen, jeder wird einzeln verbunden.
  - Beim Click v2 gehören beide Teile verbunden, auch wer nur rechts schaltet: Der rechte allein schläft gut 1 min nach dem letzten Tastendruck ein. Zusammen bleiben sie wach, die App schickt dafür alle 3 s ein „RideOn“, bis 10 min lang niemand mehr tritt oder schaltet.
  - Zwift sperrt die Tasten am linken Teil nach rund 50 s, wenn er länger nicht mit der Zwift-App verbunden war. Rechts schaltet + hoch und B herunter. Der linke meldet jede Taste des rechten noch einmal, gezählt wird sie einmal.
  - Schläft ein Controller ein oder reißt die Verbindung ab, verbindet ihn meist die nächste Taste von selbst wieder. Chrome am Mac vergisst Geräte aber, die länger als 3 min nicht gesucht wurden und dann abreißen: dafür erscheint in der Leiste „Schaltung“ (Taste V), beim Trainer und beim Pulsgurt genauso.
  - Ein echter Zwift Click (nur der rechte Teil) verbindet sich und schaltet (Dezember 2026), alles andere ist nur mit nachgebauten Geräten getestet. Protokollwissen aus [BikeControl](https://github.com/OpenBikeControl/bikecontrol), [zwiftplay](https://github.com/ajchellew/zwiftplay) und [Voltonaut](https://github.com/stammkneipe-dev/voltonaut), das Wachhalten des Click v2 aus [zwiftboard](https://github.com/thomaschampagne/zwiftboard) und [click2whoosh](https://github.com/NicolaM96/click2whoosh).
- Pulsgurt über Bluetooth (Heart Rate Service).
- Beenden (X oder Esc) hält die Fahrt an und fragt: Speichern, Verwerfen oder Weiterfahren. Verwerfen schickt nichts an das Konto und löscht lokal die zwischengespeicherte Datei in `fahrten/`; gesehene Videos und Stellen bleiben gemerkt.
- Einstellung „Video immer an“: das Video läuft die ganze Fahrt, vor jedem Intervall kommt nur ein kurzer Hinweis, die Töne bleiben.
- 10 s vor einem Intervall geht das Video aus: die Kurve wächst aus der Leiste nach oben und zoomt auf das Intervall, Watt und Puls gleiten mit, das Video wird dunkel. In der Mitte steht ein Ring mit der Zeit, dazu läuft Musik. Danach sinkt alles wieder in die Leiste zurück. Um den Ring läuft eine Animation im Takt der Musik (bei Spotify im Takt der Trittfrequenz, weil der eingebettete Player keine Klangdaten herausgibt).
- Wie lange das Video aus bleibt: bei einem starken Intervall (Einstellung „Video aus ab“, voreingestellt 106 % der FTP) bis zu dessen Ende, bei einem leichteren 20 s. Ist die Erholung bis zum nächsten Intervall kürzer als „Video erst ab“ (voreingestellt 90 s), bleibt das Video aus.
- Pulsmodell (`js/puls.js`): hoher Puls ist kein Problem, nur wer lange über der Grenze fährt, kann sich nicht mehr auf das Video konzentrieren. Das Modell rechnet jede Sekunde mit dem kommenden Leistungsprofil voraus und schaltet das Video nur aus, wenn der Puls voraussichtlich mindestens 1 min über der Grenze bleibt (aus ab Grenze + 1, wieder an unter Grenze − 3, damit es nicht flackert). Kein Hinweis als Text: Über dem Trainingsprofil steht der Puls, gemessen als Linie und ab jetzt gestrichelt der erwartete, dazu die Grenze und hell hinterlegt die Zeiten ohne Video. Linie und Zeiten kommen aus derselben Rechnung, nach der das Video ausgeht. Am Handy quer ist die Leiste dafür zu flach, dort steht der Puls nur in der großen Ansicht.
  - Aufbau: Pulskinetik als lineares System erster Ordnung, angetrieben von der Leistung, mit einem schnellen Anteil (Zeitkonstante τ, beim Abfall 1,5 τ) und einem langsamen für die kardiovaskuläre Drift (τ_lang): Puls = a + b1·x1 + b2·x2, dx/dt = (P − x)/τ. Dazu eine Korrektur aus dem gemessenen Puls (10 s gemittelt) für Tagesform und Wärme.
  - Lernen: nach jeder Fahrt mit Puls (ab 15 min) passt der Browser a, b1, b2 per kleinster Quadrate an, τ und τ_lang über ein Raster, und hängt die Werte an den Verlauf. Die Vorhersage mittelt die letzten fünf Fahrten. An fünf echten Fahrten lag der erwartete Puls 2 min voraus im Mittel 4 Schläge daneben und 10 min voraus 8 (bleibt er einfach wie jetzt: 8 und 15). Aus drei bis vier Fahrten gelernt sind es 2 bis 3 Schläge, bei der ersten Fahrt noch 7 und 15.
  - Grundlagen: [Mazzoleni u. a. 2016](https://doi.org/10.1007/s12283-015-0193-3) (Pulsdynamik beim Radfahren, angetrieben von der Leistung), [Coyle und González-Alonso 2001](https://pubmed.ncbi.nlm.nih.gov/11337829/) (kardiovaskuläre Drift).
- Analyse (Reiter „Analyse“ und der Kasten „Heute im Vergleich“ am Ende der Fahrt, `js/form.js`): wird die Ausdauer besser?
  - Messung: jedes Training außer den FTP-Tests beginnt mit denselben 7 min, 2 min ansteigend und 5 min bei 80 % der FTP. Der mittlere Puls der letzten 2 min zählt, umgerechnet auf gleiche Watt und die gewohnte Trittfrequenz. Immer zum selben Zeitpunkt, weil der Puls bei gleicher Leistung im Lauf einer Fahrt von selbst steigt. Mit Pulsgurt folgt dieser Teil nicht der eingestellten Intensität; wer sie währenddessen ändert, ändert ihn um denselben Anteil. Die Watt der Messung bleiben auch bei einer neuen FTP gleich, solange sie zwischen 70 und 88 % der FTP liegen; danach gibt es neue, und die älteren Messungen werden mit den Schlägen je Watt umgerechnet. FTP-Tests behalten ihr eigenes Einfahren, damit das Testergebnis vergleichbar bleibt.
  - Urteil: eine Gerade durch die letzten 12 Wochen, Ausreißer zählen weniger. Frühestens nach 8 Fahrten und 4 Wochen, und nur, wenn die Änderung klar größer ist als das, was von Tag zu Tag ohnehin schwankt (etwa 3,5 Schläge). Nachgerechnet mit zwei Fahrten je Woche: ohne echte Änderung meldet ein halbes Jahr in weniger als 10 % der Fälle fälschlich eine, ein Rückgang um 5 Schläge in 8 Wochen ist nach 12 Wochen in gut der Hälfte der Fälle erkannt, einer um 8 Schläge in 95 %. Davor gibt es die Hinweise „eher besser“ und „eher schlechter“, sie erscheinen ohne echte Änderung in etwa jedem dritten Halbjahr. Sonst steht dort „Etwa gleich“ oder „Noch offen“.
  - Dazu die FTP aus Tests (verglichen werden nur gleiche Tests, Fehler 3,7 %) und der Umfang der letzten 4 Wochen.
  - Grundlagen: [Buchheit 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC3936188/) und [Shushan u. a. 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10039193/) (Puls bei fester Leistung: Messfehler und Zusammenhang mit der Ausdauer), [Bennett u. a. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8639084/) (auf der eigenen Rolle nach 3 Wochen 3 bis 5 Schläge weniger), [Scharhag-Rosenberger u. a. 2009](https://pubmed.ncbi.nlm.nih.gov/19346973/) (nach etwa 3 Monaten sinkt er kaum noch, deshalb zusätzlich Tests), [Moore u. a. 2008](https://pubmed.ncbi.nlm.nih.gov/17960509/) (Trittfrequenz), [Matta u. a. 2022](https://pubmed.ncbi.nlm.nih.gov/35537457/) (Fehler eines 20-min-Tests zu Hause), [Montero und Lundby 2017](https://pubmed.ncbi.nlm.nih.gov/28133739/) (Umfang).
- Musik: eine Spotify-Playlist (Adresse auf der Startseite; ganze Lieder nur, wenn man im selben Browser bei Spotify angemeldet ist, sonst kurze Ausschnitte), sonst Dateien im Ordner `musik/` (mp3, m4a, ogg, wav, flac), sonst ein einfacher Takt aus dem Rechner.
- Am Ende Sterne für das Training vergeben; die Karten zeigen den Schnitt, der Filter „Bewertet“ die besten zuerst (bleibt im Browser).
- Aufzeichnung als FIT-Datei in `fahrten/`, jede Minute zwischengespeichert, eine Runde je Abschnitt. Der Download heißt `Rollenkino - Name des Trainings.fit`, in `fahrten/` kommen Datum und Uhrzeit dazu.
- Keine Fahrt geht verloren: Der Browser sichert die laufende Fahrt alle 10 s. Nach Absturz, Neuladen oder einem Fehler am Ende bietet die Startseite sie wieder an, mit „Speichern“ und „Verwerfen“, bis es ihre Datei gibt.

## Knöpfe und Tasten während der Fahrt

In der Leiste stehen nur Zahlen und was als Nächstes kommt. Am Rechner erscheinen die Knöpfe, sobald sich die Maus bewegt: Intensität, Größe, **Pause**, **Abschnitt** (überspringen), **Video** (nächstes), **Ändern** und **Beenden**. „Beenden“ geht jederzeit, zum Beispiel mitten im Ausfahren, und speichert alles bis dahin. „Ändern“ (Taste E) hält die Fahrt an und führt zurück zur Startseite. Dort lassen sich Pulsgrenze, FTP, Video, Musik oder das Training ändern, auch Trainer und Pulsgurt neu verbinden. „Weiterfahren“ macht an derselben Stelle weiter. Ein anderes Training beginnt von vorn, die Aufzeichnung bleibt eine einzige Fahrt.

Leertaste Pause, Pfeil hoch und runter Intensität in Schritten von 5 % (auch über die Knöpfe in der Leiste), Pfeil rechts Abschnitt überspringen, N Video als gesehen abhaken und weiter, Z eins davon zurücknehmen, H Leiste aus und ein, F Vollbild, Esc beenden. Im Simulator setzt P den Puls über die Grenze, zum Ausprobieren des Pulsmodells.

Verklickt? Nach „Abschnitt“ und „Video“ steht 10 s lang unten rechts „Zurück“ (Taste Z), auch für mehrere Schritte nacheinander. Es führt genau an die Stelle, an der du warst, und nennt sie, zum Beispiel „Erholung, noch 0:18“ oder „Video bei 7:27“. Das Video gilt dann wieder als nicht gesehen. Die Sekunden dazwischen bleiben in der Aufzeichnung, zählen aber weder zur Pulsmessung noch zum FTP-Test. Wer mitten in der Pulsmessung überspringt, bekommt für diese Fahrt keine.

## Konto

Server ohne fremde Pakete in `konto/server.js` (Node, SQLite), auf Fly.io. Er liefert dieselbe Seite aus wie GitHub Pages, aber nur Angemeldeten; alle anderen bekommen eine kleine Anmeldeseite (`konto/tor.html`) mit dem Weg zur freien Fassung. Was gespeichert wird, steht in [datenschutz.html](datenschutz.html).

- **Anmeldung:** Google, nur die Kennnummer (`openid`), kein Name, keine Mail.
- **Abgleich:** beim Öffnen, jede Minute der Fahrt, am Ende und bei Änderungen. Die Regeln stehen in `js/abgleich.js` und gelten im Browser und auf dem Server: gesehen bleibt gesehen, sonst gewinnt die weitere Stelle im Video, bei der Playlist das zuletzt gelaufene Video.
- **Nur im eigenen Konto:** FTP, Gewicht und Pulsgrenze gehen mit auf alle Geräte; Freunde sehen sie nie (der Server gibt aus dem Stand anderer nur die Radfilme heraus).
- **Nur auf Wunsch im eigenen Konto:** die Messungen der Analyse, nach einem Klick auf „Im Konto merken“. „Vom Server löschen“ gilt für alle Geräte, in den Browsern bleiben sie. Mit „Konto löschen“ verschwinden sie auch aus dem Browser.
- **Nur im Browser:** Intensität, Pulsmodell und sein Verlauf (zu einer gemerkten Messung gehören auch die Schläge je Watt). Wechseln sich zwei Konten in einem Browser ab, behält jedes seinen Verlauf.
- **Nur auf diesem Gerät:** Größe der Anzeige (70 bis 160 %, Knöpfe − und + in den Einstellungen und am Rechner in der Leiste der Fahrt, dort auch die Tasten + und −) und virtuelle Gänge. Handy und Tablet vergrößern über den Viewport-Zoom, der Rechner über CSS-zoom; die Leiste bleibt immer eine Zeile, in schmalen oder flachen Fenstern werden ihre Zahlen kleiner. Damit nichts überläuft, ist die Vergrößerung je nach Fensterbreite gedeckelt.
- **Freunde:** über einen Einladungslink, sieben Tage gültig. Neue Konten gibt es nur über einen Link des Gastgebers, das ist, wer sich auf dem Server als Erster angemeldet hat; Links von anderen verbinden nur bestehende Konten. Sichtbar sind Training, Dauer, Intensität, Belastung und Sterne, dazu Watt, Puls, Verlauf und Fitness, wenn der Fahrer es im Konto erlaubt. Auf dem Server hat diese Erlaubnis drei Stufen (`werte`): 0 nichts, 1 nur Mittelwerte und Höchstpuls (Haken von vor dem 18.12.2026), 2 alles.
- **Wochenvergleich:** nach Belastung in Punkten, Stunden × (Normalized Power / FTP)² × 100, also wie der Training Stress Score: 1 h an der eigenen FTP sind 100 Punkte. So zählen harte Minuten mehr als lockere, und jeder wird an sich selbst gemessen. Für Fahrten ohne gemessenen Wert rechnet der Server aus dem Plan des Trainings.
- **Blatt je Fahrt:** ein Klick auf eine Fahrt zeigt Kennzahlen, Fitness am Tag der Fahrt, Verlauf von Watt und Puls und die Zeit je Bereich. Die FTP steht nirgends, aus Watt und Belastung lässt sie sich aber ausrechnen. Eigene Werte liegen im Browser (die letzten 30 Fahrten), zum Server geht nur, was Freunde sehen dürfen; der Verlauf kommt erst beim Öffnen.
- **Anfeuern:** Freunde sehen auf der Startseite, wer gerade fährt (Training und Restzeit), und rufen ihm etwas zu: Blitz, Daumen, Herz oder Zielflagge. Beim Fahrer steigt das Symbol mit dem Namen am rechten Rand auf, ohne Ton. Der Fahrer meldet sich alle 15 s, der Server hält das nur im Arbeitsspeicher und vergisst es nach 90 s. Abschalten im Konto, je Gerät.
- **Mitteilung, wenn ein Freund losfährt:** freiwillig, je Gerät, Schalter unter „Freunde“. Antippen führt zum Anfeuern. Sie kommt nach der ersten Minute Fahrt, je Fahrer höchstens einmal in drei Stunden, und nicht bei dem, der selbst gerade fährt. Am iPhone und iPad geht das nur als App: in Safari öffnen, anmelden, „Zum Home-Bildschirm“, von dort öffnen und einschalten. Dahinter steckt Web Push: `konto/server.js` verschlüsselt und unterschreibt (RFC 8291 und 8292), `konto/mitteilung.js` zeigt an. Der Schlüssel dafür folgt aus `SCHLUESSEL`; ändert der sich, müssen alle neu einschalten. Google lehnt ein frisch angemeldetes Gerät manchmal einige Sekunden lang als abgemeldet ab, deshalb versucht es der Server nach 4, 12 und 40 s noch einmal und vergisst das Gerät erst, wenn es dabei bleibt. Beim nächsten Öffnen der Seite holt es sich dann von selbst eine neue Anmeldung.
- **Strava und Garmin:** Upload der FIT-Datei zu Strava, wenn man am Ende der Fahrt „Zu Strava hochladen“ antippt, oder später auf dem Blatt der Fahrt. Was dort liegt, trägt auf der Karte „✓ Strava“. Garmin nimmt von fremden Apps nichts an, dafür gibt es an beiden Stellen die Datei. Zum späteren Hochladen bleiben die FIT-Dateien der letzten 30 Fahrten in dem Browser, mit dem gefahren wurde (`js/ablage.js`), nicht auf dem Server. Hat man eine davon schon von Hand zu Strava gebracht, meldet Strava sie als doppelt und die App verlinkt die vorhandene.
- **Bild der Fahrt:** am Ende, mit Kurve und Kennzahlen (`js/bild.js`, ohne FTP, auf Wunsch mit dem Vorschaubild des Videos im Hintergrund). In Strava hängt man es von Hand an, Bilder nimmt Strava über die Schnittstelle nicht an.
- **Spotify:** der eingebettete Player kann nicht bei einem bestimmten Lied einer Playlist anfangen. Die App merkt sich deshalb, das wievielte Lied zuletzt lief, und spult beim ersten Intervall bis zum nächsten vor (kurz hörbar, knapp 1 s je Lied, höchstens 12 Lieder je Musikstart, den Rest beim nächsten Intervall).

Veröffentlichen: `konto/deploy.sh` (prüft zuerst mit `npm test` und veröffentlicht nicht, während jemand fährt: eine Fahrt meldet sich jede Minute beim Server, `/api/ruhe` sagt, wie lange die letzte Meldung her ist). GitHub Pages folgt `main` von selbst, Fly nicht.

Geheimnisse bei Fly: `GOOGLE_ID`, `GOOGLE_SECRET`, `STRAVA_ID`, `STRAVA_SECRET`, `SCHLUESSEL` (verschlüsselt die Strava-Zugänge). Fehlt Google, kommt niemand hinein, fehlt Strava, gibt es keinen Upload. Rücksprungadresse bei Google: `https://rollenkino.fly.dev/anmelden/zurueck`, Callback-Domain bei Strava: `rollenkino.fly.dev`.

## Trainings

Vorgaben in Prozent der FTP, Bereiche nach Coggan. Die Stufe ist eine Einschätzung. Die ersten 7 min sind in jedem Training außer den FTP-Tests gleich, für die Pulsmessung (siehe Analyse).

25 Trainings folgen im Aufbau (Anzahl, Dauer, meist auch Pausen) einer Quelle, die auf der Startseite beim gewählten Training verlinkt ist. Die übrigen sind selbst zusammengestellt aus den üblichen Bausteinen des Radtrainings.

FTP-Tests (Kategorie „Test“): Rampentest (jede Minute 6 % mehr, FTP = 75 % der besten Minute, endet von selbst, wenn die Leistung 3 s deutlich unter der Vorgabe bleibt), 20-Minuten-Test (95 %), 2 mal 8 Minuten (90 % des Mittels), RPO-Test 1 und 12 Minuten (dazwischen 20 min locker, FTP = Leistung über 12 min minus 5 % der Leistung über 1 min) und der Vier-Werte-Test nach dem Vorbild von Wahoo SYSTM Full Frontal (2 Sprints von 5 s, 5 min, 20 min, 1 min). In Abschnitten mit voller Kraft schaltet der Trainer auf flache Straße (FTMS-Simulation, 1 % Steigung), die Leistung kommt über die Gänge. Am Ende stehen die Werte in Watt und W/kg, die neue FTP übernimmt ein Klick. Simulator-Fahrten werden nicht ausgewertet.

| Quelle | Aufbau |
|---|---|
| [Rønnestad u. a. 2020](https://pubmed.ncbi.nlm.nih.gov/31977120/) | 3 Sätze mit 13 mal 30 s / 15 s |
| [Rønnestad u. a. 2021](https://e-space.mmu.ac.uk/630338/) | 5 Sätze mit 12 mal 30 s / 15 s |
| [Seiler u. a. 2013](https://pubmed.ncbi.nlm.nih.gov/21812820/) | 4 mal 8 min, 4 mal 16 min |
| [Helgerud u. a. 2007](https://pubmed.ncbi.nlm.nih.gov/17414804/) (gelaufen) | 4 mal 4 min, 47 mal 15 s / 15 s |
| [Bossi u. a. 2020](https://pubmed.ncbi.nlm.nih.gov/32244222/) | 6 mal 5 min mit Spitzen |
| [Stepto u. a. 1999](https://pubmed.ncbi.nlm.nih.gov/10331896/) | 8 mal 4 min |
| [Gibala u. a. 2012](https://pmc.ncbi.nlm.nih.gov/articles/PMC3381816/) | 10 mal 1 min |
| [Burgomaster u. a. 2008](https://pmc.ncbi.nlm.nih.gov/articles/PMC2375551/) | 6 mal 30 s |
| [Gotti u. a. 2026](https://pubmed.ncbi.nlm.nih.gov/42933463/), Ablauf und Messfehler (16 W) nach [DB Endurance](https://dbendurance.com/en/rpo-1-12-test/) | RPO-Test 1 und 12 Minuten |
| [CTS](https://trainright.com/huge-aerobic-engine-cycling-workouts/) | Tempo und Sweet Spot, 10 bis 60 min je Intervall |
| [CTS, Zone 2](https://trainright.com/zone-2-training-and-indoor-cycling/) | Trittfrequenz-Wechsel |
| [Rouvy](https://rouvy.com/blog/sweet-spot-training) | Sweet Spot 2 mal 20, 3 mal 15 min |
| [TrainerRoad](https://www.trainerroad.com/blog/over-under-intervals-the-science-behind-them-and-tips-for-success/), [Cycling Weekly](https://cyclingweekly.com/fitness/training/cycling-workout-of-the-week-underovers-improve-your-ability-to-recover-while-still-pushing-the-pace-59-mins) | Über und unter der Schwelle |

Die Studien geben die Intensität als Puls oder in Prozent der maximalen aeroben Leistung an. Die Wattvorgaben hier sind daraus umgerechnet (FTP = 80 % der maximalen aeroben Leistung) oder geschätzt, Ein- und Ausfahren sind angepasst. Wo die Quelle keine Pause nennt, steht es in `js/trainings.js`.

Bei Antritten von 15 s kommt der ERG-Modus kaum hinterher: dafür selbst kräftig antreten. Eigene Trainings: Eintrag in `js/trainings.js` ergänzen.

## Aufbau

- `index.html`, `css/style.css`: Oberfläche; `css/schrift/`: die Schrift, aus Inter auf die nötigen Zeichen verkleinert, die Lizenz liegt daneben
- `js/app.js`: Ablauf der Fahrt
- `js/trainings.js`: die Trainings (Abschnitte in Prozent der FTP) und ihre Schilder auf der Startseite
- `js/titel.js`: Name und Bild zu den eingetragenen Adressen
- `js/test.js`: Auswertung der FTP-Tests
- `js/puls.js`: Pulsmodell, Vorhersage und Lernen
- `js/form.js`: Messung im Einfahren, Verlauf und Urteil; `js/formansicht.js`: wie das aussieht (nicht `analyse.js`, den Namen sperren Werbeblocker)
- `js/fahrtblatt.js`: das Blatt zu einer Fahrt, Verlauf und Zeit je Bereich
- `js/ablage.js`: die FIT-Dateien der letzten Fahrten im Browser und die laufende Fahrt
- `js/gaenge.js`: virtuelle Gänge und Tasten der Zwift-Controller
- `js/geraete.js`: Bluetooth und Simulator
- `js/medien.js`: YouTube, Musik, Signaltöne
- `js/klein.js`: das kleine Fenster für Filme in einem anderen Tab, `js/takt.js`: Taktgeber, damit die Fahrt hinter einem anderen Tab weiterläuft
- `js/fit.js`: FIT-Export
- `js/melden.js`: Fenster „Fehler oder Wunsch melden“, ohne Anmeldung
- `meldungen/`: der Empfänger dazu (kleiner Dienst auf Fly.io, speichert nur die Meldung, keine IP-Adressen); `meldungen/holen.sh` holt und zeigt die Meldungen
- `server.py`: lokaler Server (nur 127.0.0.1), listet die Musik, speichert die Fahrten
- `tests/`: `npm install`, dann `npm test`. `fit_test.mjs` prüft den FIT-Export mit Garmins Leser, `schilder_test.mjs` die Schilder über den Trainings, `ftp_test.mjs` die Auswertung der FTP-Tests, `puls_test.mjs`, dass das Video genau in den angezeigten Zeiten ausgeht, `form_test.mjs` das Urteil der Analyse an ausgedachten Fahrten, `blatt_test.mjs` Belastung, Verlauf und Zeit je Bereich, `konto_test.mjs` den Server

Ansatz für Bluetooth nach [golden-hour-ride](https://github.com/jamiemarsland/golden-hour-ride) (MIT).
