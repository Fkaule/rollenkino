// Trainings. Jeder Abschnitt: d = Dauer in s, a/b = Start und Ende in % der FTP,
// art: 'w' Einfahren, 'i' Intervall, 'p' Erholung, 'c' Ausfahren.

const sek = m => Math.round(m * 60);
const i = (m, pct) => ({ d: sek(m), a: pct, b: pct, art: 'i' });
const p = (m, pct = 50) => ({ d: sek(m), a: pct, b: pct, art: 'p' });
const ein = m => ({ d: sek(m), a: 45, b: 75, art: 'w' });
const aus = m => ({ d: sek(m), a: 60, b: 40, art: 'c' });
// n-mal Arbeit, dazwischen Pause (nach dem letzten Mal keine)
const serie = (n, arbeit, pause) => Array.from({ length: n }, (_, k) => k < n - 1 ? [arbeit, pause] : [arbeit]).flat(2);

// n-mal dieselbe Folge hintereinander
const mal = (n, ...folge) => Array.from({ length: n }, () => folge).flat();

export const STUFEN = ['', 'locker', 'mittel', 'fordernd', 'hart', 'sehr hart'];
export const KATEGORIEN = ['Grundlage', 'Tempo', 'Sweet Spot', 'Schwelle', 'VO2max', 'Sprint', 'Gemischt'];

