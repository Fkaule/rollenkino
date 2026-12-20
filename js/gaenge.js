// Virtuelle Gänge für Räder ohne Schaltung (Zwift Cog) und die Tasten der Zwift-Controller. Reine Rechnung, ohne Bluetooth.
//
// Schalten: Der Trainer kennt nur den einen echten Gang. Aus Trittfrequenz und gewähltem Gang folgt das Tempo, das man damit
// auf der Straße hätte, und daraus die Leistung. Der Trainer soll genau diese Leistung verlangen:
//   Kraft(Trainer) · Tempo(Trainer) = Kraft(Straße) · Tempo(Straße)
// Die fehlende Kraft bekommt er als Steigung (FTMS 0x11), so reagiert er sofort, auch im Sprint. Im ERG-Modus wäre er zu träge.

export const GAENGE = [0.75, 0.87, 0.99, 1.11, 1.23, 1.38, 1.53, 1.68, 1.86, 2.04, 2.22, 2.40, 2.61, 2.82, 3.03, 3.24, 3.49, 3.74, 3.99, 4.24, 4.54, 4.84, 5.14, 5.49];
const G = 9.81, UMFANG = 2.1;                // m je Radumdrehung
const STEIGUNG = 0.01, ROLL = 0.004;         // die gedachte Straße: 1 % Steigung wie bisher bei voller Kraft
const LUFT = 0.255;                          // N je (m/s)², halber Beiwert 0,51 kg/m, den geraete.js dem Trainer schickt
const MASSE_TRAINER = 84;                    // kg, Annahme: FTMS überträgt kein Gewicht
export const ECHT = 2.43;                    // echte Übersetzung, solange der Trainer kein Tempo meldet: 34 zu 14

const tempo = (kad, uebersetzung) => kad / 60 * uebersetzung * UMFANG;
const kraft = (v, masse) => masse * G * (STEIGUNG + ROLL) + LUFT * v * v;

// Watt im Gang n (1 bis 24) bei dieser Trittfrequenz
export function gangWatt(n, kad, masse) { const v = tempo(kad, GAENGE[n - 1]); return kraft(v, masse) * v; }

// Gang, der bei dieser Trittfrequenz der Leistung am nächsten kommt: damit beginnt ein Abschnitt mit voller Kraft
export function gangFuer(watt, kad, masse) {
  let best = 1;
  for (let n = 2; n <= GAENGE.length; n++) if (Math.abs(gangWatt(n, kad, masse) - watt) < Math.abs(gangWatt(best, kad, masse) - watt)) best = n;
  return best;
}

// Steigung in %, bei der der Trainer im echten Gang so viel verlangt wie die Straße im virtuellen
export function gangSteigung(n, kad, masse, echt = ECHT) {
  const v = tempo(kad, echt), f = gangWatt(n, kad, masse) / v;
  return Math.max(-5, Math.min(16, 100 * ((f - LUFT * v * v) / (MASSE_TRAINER * G) - ROLL)));
}

// Echte Übersetzung aus Tempo (km/h) und Trittfrequenz, die der Trainer meldet; null, wenn nichts Sinnvolles herauskommt
export function uebersetzung(kmh, kad) {
  const r = kad >= 40 ? kmh / 3.6 / (kad / 60 * UMFANG) : 0;
  return r >= 1.2 && r <= 6 ? r : null;
}

// ---------- Tasten der Zwift-Controller ----------
// Erstes Byte = Art der Nachricht, danach Protobuf-Felder. Gedrückt ist überall 0.
function felder(d, i) {
  const f = {};
  const zahl = () => { let x = 0, s = 1, b; do { b = d[i++]; if (b === undefined) throw new Error('abgeschnitten'); x += (b & 0x7f) * s; s *= 128; } while (b & 0x80); return x; };
  while (i < d.length) {
    const t = zahl(), nr = Math.floor(t / 8), art = t % 8;
    if (art === 0) f[nr] = zahl(); else if (art === 2) { const n = zahl(); i += n; } else throw new Error('unbekannt');
  }
  return f;
}
// { plus, minus } oder null, wenn die Nachricht keine Tasten enthält. click: Zwift Click, dort schaltet B am rechten Teil herunter
export function tasten(d, click) {
  try {
    if (d[0] === 0x37) { const f = felder(d, 1); return { plus: f[1] === 0, minus: f[2] === 0 }; }                                    // Click (erste Fassung)
    if (d[0] === 0x07) { const f = felder(d, 1), an = f[6] === 0; return { plus: an && f[1] === 0, minus: an && f[1] === 1 }; }       // Play: Seitentaste, rechts hoch, links runter
    if (d[0] === 0x23) {                                                                                                             // Click v2, Ride, neuere Play: ein Bit je Taste
      const f = felder(d, 1); if (f[1] === undefined) return null;
      const an = ~f[1];
      return { plus: !!(an & 0x7000), minus: !!(an & (click ? 0x720 : 0x700)) };
    }
  } catch {}
  return null;
}
// Der linke Teil des Click v2 meldet seinen Zustand (Feld 2): erst 0, nach rund 50 s 1, dann sind seine Tasten gesperrt. War er in den letzten 24 h mit der Zwift-App verbunden, bleibt es bei 0
export function gesperrt(d) {
  try { return [0xff, 5, 0, 0xea, 5].every((b, i) => d[i] === b) && felder(d, 6)[2] === 1; } catch { return false; }
}
