// Form: wird die Ausdauer besser? Jedes Training außer den FTP-Tests beginnt mit denselben 7 min (ein() in trainings.js): 2 min ansteigend, 5 min bei festen Watt.
// Der mittlere Puls der letzten 2 min davon ist die Messung: gleiche Leistung, gleicher Zeitpunkt, gleiche Vorgeschichte. So stört es nicht,
// dass der Puls in langen und harten Fahrten weiter steigt. Sinkt er über Wochen bei gleichen Watt, ist die Ausdauer besser.
// Von allen Kennzahlen aus Puls und Watt hat diese das beste Verhältnis von Trainingseffekt zu Messfehler (Buchheit 2014, Shushan u. a. 2023).
//
// Ein einzelner Tag sagt wenig: der Puls schwankt bei gleicher Leistung von Tag zu Tag um etwa 3,5 Schläge (Schlaf, Wärme, Müdigkeit).
// Deshalb eine Gerade durch die Messungen der letzten 12 Wochen und ein Urteil erst, wenn ihre Steigung klar größer ist als ihr Fehler.
import { MESS } from './trainings.js';
import { verlauf } from './puls.js';

const TAG = 86400, FENSTER = 84;             // s, Tage
const STREUUNG = 3.5, ZAEHLT = 6;            // Vorwissen: Streuung von Tag zu Tag in Schlägen, zählt so viel wie 6 Fahrten
const EFFEKT = 5 / 56;                       // Vorwissen: Training ändert den Puls in 8 Wochen um einige Schläge
const FAHRTEN = 8, TAGE = 28;                // vorher kein Urteil
const SICHER = 3.25, HINWEIS = 2.5;          // Steigung durch Fehler. Nachgerechnet mit zwei Fahrten je Woche: ohne echte Änderung erscheint in einem halben Jahr in 7 % der Fälle ein falsches Urteil, in 31 % ein falscher Hinweis („eher …“)
const KADENZ = 0.37;                         // Schläge je U/min bei gleichen Watt: 20 U/min mehr machen 7 bis 8 Schläge (Moore u. a. 2008)
const EGAL = 3;                              // Schläge in 8 Wochen, darunter lohnt der Unterschied keine Meldung
const PAUSE = 21;                            // Tage ohne Messung, danach gilt das Urteil nicht mehr
export const FTP_FEHLER = 0.037;             // ein 20-min-Test zu Hause auf dem eigenen Trainer streut von Mal zu Mal um 3,7 % (Matta u. a. 2022)
const SCHLUESSEL = 'rk-form';

// { am, an, fahrten: [{ t Start in s, d Dauer in s, z Vorgabe, w Watt, hf Puls, kad, st Schläge je Watt, test: [Name, FTP] }] }
// an: die Werte liegen auch im Konto (Klick in der Analyse), am: wann das zuletzt geändert wurde
const leer = { am: 0, an: false, fahrten: [] };
export function form() {
  try { const f = JSON.parse(localStorage.getItem(SCHLUESSEL)); if (f) return { ...leer, ...f }; } catch {}
  return { ...leer, fahrten: verlauf().map(e => ({ t: Math.round(e.datum / 1000), d: e.minuten * 60 + 120, st: jeWatt(e) })) };   // beim ersten Mal: die Fahrten, aus denen das Pulsmodell schon gelernt hat
}
// Schläge je Watt zum Zeitpunkt der Messung, aus dem Pulsmodell: der langsame Anteil ist nach 7 min erst zum Teil da
export const jeWatt = e => e.b1 + e.b2 * (1 - Math.exp(-330 / e.tauLang));
export const formSichern = f => localStorage.setItem(SCHLUESSEL, JSON.stringify(f || leer));
// Was davon ins Konto geht: ohne Erlaubnis nur, dass es keine gibt. Zurück kommt der gemeinsame Stand aller Geräte (zusammen() in abgleich.js)
export const formStand = () => { const f = form(); return f.an ? f : { ...f, fahrten: [] }; };
export function formSetzen(s) {
  const f = form(), da = new Set(s.fahrten.map(x => x.t));
  formSichern({ am: s.am, an: s.an, fahrten: [...f.fahrten.filter(x => !da.has(x.t)), ...s.fahrten].sort((x, y) => x.t - y.t) });
}
// Fahrten ohne Messung und ohne Test zählen nur für den Umfang der letzten Wochen
export function fahrtMerken(e) { const f = form(); f.fahrten = [...f.fahrten.filter(x => x.t !== e.t && (x.hf || x.test || x.t > e.t - 60 * TAG)), e].slice(-300); formSichern(f); }