// Selbst zusammengestellt aus den üblichen Bausteinen des Radtrainings (Bereiche in Prozent der FTP nach Coggan):
// Grundlage 56 bis 75, Tempo 76 bis 90, Sweet Spot 88 bis 94, Schwelle 95 bis 105, VO2max 106 bis 120, darüber anaerob.
// Die Stufe ist eine Einschätzung, keine Messung.
const LISTE = [
  // Grundlage
  { id: 'locker', kat: 'Grundlage', name: 'Locker rollen', stufe: 1, text: '3 mal 5 min Grundlage',
    seg: [ein(5), ...serie(3, i(5, 72), p(2, 55)), aus(6)] },
  { id: 'gleichmaessig', kat: 'Grundlage', name: 'Grundlage am Stück', stufe: 1, text: '30 min gleichmäßig',
    seg: [ein(5), i(30, 68), aus(5)] },
  { id: 'wellen', kat: 'Grundlage', name: 'Grundlage in Wellen', stufe: 2, text: '4 mal 4 min am oberen Rand der Grundlage',
    seg: [ein(5), ...serie(4, i(4, 75), p(3, 62)), aus(5)] },
  { id: 'sprints', kat: 'Grundlage', name: 'Grundlage mit Sprints', stufe: 2, text: '5 kurze Sprints, sonst ruhig',
    seg: [ein(5), ...serie(5, [p(3.5, 68), i(1 / 6, 150)], p(1 / 3, 50)), p(2, 65), aus(4)] },

  // Tempo
  { id: 'tempo', kat: 'Tempo', name: 'Tempo 3 mal 6', stufe: 2, text: '3 mal 6 min zügig',
    seg: [ein(6), ...serie(3, i(6, 82), p(2.5, 55)), aus(6)] },
  { id: 'tempo20', kat: 'Tempo', name: 'Tempo am Stück', stufe: 2, text: '20 min zügig durchfahren',
    seg: [ein(7), i(20, 82), aus(5)] },
  { id: 'tempo212', kat: 'Tempo', name: 'Tempo 2 mal 12', stufe: 2, text: '2 lange Blöcke zügig',
    seg: [ein(6), ...serie(2, i(12, 80), p(3, 55)), aus(5)] },
  { id: 'tempotreppe', kat: 'Tempo', name: 'Tempo-Treppe', stufe: 3, text: '2 Treppen von 76 auf 88 %, jede Stufe 3:30',
    seg: [ein(6), ...serie(2, [i(3.5, 76), i(3.5, 80), i(3.5, 84), i(3.5, 88)], p(4, 55)), aus(5)] },

  // Sweet Spot
  { id: 'sweetspot20', kat: 'Sweet Spot', name: 'Sweet Spot am Stück', stufe: 3, text: '20 min knapp unter der Schwelle',
    seg: [ein(8), i(20, 88), aus(5)] },
  { id: 'sweetspot37', kat: 'Sweet Spot', name: 'Sweet Spot 3 mal 7', stufe: 3, text: '3 mal 7 min knapp unter der Schwelle',
    seg: [ein(7), ...serie(3, i(7, 90), p(3, 55)), aus(6)] },
  { id: 'sweetspot212', kat: 'Sweet Spot', name: 'Sweet Spot 2 mal 12', stufe: 3, text: '2 lange Blöcke knapp unter der Schwelle',
    seg: [ein(7), ...serie(2, i(12, 90), p(4, 55)), aus(5)] },
  { id: 'sweetspot46', kat: 'Sweet Spot', name: 'Sweet Spot 4 mal 6', stufe: 3, text: '4 mal 6 min, kurze Pausen',
    seg: [ein(7), ...serie(4, i(6, 92), p(2.5, 55)), aus(4)] },
  { id: 'spitzen', kat: 'Sweet Spot', name: 'Sweet Spot mit Spitzen', stufe: 4, text: '3 mal 8 min, alle 2 min ein Antritt von 15 s',
    seg: [ein(7), ...serie(3, mal(4, i(1.75, 88), i(.25, 130)), p(3, 55)), aus(4)] },

  // Schwelle
  { id: 'schwellentreppe', kat: 'Schwelle', name: 'Schwellen-Treppe', stufe: 4, text: '3 Treppen: je 2 min bei 92, 98 und 104 %',
    seg: [ein(7), ...serie(3, [i(2, 92), i(2, 98), i(2, 104)], p(3.5)), aus(4)] },
  { id: 'schwelle210', kat: 'Schwelle', name: 'Schwelle 2 mal 10', stufe: 4, text: '2 mal 10 min knapp an der Schwelle',
    seg: [ein(7), ...serie(2, i(10, 98), p(5)), aus(5)] },
  { id: 'schwelle', kat: 'Schwelle', name: 'Schwelle 4 mal 5', stufe: 4, text: '4 mal 5 min an der Schwelle',
    seg: [ein(7), ...serie(4, i(5, 100), p(3)), aus(4)] },
  { id: 'ueberunter', kat: 'Schwelle', name: 'Über und unter', stufe: 4, text: '3 Blöcke, 9 min im Wechsel 95 und 105 %',
    seg: [ein(7), ...serie(3, mal(3, i(2, 95), i(1, 105)), p(4)), aus(3)] },
  { id: 'schwelle38', kat: 'Schwelle', name: 'Schwelle 3 mal 8', stufe: 5, text: '3 mal 8 min an der Schwelle',
    seg: [ein(7), ...serie(3, i(8, 100), p(4)), aus(4)] },

  // VO2max
  { id: 'vo262', kat: 'VO2max', name: 'VO2max 6 mal 2', stufe: 4, text: '6 mal 2 min, gleich lange Pausen',
    seg: [ein(7), ...serie(6, i(2, 118), p(2)), aus(4)] },
  { id: 'dreissig', kat: 'VO2max', name: '30 / 30', stufe: 4, text: '2 Sätze mit 8 mal 30 s hart, 30 s locker',
    seg: [ein(7), ...serie(8, i(.5, 120), p(.5, 50)), p(4.5), ...serie(8, i(.5, 120), p(.5, 50)), aus(4)] },
  { id: 'vo2', kat: 'VO2max', name: 'VO2max 5 mal 3', stufe: 5, text: '5 mal 3 min deutlich über der Schwelle',
    seg: [ein(7), ...serie(5, i(3, 115), p(2.5)), aus(3)] },
  { id: 'vo244', kat: 'VO2max', name: 'VO2max 4 mal 4', stufe: 5, text: '4 mal 4 min, der Klassiker',
    seg: [ein(8), ...serie(4, i(4, 108), p(3.5)), aus(4)] },
  { id: 'vierzig', kat: 'VO2max', name: '40 / 20', stufe: 5, text: '3 Sätze mit 6 mal 40 s hart, 20 s locker',
    seg: [ein(7), ...serie(3, serie(6, i(2 / 3, 120), p(1 / 3, 50)), p(4.5)), aus(4)] },
  { id: 'dreissigfuenfzehn', kat: 'VO2max', name: '30 / 15', stufe: 5, text: '3 Sätze mit 9 mal 30 s hart, 15 s locker',
    seg: [ein(7), ...serie(3, serie(9, i(.5, 118), p(.25, 50)), p(5)), aus(4)] },

  // Sprint
  { id: 'sprints15', kat: 'Sprint', name: 'Sprints 10 mal 15 s', stufe: 3, text: '10 volle Antritte, lange Pausen',
    seg: [ein(8), ...serie(10, i(.25, 170), p(2.25, 55)), aus(5)] },
  { id: 'einminueter', kat: 'Sprint', name: '8 mal 1 min', stufe: 5, text: '8 mal 1 min weit über der Schwelle',
    seg: [ein(8), ...serie(8, i(1, 125), p(2)), aus(5)] },
  { id: 'zwanzigzehn', kat: 'Sprint', name: '20 / 10', stufe: 5, text: '2 Sätze mit 8 mal 20 s voll, 10 s Pause',
    seg: [ein(10), ...serie(2, serie(8, i(1 / 3, 150), p(1 / 6, 40)), p(8)), aus(6)] },

  // Gemischt
  { id: 'pyramide', kat: 'Gemischt', name: 'Pyramide', stufe: 3, text: '1, 2, 3, 4, 3, 2, 1 min, kurz ist hart',
    seg: [ein(7), i(1, 108), p(1), i(2, 102), p(2), i(3, 96), p(3), i(4, 90), p(3), i(3, 96), p(3), i(2, 102), p(2), i(1, 108), aus(5)] },
  { id: 'leiter', kat: 'Gemischt', name: 'Leiter', stufe: 4, text: '1 bis 5 min, je länger, desto ruhiger',
    seg: [ein(7), i(1, 110), p(1.5), i(2, 105), p(2), i(3, 100), p(2.5), i(4, 95), p(3), i(5, 90), aus(5)] },
  { id: 'abwaerts', kat: 'Gemischt', name: 'Abwärts', stufe: 4, text: 'das Härteste zuerst: 3, 5, 8, 6 min',
    seg: [ein(8), i(3, 112), p(3), i(5, 100), p(3), i(8, 90), p(2), i(6, 80), aus(4)] },
  { id: 'allesdabei', kat: 'Gemischt', name: 'Von allem etwas', stufe: 4, text: 'Tempo, Sweet Spot, Schwelle, VO2max, Sprint',
    seg: [ein(7), i(8, 82), p(3), i(5, 92), p(3), i(3, 102), p(3), i(2, 112), p(3), i(.5, 150), aus(5)] },
];

