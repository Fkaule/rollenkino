// Trainings. Jeder Abschnitt: d = Dauer in s, a/b = Start und Ende in % der FTP,
// art: 'w' Einfahren, 'i' Intervall, 'p' Erholung, 'c' Ausfahren.

const sek = m => Math.round(m * 60);
const i = (m, pct) => ({ d: sek(m), a: pct, b: pct, art: 'i' });
const p = (m, pct = 50) => ({ d: sek(m), a: pct, b: pct, art: 'p' });
const ein = m => ({ d: sek(m), a: 45, b: 75, art: 'w' });
const aus = m => ({ d: sek(m), a: 60, b: 40, art: 'c' });
// n-mal Arbeit, dazwischen Pause (nach dem letzten Mal keine)
const serie = (n, arbeit, pause) => Array.from({ length: n }, (_, k) => k < n - 1 ? [arbeit, pause] : [arbeit]).flat(2);

export const STUFEN = ['', 'locker', 'mittel', 'fordernd', 'hart', 'sehr hart'];

const LISTE = [
  { id: 'locker', name: 'Locker rollen', stufe: 1, text: '3 mal 5 min Grundlage',
    seg: [ein(5), ...serie(3, i(5, 72), p(2, 55)), aus(6)] },
  { id: 'sprints', name: 'Grundlage mit Sprints', stufe: 2, text: '5 kurze Sprints, sonst ruhig',
    seg: [ein(5), ...serie(5, [p(3.5, 68), i(1 / 6, 150)], p(1 / 3, 50)), p(2, 65), aus(4)] },
  { id: 'tempo', name: 'Tempo-Blöcke', stufe: 2, text: '3 mal 6 min zügig',
    seg: [ein(6), ...serie(3, i(6, 82), p(2.5, 55)), aus(6)] },
  { id: 'sweetspot37', name: 'Sweet Spot 3 mal 7', stufe: 3, text: '3 mal 7 min knapp unter der Schwelle',
    seg: [ein(7), ...serie(3, i(7, 90), p(3, 55)), aus(6)] },
  { id: 'sweetspot212', name: 'Sweet Spot 2 mal 12', stufe: 3, text: '2 lange Blöcke knapp unter der Schwelle',
    seg: [ein(7), ...serie(2, i(12, 90), p(4, 55)), aus(5)] },
  { id: 'pyramide', name: 'Pyramide', stufe: 3, text: '1, 2, 3, 4, 3, 2, 1 min, kurz ist hart',
    seg: [ein(7), i(1, 108), p(1), i(2, 102), p(2), i(3, 96), p(3), i(4, 90), p(3), i(3, 96), p(3), i(2, 102), p(2), i(1, 108), aus(5)] },
  { id: 'dreissig', name: '30 / 30', stufe: 4, text: '2 Sätze mit 8 mal 30 s hart, 30 s locker',
    seg: [ein(7), ...serie(8, i(.5, 120), p(.5, 50)), p(4.5), ...serie(8, i(.5, 120), p(.5, 50)), aus(4)] },
  { id: 'schwelle', name: 'Schwelle 4 mal 5', stufe: 4, text: '4 mal 5 min an der Schwelle',
    seg: [ein(7), ...serie(4, i(5, 100), p(3)), aus(4)] },
  { id: 'ueberunter', name: 'Über und unter', stufe: 4, text: '3 Blöcke, 9 min im Wechsel 95 und 105 %',
    seg: [ein(7), ...serie(3, [i(2, 95), i(1, 105), i(2, 95), i(1, 105), i(2, 95), i(1, 105)], p(4)), aus(3)] },
  { id: 'vo2', name: 'VO2max 5 mal 3', stufe: 5, text: '5 mal 3 min deutlich über der Schwelle',
    seg: [ein(7), ...serie(5, i(3, 115), p(2.5)), aus(3)] },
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
    if (!vor || vor.art !== 'i') laeufe.push({ t: s.t0, ende: s.t0, nr: laeufe.length + 1, min: s.a, max: s.a, ansage: !!vor && vor.d >= 60 });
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

export const farbe = pct => pct < 60 ? '#5b6b78' : pct < 76 ? '#3d8fd1' : pct < 91 ? '#3fae6a' : pct < 106 ? '#e8853a' : '#e0483e';

// Profil als SVG-Inhalt (viewBox 0 0 D 160, y nach unten)
export const profil = w => w.seg.map(s =>
  `<polygon fill="${farbe((s.a + s.b) / 2)}" points="${s.t0},160 ${s.t0},${160 - s.a} ${s.t0 + s.d},${160 - s.b} ${s.t0 + s.d},160"/>`).join('');
