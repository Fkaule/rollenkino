// Trainings. Jeder Abschnitt: d = Dauer in s, a/b = Start und Ende in % der FTP,
// art: 'w' Einfahren, 'i' Intervall, 'p' Erholung, 'c' Ausfahren.
// Tests: frei = mit voller Kraft, der Trainer gibt die Leistung frei (a/b ist dann nur ein Richtwert); mess = was der Abschnitt misst (js/test.js).
// tipp = Hinweis, der zu Beginn des Abschnitts erscheint.

const sek = m => Math.round(m * 60);
const i = (m, pct) => ({ d: sek(m), a: pct, b: pct, art: 'i' });
const p = (m, pct = 50) => ({ d: sek(m), a: pct, b: pct, art: 'p' });
export const MESS = 80;                      // % der FTP im Messabschnitt: so hoch, wie es zum Einfahren passt, denn weiter oben schwankt der Puls weniger von Tag zu Tag
// Einfahren: die ersten 7 min sind in jedem Training außer den Tests gleich, 2 min ansteigend und 5 min gleichmäßig, und folgen nicht der Intensität (fest).
// So lässt sich der Puls am Ende (mess) von Fahrt zu Fahrt vergleichen, siehe js/form.js. Wer länger einfährt, rollt danach locker weiter.
const ein = (m = 7) => [{ d: 120, a: 45, b: MESS, art: 'w', fest: true }, { d: 300, a: MESS, b: MESS, art: 'w', fest: true, mess: 'puls' }, { d: sek(m - 7), a: 65, b: 65, art: 'w' }];
// Einfahren vor sehr harten Intervallen, 11 min: danach zwei kurze Belastungen bis zur Schwelle, damit der erste harte Abschnitt nicht kalt trifft
const antippen = [{ d: 30, a: 95, b: 95, art: 'w' }, { d: 60, a: 55, b: 55, art: 'w' }, { d: 30, a: 100, b: 100, art: 'w' }, { d: 120, a: 55, b: 55, art: 'w' }], einhart = [ein(), ...antippen];
// Tests fahren sich nur ansteigend ein, ohne Pulsmessung: was davor kommt, kann das Ergebnis verschieben, und eine Messung alle 6 bis 8 Wochen fehlt der Analyse nicht
const eintest = m => ({ d: sek(m), a: 45, b: 75, art: 'w' });
const aus = m => ({ d: sek(m), a: 60, b: 40, art: 'c' });
const voll = (m, pct, mess) => ({ d: sek(m), a: pct, b: pct, art: 'i', frei: true, mess });
// n-mal Arbeit, dazwischen Pause (nach dem letzten Mal keine)
const serie = (n, arbeit, pause) => Array.from({ length: n }, (_, k) => k < n - 1 ? [arbeit, pause] : [arbeit]).flat(2);

// n-mal dieselbe Folge hintereinander
const mal = (n, ...folge) => Array.from({ length: n }, () => folge).flat();

export const STUFEN = ['', 'locker', 'mittel', 'fordernd', 'hart', 'sehr hart'];
export const KATEGORIEN = ['Grundlage', 'Tempo', 'Sweet Spot', 'Schwelle', 'VO2max', 'Sprint', 'Gemischt', 'Test'];

export const LAENGEN = [['bis 45 min', 0, 45], ['46 bis 60 min', 45, 60], ['61 bis 89 min', 60, 89.9], ['ab 90 min', 89.9, Infinity]];