// Rechnet Startzeiten, Intervallnummern und die Läufe aus (ein Lauf = aufeinanderfolgende Intervall-Abschnitte).
function vorbereiten(w) {
  const seg = w.seg.filter(s => s.d > 0).map(s => ({ ...s }));
  const laeufe = [];
  let t = 0;
  seg.forEach((s, k) => {
    s.t0 = t; t += s.d;
    if (s.art !== 'i') return;
    const vor = seg[k - 1];
    if (!vor || vor.art !== 'i') laeufe.push({ t: s.t0, ende: s.t0, nr: laeufe.length + 1, min: s.a, max: s.a });
    const l = laeufe[laeufe.length - 1];
    l.ende += s.d; l.min = Math.min(l.min, s.a); l.max = Math.max(l.max, s.a);
    s.nr = l.nr;
  });
  return { ...w, seg, laeufe, D: t };
}

export const TRAININGS = LISTE.map(vorbereiten);

// Abschnitt und Vorgabe zur Trainingszeit t
export function segBei(w, t) {
  let k = w.seg.findIndex(s => t < s.t0 + s.d);
  if (k < 0) k = w.seg.length - 1;
  const s = w.seg[k], x = Math.min(1, Math.max(0, (t - s.t0) / s.d));
  return { k, seg: s, rest: s.t0 + s.d - t, pct: s.a + (s.b - s.a) * x };
}

export const farbe = pct => pct < 60 ? '#33425f' : pct < 76 ? '#5f7bb0' : pct < 88 ? '#f2b596' : pct < 106 ? '#ff8547' : '#ff4747';   // von ruhig (Blau) bis hart (Korallrot), wie im Logo

// Profil als SVG-Inhalt (viewBox 0 0 D 160, y nach unten)
export const profil = w => w.seg.map(s =>
  `<polygon fill="${farbe((s.a + s.b) / 2)}" points="${s.t0},160 ${s.t0},${160 - s.a} ${s.t0 + s.d},${160 - s.b} ${s.t0 + s.d},160"/>`).join('');