// Die Watt des Messabschnitts: 80 % der FTP, auf 5 W gerundet. Sie bleiben, solange sie zur FTP passen, sonst wären die Fahrten nicht vergleichbar
export function messWatt(ftp) {
  const z = form().fahrten.findLast(x => x.z)?.z;
  return z >= 0.7 * ftp && z <= 0.88 * ftp ? z : Math.round(MESS / 100 * ftp / 5) * 5;
}

const mittel = l => l.reduce((s, x) => s + x, 0) / l.length;
const median = l => { const s = [...l].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };

// Messung aus der Aufzeichnung (je Sekunde { t, w, hf, kad, m }). null: ohne Pulsgurt oder FTP-Test (z = 0). { grund }: heute nicht zu werten.
export function messung(p, z) {
  const a = p.findIndex(x => x.m === 'puls'); let b = a; while (p[b + 1]?.m === 'puls') b++;
  if (!z || !p.some(x => x.hf)) return null;
  if (a < 100 || a > 200 || b - a < 290 || p[b].t - p[a].t - (b - a) > 15) return { grund: 'das Einfahren war unterbrochen' };
  const hf = p.slice(b - 119, b + 1).map(x => x.hf).filter(Boolean), w = mittel(p.slice(b - 179, b + 1).map(x => x.w || 0)), kad = p.slice(b - 179, b + 1).map(x => x.kad).filter(Boolean);
  if (hf.length < 110 || new Set(hf).size < 2) return { grund: 'der Pulsgurt lieferte keine brauchbaren Werte' };   // ein Gurt, der hängt, sendet immer dieselbe Zahl
  if (Math.abs(w / z - 1) > 0.1) return { grund: `die Leistung lag mit ${Math.round(w)} W zu weit neben ${z} W` };
  return { z, w: Math.round(w * 10) / 10, hf: Math.round(mittel(hf) * 10) / 10, ...(kad.length && { kad: Math.round(mittel(kad)) }) };
}

// Gerade durch die Messungen (x in Tagen, y in Schlägen) mit Vorwissen: mit wenigen Fahrten bleibt sie flach und ihr Bereich breit. Ausreißer zählen weniger.
export function gerade(x, y) {
  const n = x.length; let g = x.map(() => 1), s2 = STREUUNG ** 2, G, mx, my, b, m;
  const summe = f => g.reduce((s, q, i) => s + q * f(i), 0);
  for (let k = 0; k < 5; k++) {
    G = summe(() => 1); mx = summe(i => x[i]) / G; my = summe(i => y[i]) / G;
    b = summe(i => (x[i] - mx) ** 2) + s2 / EFFEKT ** 2; m = summe(i => (x[i] - mx) * y[i]) / b;
    const r = i => y[i] - my - m * (x[i] - mx);
    s2 = (ZAEHLT * STREUUNG ** 2 + summe(i => r(i) ** 2)) / (ZAEHLT + Math.max(0, n - 2));
    g = x.map((_, i) => 6 / (5 + r(i) ** 2 / s2));
  }
  const t90 = 1.645 + 1.65 / (n + 4);        // 90 von 100 Fällen, bei wenigen Fahrten etwas mehr Abstand
  return { n, m, fehler: Math.sqrt(s2 / b), t90, bei: q => my + m * (q - mx), genau: q => t90 * Math.sqrt(s2 * (1 / G + (q - mx) ** 2 / b)), ueblich: q => t90 * Math.sqrt(s2 * (1 + 1 / G + (q - mx) ** 2 / b)) };
}