// Bereiche in Prozent der FTP nach Coggan: Grundlage 56 bis 75, Tempo 76 bis 90, Sweet Spot 88 bis 94, Schwelle 95 bis 105,
// VO2max 106 bis 120, darüber anaerob. Die Stufe ist eine Einschätzung, keine Messung.
// Trainings mit nach: Aufbau (Dauer, Anzahl, Pausen) aus der Quelle, Abweichungen stehen daneben. Alle anderen selbst zusammengestellt.
// Studien geben die Intensität als Puls oder in Prozent der maximalen aeroben Leistung an, nicht in Prozent der FTP:
// die Werte hier sind umgerechnet (FTP = 80 % der maximalen aeroben Leistung) oder geschätzt. Ein- und Ausfahren ist angepasst.
const QUELLEN = {
  bossi: ['Bossi u. a. 2020', 'https://pubmed.ncbi.nlm.nih.gov/32244222/'],
  burgomaster: ['Burgomaster u. a. 2008', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2375551/'],
  cts: ['CTS, Long Tempo und Low Threshold', 'https://trainright.com/huge-aerobic-engine-cycling-workouts/'],
  ctsz2: ['CTS, Zone 2 auf der Rolle', 'https://trainright.com/zone-2-training-and-indoor-cycling/'],
  cw: ['Cycling Weekly, Under/Overs', 'https://cyclingweekly.com/fitness/training/cycling-workout-of-the-week-underovers-improve-your-ability-to-recover-while-still-pushing-the-pace-59-mins'],
  gibala: ['Gibala u. a. 2012', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3381816/'],
  gotti: ['Gotti u. a. 2026', 'https://pubmed.ncbi.nlm.nih.gov/42933463/'],
  helgerud: ['Helgerud u. a. 2007', 'https://pubmed.ncbi.nlm.nih.gov/17414804/'],
  ronnestad20: ['Rønnestad u. a. 2020', 'https://pubmed.ncbi.nlm.nih.gov/31977120/'],
  ronnestad21: ['Rønnestad u. a. 2021', 'https://e-space.mmu.ac.uk/630338/'],
  rouvy: ['Rouvy, Sweet Spot', 'https://rouvy.com/blog/sweet-spot-training'],
  seiler: ['Seiler u. a. 2013', 'https://pubmed.ncbi.nlm.nih.gov/21812820/'],
  stepto: ['Stepto u. a. 1999', 'https://pubmed.ncbi.nlm.nih.gov/10331896/'],
  wahoo: ['Wahoo SYSTM, Full Frontal', 'https://support.wahoofitness.com/hc/en-us/articles/360021387420'],
  trainerroad: ['TrainerRoad, Over-Under', 'https://www.trainerroad.com/blog/over-under-intervals-the-science-behind-them-and-tips-for-success/'],
};
const LISTE = [
  // Grundlage
  { id: 'locker', kat: 'Grundlage', name: 'Locker rollen', stufe: 1, text: '3 mal 5 min Grundlage',
    seg: [ein(), ...serie(3, i(5, 72), p(2, 55)), aus(6)] },
  { id: 'gleichmaessig', kat: 'Grundlage', name: 'Grundlage am Stück', stufe: 1, text: '30 min gleichmäßig',
    seg: [ein(), i(30, 68), aus(5)] },
  { id: 'wellen', kat: 'Grundlage', name: 'Grundlage in Wellen', stufe: 2, text: '4 mal 4 min am oberen Rand der Grundlage',
    seg: [ein(), ...serie(4, i(4, 75), p(3, 62)), aus(5)] },
  { id: 'sprints', kat: 'Grundlage', name: 'Grundlage mit Sprints', stufe: 2, text: '5 Antritte von 15 s, sonst ruhig',
    seg: [ein(), ...serie(5, [p(3.5, 68), i(.25, 150)], p(.5, 50)), p(2, 65), aus(5)] },

  { id: 'grundlage60', kat: 'Grundlage', name: 'Grundlage 1 Stunde', stufe: 2, text: '48 min gleichmäßig',
    seg: [ein(), i(48, 68), aus(5)] },
  { id: 'trittwechsel', kat: 'Grundlage', name: 'Trittfrequenz-Wechsel', stufe: 2, text: '2 mal 28 min, dabei reihum 3 min langsam, 3 min normal, 1 min schnell treten', nach: 'ctsz2',
    seg: [ein(), ...serie(2, mal(4, i(3, 70), i(3, 69), i(1, 68)), p(5, 48)), aus(5)] },
  { id: 'grundlage90', kat: 'Grundlage', name: 'Grundlage 90 Minuten', stufe: 2, text: '4 Wellen, je 15 min ruhig und 5 min zügiger',
    seg: [ein(), ...mal(4, i(15, 65), i(5, 75)), aus(3)] },
  { id: 'spielfilm', kat: 'Grundlage', name: 'Grundlage 2 Stunden', stufe: 3, text: 'Spielfilmlänge, alle 20 min 1 min zum Durchbewegen',
    seg: [ein(), ...serie(5, i(20, 66), i(1, 85)), i(3, 62), aus(6)] },

  // Tempo
  { id: 'tempo', kat: 'Tempo', name: 'Tempo 3 mal 6', stufe: 2, text: '3 mal 6 min zügig',
    seg: [ein(), ...serie(3, i(6, 82), p(2.5, 55)), aus(6)] },
  { id: 'tempo20', kat: 'Tempo', name: 'Tempo am Stück', stufe: 2, text: '20 min zügig durchfahren',
    seg: [ein(), i(20, 82), aus(5)] },
  { id: 'tempo212', kat: 'Tempo', name: 'Tempo 2 mal 12', stufe: 2, text: '2 lange Blöcke zügig',
    seg: [ein(), ...serie(2, i(12, 80), p(3, 55)), aus(5)] },
  { id: 'tempotreppe', kat: 'Tempo', name: 'Tempo-Treppe', stufe: 3, text: '2 Treppen von 76 auf 88 %, jede Stufe 3:30',
    seg: [ein(), ...serie(2, [i(3.5, 76), i(3.5, 80), i(3.5, 84), i(3.5, 88)], p(4, 55)), aus(5)] },

  { id: 'tempo220', kat: 'Tempo', name: 'Tempo 2 mal 20', stufe: 3, text: '2 mal 20 min, gern mit 70 bis 80 U/min', nach: 'cts',
    seg: [ein(8), ...serie(2, i(20, 84), p(5)), aus(6)] },
  { id: 'tempo410', kat: 'Tempo', name: 'Tempo 4 mal 10', stufe: 3, text: '4 mal 10 min, gern mit 70 bis 80 U/min', nach: 'cts',
    seg: [ein(8), ...serie(4, i(10, 84), p(5)), aus(6)] },
  { id: 'tempo160', kat: 'Tempo', name: 'Tempo 1 Stunde am Stück', stufe: 4, text: '60 min zügig durchfahren, gern mit 70 bis 80 U/min', nach: 'cts',
    seg: [ein(10), i(60, 80), aus(8)] },
  { id: 'tempo230', kat: 'Tempo', name: 'Tempo 2 mal 30', stufe: 4, text: '2 mal 30 min, gern mit 70 bis 80 U/min', nach: 'cts',
    seg: [ein(10), ...serie(2, i(30, 82), p(6)), aus(7)] },
  { id: 'tempo415', kat: 'Tempo', name: 'Tempo 4 mal 15', stufe: 4, text: '4 mal 15 min, gern mit 70 bis 80 U/min', nach: 'cts',
    seg: [ein(8), ...serie(4, i(15, 83), p(5)), aus(7)] },

  // Sweet Spot
  { id: 'sweetspot20', kat: 'Sweet Spot', name: 'Sweet Spot am Stück', stufe: 3, text: '20 min knapp unter der Schwelle',
    seg: [ein(8), i(20, 88), aus(5)] },
  { id: 'sweetspot37', kat: 'Sweet Spot', name: 'Sweet Spot 3 mal 7', stufe: 3, text: '3 mal 7 min knapp unter der Schwelle',
    seg: [ein(), ...serie(3, i(7, 90), p(3, 55)), aus(6)] },
  { id: 'sweetspot212', kat: 'Sweet Spot', name: 'Sweet Spot 2 mal 12', stufe: 3, text: '2 lange Blöcke knapp unter der Schwelle',
    seg: [ein(), ...serie(2, i(12, 90), p(4, 55)), aus(5)] },
  { id: 'sweetspot46', kat: 'Sweet Spot', name: 'Sweet Spot 4 mal 6', stufe: 3, text: '4 mal 6 min, kurze Pausen',
    seg: [ein(), ...serie(4, i(6, 92), p(2.5, 55)), aus(5)] },
  { id: 'spitzen', kat: 'Sweet Spot', name: 'Sweet Spot mit Spitzen', stufe: 4, text: '3 mal 8 min, alle 2 min ein Antritt von 15 s',
    seg: [ein(), ...serie(3, mal(4, i(1.75, 88), i(.25, 130)), p(3, 55)), aus(5)] },

  { id: 'sweetspot220', kat: 'Sweet Spot', name: 'Sweet Spot 2 mal 20', stufe: 4, text: '2 mal 20 min knapp unter der Schwelle', nach: 'rouvy',
    seg: [ein(9), ...serie(2, i(20, 90), p(5)), aus(6)] },
  { id: 'sweetspot315', kat: 'Sweet Spot', name: 'Sweet Spot 3 mal 15', stufe: 4, text: '3 mal 15 min knapp unter der Schwelle', nach: 'rouvy',
    seg: [ein(9), ...serie(3, i(15, 90), p(5)), aus(6)] },
  { id: 'sweetspotwechsel', kat: 'Sweet Spot', name: 'Sweet Spot im Wechsel', stufe: 4, text: '4 mal 12 min, alle 2 min zwischen 80 und 95 oder 100 %', nach: 'trainerroad',   // Pausen selbst gewählt
    seg: [ein(8), ...serie(4, [i(2, 80), i(2, 95), i(2, 80), i(2, 100), i(2, 80), i(2, 95)], p(4)), aus(6)] },
  { id: 'sweetspot230', kat: 'Sweet Spot', name: 'Sweet Spot 2 mal 30', stufe: 5, text: '2 mal 30 min an der unteren Schwelle', nach: 'cts',
    seg: [ein(10), ...serie(2, i(30, 90), p(6)), aus(7)] },
  { id: 'sweetspot415', kat: 'Sweet Spot', name: 'Sweet Spot 4 mal 15', stufe: 5, text: '4 mal 15 min an der unteren Schwelle', nach: 'cts',
    seg: [ein(9), ...serie(4, i(15, 91), p(5)), aus(7)] },

  // Schwelle
  { id: 'schwellentreppe', kat: 'Schwelle', name: 'Schwellen-Treppe', stufe: 4, text: '3 Treppen: je 2 min bei 92, 98 und 104 %',
    seg: [ein(), ...serie(3, [i(2, 92), i(2, 98), i(2, 104)], p(3.5)), aus(5)] },
  { id: 'schwelle210', kat: 'Schwelle', name: 'Schwelle 2 mal 10', stufe: 4, text: '2 mal 10 min knapp an der Schwelle',
    seg: [ein(), ...serie(2, i(10, 98), p(5)), aus(5)] },
  { id: 'schwelle', kat: 'Schwelle', name: 'Schwelle 4 mal 5', stufe: 4, text: '4 mal 5 min an der Schwelle',
    seg: [ein(), ...serie(4, i(5, 100), p(3)), aus(5)] },
  { id: 'ueberunter', kat: 'Schwelle', name: 'Über und unter', stufe: 4, text: '3 Blöcke, 9 min im Wechsel 95 und 105 %',
    seg: [ein(), ...serie(3, mal(3, i(2, 95), i(1, 105)), p(3)), aus(5)] },
  { id: 'schwelle38', kat: 'Schwelle', name: 'Schwelle 3 mal 8', stufe: 4, text: '3 mal 8 min an der Schwelle',
    seg: [ein(), ...serie(3, i(8, 100), p(4)), aus(5)] },

  { id: 'seiler48', kat: 'Schwelle', name: 'Schwelle 4 mal 8', stufe: 5, text: '4 mal 8 min, so hart, wie alle vier gehen', nach: 'seiler',   // Pause 2 min nur aus zweiter Hand belegt
    seg: [ein(12), ...serie(4, i(8, 103), p(2)), aus(6)] },
  { id: 'unterueber', kat: 'Schwelle', name: 'Über und unter 2 mal 12', stufe: 4, text: '2 Blöcke mit 4 mal 1 min bei 115 und 2 min bei 95 %', nach: 'cw',
    seg: [ein(15), ...serie(2, mal(4, i(1, 115), i(2, 95)), p(10)), aus(10)] },
  { id: 'ueberunter312', kat: 'Schwelle', name: 'Über und unter 3 mal 12', stufe: 5, text: '3 Blöcke, alle 2 min zwischen 95 und 105 %', nach: 'trainerroad',   // Pausen selbst gewählt
    seg: [ein(10), ...serie(3, mal(3, i(2, 95), i(2, 105)), p(5)), aus(6)] },
  { id: 'seiler416', kat: 'Schwelle', name: 'Schwelle 4 mal 16', stufe: 5, text: '4 mal 16 min, gerade noch durchzuhalten', nach: 'seiler',   // Pausen selbst gewählt
    seg: [ein(10), ...serie(4, i(16, 95), p(3)), aus(7)] },

  // VO2max
  { id: 'vo262', kat: 'VO2max', name: 'VO2max 6 mal 2', stufe: 4, text: '6 mal 2 min, gleich lange Pausen',
    seg: [...einhart, ...serie(6, i(2, 118), p(2)), aus(5)] },
  { id: 'dreissig', kat: 'VO2max', name: '30 / 30', stufe: 4, text: '2 Sätze mit 12 mal 30 s hart, 30 s locker',
    seg: [...einhart, ...serie(2, serie(12, i(.5, 120), p(.5, 50)), p(4)), aus(5)] },
  { id: 'vo2', kat: 'VO2max', name: 'VO2max 5 mal 3', stufe: 5, text: '5 mal 3 min deutlich über der Schwelle',
    seg: [...einhart, ...serie(5, i(3, 115), p(2.5)), aus(5)] },
  { id: 'vo244', kat: 'VO2max', name: 'VO2max 4 mal 4', stufe: 5, text: '4 mal 4 min, der Klassiker aus Norwegen', nach: 'helgerud',
    seg: [...einhart, ...serie(4, i(4, 110), p(3, 55)), aus(5)] },
  { id: 'vierzig', kat: 'VO2max', name: '40 / 20', stufe: 5, text: '3 Sätze mit 6 mal 40 s hart, 20 s locker',
    seg: [...einhart, ...serie(3, serie(6, i(2 / 3, 120), p(1 / 3, 50)), p(4.5)), aus(5)] },
  { id: 'dreissigfuenfzehn', kat: 'VO2max', name: '30 / 15 kurz', stufe: 4, text: '3 Sätze mit 9 mal 30 s hart, 15 s locker',
    seg: [...einhart, ...serie(3, serie(9, i(.5, 118), p(.25, 50)), p(5)), aus(5)] },

  { id: 'gibala', kat: 'VO2max', name: '10 mal 1 min', stufe: 4, text: '10 mal 1 min, gleich lange Pausen', nach: 'gibala',
    seg: [...einhart, ...serie(10, i(1, 118), p(1)), aus(5)] },
  { id: 'fuenfzehn', kat: 'VO2max', name: '15 / 15', stufe: 4, text: '47 mal 15 s hart, 15 s locker, in der Studie gelaufen', nach: 'helgerud',
    seg: [...einhart, ...serie(47, i(.25, 120), p(.25, 60)), aus(5)] },
  { id: 'ronnestad13', kat: 'VO2max', name: '30 / 15', stufe: 5, text: '3 Sätze mit 13 mal 30 s hart, 15 s halb so stark', nach: 'ronnestad20',
    seg: [...einhart, ...serie(3, serie(13, i(.5, 118), p(.25, 59)), p(3)), aus(6)] },
  { id: 'stepto84', kat: 'VO2max', name: 'VO2max 8 mal 4', stufe: 5, text: '8 mal 4 min knapp über der Schwelle', nach: 'stepto',   // Pausen selbst gewählt
    seg: [...einhart, ...serie(8, i(4, 106), p(2.5)), aus(6)] },
  { id: 'bossi', kat: 'VO2max', name: 'VO2max mit Spitzen', stufe: 5, text: '6 mal 5 min, darin je 3 Spitzen von 30 s', nach: 'bossi',
    seg: [...einhart, ...serie(6, [i(.5, 125), i(1, 96), i(.5, 125), i(1, 96), i(.5, 125), i(1.5, 96)], p(2.5, 38)), aus(6)] },
  { id: 'ronnestad12', kat: 'VO2max', name: '30 / 15 lang', stufe: 5, text: '5 Sätze mit 12 mal 30 s hart, 15 s halb so stark', nach: 'ronnestad21',
    seg: [...einhart, ...serie(5, serie(12, i(.5, 114), p(.25, 57)), p(3)), aus(6)] },

  // Sprint
  { id: 'sprints15', kat: 'Sprint', name: 'Sprints 10 mal 15 s', stufe: 3, text: '10 kräftige Antritte, lange Pausen',
    seg: [...einhart, ...serie(10, i(.25, 170), p(2.25, 55)), aus(5)] },
  { id: 'einminueter', kat: 'Sprint', name: '8 mal 1 min', stufe: 5, text: '8 mal 1 min weit über der Schwelle',
    seg: [...einhart, ...serie(8, i(1, 135), p(3)), aus(5)] },
  { id: 'zwanzigzehn', kat: 'Sprint', name: '20 / 10', stufe: 5, text: '2 Sätze mit 8 mal 20 s sehr hart, 10 s Pause',
    seg: [...einhart, ...serie(2, serie(8, i(1 / 3, 150), p(1 / 6, 40)), p(8)), aus(6)] },

  { id: 'wingate', kat: 'Sprint', name: '6 mal 30 s voll', stufe: 5, text: '6 mal 30 s so hart es geht, 4:30 min Pause', nach: 'burgomaster',   // in der Studie 4 bis 6 mal, steigernd
    seg: [...einhart, ...serie(6, i(.5, 175), p(4.5, 45)), aus(6)] },

  // Gemischt
  { id: 'pyramide', kat: 'Gemischt', name: 'Pyramide', stufe: 4, text: '1, 2, 3, 4, 3, 2, 1 min, kurz ist hart',
    seg: [ein(), i(1, 118), p(1), i(2, 108), p(2), i(3, 100), p(3), i(4, 94), p(3), i(3, 100), p(3), i(2, 108), p(2), i(1, 118), aus(5)] },
  { id: 'leiter', kat: 'Gemischt', name: 'Leiter', stufe: 4, text: '1 bis 5 min, je länger, desto ruhiger',
    seg: [ein(), i(1, 120), p(1.5), i(2, 110), p(2), i(3, 104), p(2.5), i(4, 98), p(3), i(5, 92), aus(5)] },
  { id: 'abwaerts', kat: 'Gemischt', name: 'Abwärts', stufe: 4, text: 'das Härteste zuerst: 3, 5, 8, 6 min',
    seg: [ein(10), i(3, 112), p(3), i(5, 100), p(3), i(8, 90), p(2), i(6, 80), aus(5)] },
  { id: 'allesdabei', kat: 'Gemischt', name: 'Von allem etwas', stufe: 4, text: 'Tempo, Sweet Spot, Schwelle, VO2max, Sprint',
    seg: [ein(), i(8, 82), p(3), i(5, 92), p(3), i(3, 102), p(3), i(2, 112), p(3), i(.5, 150), aus(5)] },
  { id: 'rundreise', kat: 'Gemischt', name: 'Rundreise', stufe: 4, text: 'Grundlage, Tempo, Sweet Spot, Schwelle und zurück',
    seg: [ein(8), i(10, 70), i(8, 82), p(3, 55), i(8, 90), p(3, 55), i(5, 100), p(4, 55), i(8, 82), i(8, 70), aus(5)] },
  { id: 'bergtour', kat: 'Gemischt', name: 'Bergtour', stufe: 4, text: '3 Anstiege von 12 min mit zügigem Schluss, dazwischen Grundlage',
    seg: [ein(10), ...serie(3, [i(10, 88), i(1.5, 98), i(.5, 105)], [p(4, 50), p(10, 66)]), aus(16)] },

  // Test: am Ende steht die neue FTP, ein Klick übernimmt sie
  { id: 'rampe', kat: 'Test', name: 'Rampentest', stufe: 5, text: 'jede Minute 6 % mehr, bis es nicht mehr geht. FTP = 75 % der besten Minute',
    seg: [eintest(5), { d: 120, a: 50, b: 50, art: 'w' }, { d: sek(20), a: 50, b: 170, art: 'i', mess: 'rampe' }, aus(8)] },
  { id: 'test8', kat: 'Test', name: 'Test 2 mal 8 Minuten', stufe: 5, text: '2 mal 8 min mit voller Kraft. FTP = 90 % des Mittels',
    seg: [eintest(6), ...antippen, p(3, 55), voll(8, 105, '8a'), p(10, 50), voll(8, 105, '8b'), aus(8)] },
  { id: 'rpo', kat: 'Test', name: 'RPO-Test 1 und 12 Minuten', stufe: 5, text: '1 min mit voller Kraft, 20 min locker, 12 min mit voller Kraft. FTP = Leistung über 12 min minus 5 % der Leistung über 1 min', nach: 'gotti',   // Ablauf ganz wie in der Quelle, auch die drei Antritte im Einfahren; locker heißt dort etwa 100 W
    seg: [eintest(5), ...mal(3, { d: 15, a: 95, b: 95, art: 'w', tipp: '15 s schnell treten' }, { d: 85, a: 55, b: 55, art: 'w' }), p(2), voll(1, 180, '1'), p(20), voll(12, 109, '12'), aus(8)] },
  { id: 'test20', kat: 'Test', name: '20-Minuten-Test', stufe: 5, text: '20 min mit voller Kraft. FTP = 95 % davon',
    seg: [eintest(6), ...antippen, p(5, 55), voll(20, 100, '20'), aus(10)] },
  { id: 'vierwerte', kat: 'Test', name: 'Vier-Werte-Test', stufe: 5, text: 'Sprint, 5 min, 20 min und 1 min mit voller Kraft, ergibt vier Werte samt FTP', nach: 'wahoo',
    seg: [eintest(6), ...antippen, voll(5 / 60, 180, 'sprint'), p(3, 50), voll(5 / 60, 180, 'sprint'), p(5, 55), voll(5, 118, '5'), p(8, 50), voll(20, 100, '20'), p(8, 50), voll(1, 140, '1'), aus(6)] },
];

// Rechnet Startzeiten, Intervallnummern und die Läufe aus (ein Lauf = aufeinanderfolgende Intervall-Abschnitte).
function vorbereiten(w) {
  const seg = w.seg.flat().filter(s => s.d > 0).map(s => ({ ...s }));
  const laeufe = [];
  let t = 0;
  seg.forEach((s, k) => {
    s.t0 = t; t += s.d;
    if (s.art !== 'i') return;
    const vor = seg[k - 1];
    if (!vor || vor.art !== 'i') laeufe.push({ t: s.t0, ende: s.t0, nr: laeufe.length + 1, min: s.a, max: s.a });
    const l = laeufe[laeufe.length - 1];
    l.ende += s.d; l.min = Math.min(l.min, s.a); l.max = Math.max(l.max, s.a, s.b); l.frei ||= !!s.frei;
    s.nr = l.nr;
  });
  return { ...w, seg, laeufe, D: t, quelle: QUELLEN[w.nach] };
}

export const TRAININGS = LISTE.map(vorbereiten).sort((a, b) => KATEGORIEN.indexOf(a.kat) - KATEGORIEN.indexOf(b.kat) || a.D - b.D);   // je Kategorie von kurz nach lang

// Abschnitt und Vorgabe zur Trainingszeit t
export function segBei(w, t) {
  let k = w.seg.findIndex(s => t < s.t0 + s.d);
  if (k < 0) k = w.seg.length - 1;
  const s = w.seg[k], x = Math.min(1, Math.max(0, (t - s.t0) / s.d));
  return { k, seg: s, rest: s.t0 + s.d - t, pct: s.a + (s.b - s.a) * x };
}

// Bereiche: bis unter % der FTP, Farbe von ruhig (Blau) bis hart (Korallrot) wie im Logo, Name
export const BEREICHE = [[60, '#33425f', 'locker'], [76, '#5f7bb0', 'Grundlage'], [88, '#f2b596', 'Tempo'], [106, '#ff8547', 'Schwelle'], [Infinity, '#ff4747', 'über der Schwelle']];
export const bereich = pct => BEREICHE.findIndex(b => pct < b[0]);
export const farbe = pct => BEREICHE[bereich(pct)][1];

export const segFarbe = s => farbe(s.fest ? 70 : (s.a + s.b) / 2);   // das gleiche Einfahren bleibt blau, es ist kein Intervall

// Profil als SVG-Inhalt (viewBox 0 0 D 160, y nach unten)
export const profil = w => w.seg.map(s => {
  const e = s.t0 + s.d, x = Math.max(e + w.D / 1000, s.t0 + w.D / 200);   // reicht ein wenig unter den nächsten Abschnitt, sonst blitzt dazwischen eine Naht; Sprints von 5 s bleiben so auf der Karte zu sehen
  return `<polygon fill="${segFarbe(s)}" points="${s.t0},160 ${s.t0},${160 - s.a} ${e},${160 - s.b} ${x},${160 - s.b} ${x},160"/>`;
}).join('');

// Schilder über dem Profil: gleiche Intervalle nacheinander bekommen eins zusammen, „6 mal 2 min“. Deutlich längere Pausen trennen Sätze, „3 Sätze mit 9 mal 30 s“
const dauer = s => s < 60 ? `${s} s` : `${s % 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : s / 60} min`;
export function schilder(w) {
  const liste = [];
  for (const l of w.laeufe) {
    const d = Math.round(l.ende - l.t), s = liste.at(-1), pause = s && l.t - s.ende;
    if (s?.d !== d || s.min !== l.min || s.max !== l.max || s.frei !== l.frei) { liste.push({ ...l, d, saetze: [1] }); continue; }
    s.pause ||= pause; s.ende = l.ende;
    if (pause > 1.5 * s.pause) s.saetze.push(1); else s.saetze[s.saetze.length - 1]++;
  }
  return liste.map(({ t, ende, min, max, frei, d, saetze: [n, ...weitere] }) => ({ t, ende, min, max, frei, mal: n * (weitere.length + 1), name: (weitere.length ? `${weitere.length + 1} Sätze mit ` : '') + (n > 1 ? n + ' mal ' : '') + dauer(d) }));
}