// Alle Messungen auf dieselben Watt (z) und die gewohnte Trittfrequenz umgerechnet, dazu die Gerade der letzten 12 Wochen und das Urteil
export function auswertung(ftp, jetzt = Date.now() / 1000, fahrten = form().fahrten) {
  const l = fahrten.filter(x => x.hf), z = messWatt(ftp), st = median([70 / ftp, ...l.map(x => x.st).filter(Boolean).slice(-10)]), kad = median(l.map(x => x.kad).filter(Boolean));
  const um = x => ({ ...x, x: x.t / TAG, y: x.hf + st * (z - x.w) + (x.kad && kad ? KADENZ * (kad - x.kad) : 0) });
  const punkte = l.map(um), ende = punkte.at(-1)?.x, neu = punkte.filter(p => p.x >= ende - FENSTER), tage = neu.length ? ende - neu[0].x : 0;
  const a = { z, st, kad, um, punkte, neu, tage, g: neu.length ? gerade(neu.map(p => p.x), neu.map(p => p.y)) : null, fehlen: Math.max(0, FAHRTEN - neu.length) };
  if (a.fehlen || tage < TAGE) return { ...a, urteil: 'warten' };
  if (jetzt / TAG - ende > PAUSE) return { ...a, urteil: 'alt' };
  const { m, fehler, t90 } = a.g, t = -m / fehler;
  return { ...a, d: m * tage, von: (m - HINWEIS * fehler) * tage, bis: (m + HINWEIS * fehler) * tage,   // so breit wie die Schwelle: bei „noch offen“ liegt die Null immer darin
    urteil: t > SICHER ? 'besser' : t < -SICHER ? 'schlechter' : t > HINWEIS ? 'eher besser' : t < -HINWEIS ? 'eher schlechter' : (Math.abs(m) + t90 * fehler) * 56 < EGAL ? 'gleich' : 'offen' };
}

// Fitness zum Zeitpunkt einer Fahrt, für das Blatt unter Freunde (js/fahrtblatt.js): wie auswertung() und vergleich(), aber ohne Watt und ohne den Puls selbst,
// denn aus den Watt der Messung ließe sich die FTP ablesen. null: von dieser Fahrt weiß dieser Browser nichts.
export function fitness(ftp, zeit) {
  const l = form().fahrten.filter(x => x.t <= zeit), e = l.at(-1);
  if (e?.t !== zeit) return null;
  const a = auswertung(ftp, zeit, l), v = e.hf ? vergleich(ftp, e) : {};
  return { urteil: a.urteil, n: a.neu.length, wochen: Math.round(a.tage / 7), d: Math.round(a.d || 0), lage: v.lage || null, heute: Math.round(v.d || 0) };
}

// Wo die Messung dieser Fahrt gegenüber den Fahrten der 12 Wochen davor liegt. Der übliche Bereich enthält 9 von 10 Fahrten.
export function vergleich(ftp, e) {
  const a = auswertung(ftp, e.t, form().fahrten.filter(x => x.t < e.t)), { x, y } = a.um(e), vor = a.punkte.filter(p => p.x >= x - FENSTER);
  if (vor.length < 3) return { z: a.z, y, vor };
  const g = gerade(vor.map(p => p.x), vor.map(p => p.y)), m = g.bei(x), u = g.ueblich(x);
  return { z: a.z, y, vor, von: m - u, bis: m + u, d: y - m, lage: y > m + u ? 'hoch' : y < m - u ? 'tief' : 'normal' };
}
