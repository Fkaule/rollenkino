// Blatt zu einer Fahrt, beim Klick auf eine Fahrt unter Freunde: Kennzahlen, Verlauf, Zeit je Bereich, Fitness.
// Die FTP steht nirgends, nur Farben und Namen der Bereiche.
import { TRAININGS, BEREICHE, bereich, profil } from './trainings.js';

const mittel = l => l.reduce((s, x) => s + x, 0) / l.length;

// Verlauf in höchstens 400 Werten: s = Sekunden je Wert, w = Watt, h = Puls (0: kein Gurt), z = Bereich, eine Ziffer je Wert. b = Sekunden je Bereich.
// Solange die Vorgabe gefahren wird (im Mittel über eine Minute auf 10 % genau), gilt ihr Bereich. Sonst spränge er an den Grenzen hin und her.
export function kurve(punkte, ftp) {
  const s = Math.ceil(punkte.length / 400), k = { s, w: [], h: [], z: '', b: BEREICHE.map(() => 0) };
  for (let a = 0; a < punkte.length; a += s) {
    const p = punkte.slice(a, a + s), m = Math.min(a + (s >> 1), punkte.length - 1), um = punkte.slice(Math.max(0, m - 30), m + 30), w = mittel(p.map(x => x.w || 0)), hf = p.map(x => x.hf).filter(Boolean);
    const soll = mittel(um.map(x => x.soll || 0)), treu = Math.abs(mittel(um.map(x => x.w || 0)) - soll) <= 0.1 * soll;
    k.w.push(Math.round(w)); k.h.push(hf.length ? Math.round(mittel(hf)) : 0); k.z += bereich((treu ? punkte[m].soll || 0 : w) / ftp * 100);
    for (const x of p) k.b[bereich((treu ? x.soll || 0 : w) / ftp * 100)]++;
  }
  return k;
}

const $ = id => document.getElementById(id), f1 = x => x.toFixed(1), LEGENDE = 'Die Farbe zeigt, wie hart es war, gemessen an der eigenen FTP.';
const ZEIT = [5, 10, 15, 20, 30, 60], L = 36, R = 2, WATT = [24, 124], PULS = [188, 80], HOEHE = 292;   // Bild: Watt oben, Puls darunter (Oberkante, Höhe), dieselbe Zeitachse
export const minuten = s => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h`; };

function bild(k, B) {
  const n = k.w.length, X = i => f1(L + (B - L - R) * i / n), y = ([o, h], von, bis) => w => f1(o + h * (1 - (w - von) / (bis - von))), hf = k.h.filter(Boolean);
  const linien = (Y, von, bis, schritt) => { let s = ''; for (let w = Math.ceil(von / schritt) * schritt; w <= bis; w += schritt) s += `<line x1="${L}" x2="${B - R}" y1="${Y(w)}" y2="${Y(w)}"/><text x="${L - 8}" y="${+Y(w) + 5}" text-anchor="end">${w}</text>`; return s; };
  const hoch = Math.max(60, ...k.w) * 1.04, Yw = y(WATT, 0, hoch);
  let s = `<text x="0" y="12">Watt</text>` + linien(Yw, 0, hoch, hoch > 450 ? 200 : hoch > 220 ? 100 : 50);
  for (let a = 0, e; a < n; a = e) {          // gleicher Bereich am Stück als eine Fläche
    for (e = a + 1; k.z[e] === k.z[a]; e++);
    s += `<path fill="${BEREICHE[k.z[a]][1]}" d="M${X(a)},${Yw(0)}${k.w.slice(a, e).map((w, i) => `V${Yw(w)}H${X(a + i + 1)}`).join('')}V${Yw(0)}Z"/>`;
  }
  if (hf.length) {
    const von = Math.min(...hf) - 4, bis = Math.max(...hf) + 4, Yh = y(PULS, von, bis);
    s += `<text x="0" y="${PULS[0] - 12}">Puls</text>` + linien(Yh, von, bis, bis - von > 85 ? 40 : 20) + `<path class="puls" d="${k.h.map((h, i) => h ? `${k.h[i - 1] ? 'L' : 'M'}${X(i + 0.5)},${Yh(h)}` : '').join('')}"/>`;
  }
  const H = hf.length ? HOEHE : WATT[0] + WATT[1] + 24, min = n * k.s / 60, schritt = ZEIT.find(x => min / x < (B < 400 ? 5 : 7));
  for (let m = 0; m <= min; m += schritt) s += `<text x="${X(m * 60 / k.s)}" y="${H - 2}" text-anchor="${m ? m > min - schritt / 4 ? 'end' : 'middle' : 'start'}">${m || '0 min'}</text>`;
  return `<svg viewBox="0 0 ${B} ${H}" height="${H}" role="img" aria-label="Watt und Puls über die Fahrt">${s}<line class="zeiger" y1="${WATT[0]}" y2="${H - 22}" hidden/></svg>`;
}

// f: die Fahrt, bei eigenen mit den Werten aus diesem Browser. kopf: wer und wann. fitness: fertiges HTML. holen(): Verlauf vom Server
let offen = null;
export async function blattZeigen(f, { kopf, fitness, holen }) {
  const ws = f.trainings.map(id => TRAININGS.find(w => w.id === id)).filter(Boolean), zahl = (wert, name) => `<div><b>${wert}</b><span>${name}</span></div>`;
  offen = f;
  $('bl-wer').textContent = kopf; $('bl-name').textContent = ws.map(w => w.name).join(' + ');
  $('bl-art').innerHTML = `${ws[0].kat}, Intensität ${f.intensitaet} %${f.sterne ? ` · <span class="note">★ ${f.sterne}</span>` : ''}`;
  $('bl-fitness').innerHTML = fitness; $('bl-waehlen').value = ws[0].id;
  $('bl-strava').hidden = !f.strava; if (f.strava) $('bl-strava').href = `https://www.strava.com/activities/${f.strava}`;
  const zeichnen = (k, laedt, fehler) => {
    const fuenf = 300 / (k?.s || 1), lang = k && k.w.length >= fuenf, beste = lang && Math.max(...k.w.slice(0, k.w.length - Math.round(fuenf) + 1).map((_, i) => mittel(k.w.slice(i, i + Math.round(fuenf)))));
    $('bl-zahlen').innerHTML = zahl(`${f.belastung} Punkte`, 'Belastung') + zahl(minuten(f.dauer), 'Fahrzeit')
      + (f.watt ? zahl(`${f.watt} W`, 'Leistung im Mittel') : '') + (f.np ? zahl(`${f.np} W`, 'Normalized Power') : '') + (beste ? zahl(`${Math.round(beste)} W`, 'beste 5 min') : '')
      + (f.hf ? zahl(f.hf, 'Puls im Mittel') : '') + (f.hfmax ? zahl(f.hfmax, 'Puls höchstens') : '') + (f.watt ? zahl(`${Math.round(f.watt * f.dauer / 1000)} kJ`, 'Arbeit') : '');
    $('bl-bild').k = k; $('bl-bild').className = k ? '' : laedt ? 'laedt' : 'plan';
    $('bl-bild').innerHTML = k ? bild(k, $('bl-bild').clientWidth || 600) : laedt ? '' : `<svg viewBox="0 -15 ${ws[0].D} 175" preserveAspectRatio="none">${profil(ws[0])}</svg>`;
    $('bl-punkt').textContent = k ? LEGENDE : laedt ? 'Der Verlauf wird geladen …' : `Das ist der Plan. Der gefahrene Verlauf ${fehler ? 'lässt sich gerade nicht laden' : 'ist hier nicht gespeichert'}.`;
    $('bl-bereiche').innerHTML = k ? `<div>${k.b.map((s, i) => s ? `<i style="flex:${s};background:${BEREICHE[i][1]}"></i>` : '').join('')}</div><ul>${k.b.map((s, i) => s >= 30 ? `<li><i style="background:${BEREICHE[i][1]}"></i>${BEREICHE[i][2]} <b>${minuten(s)}</b></li>` : '').join('')}</ul>` : '';
  };
  if (!$('blatt').open) $('blatt').showModal();
  $('blatt').focus(); $('blatt').scrollTop = 0;
  zeichnen(f.kurve, f.verlauf && !f.kurve);
  if (f.verlauf && !f.kurve) { const k = await holen().catch(() => null); if (offen === f) zeichnen(k, false, !k); }
}

export function blattEinrichten(waehlen) {
  $('blatt').querySelector('.zu').addEventListener('click', () => $('blatt').close());
  $('bl-waehlen').addEventListener('click', () => { $('blatt').close(); waehlen($('bl-waehlen').value); });
  // Zeigen oder Tippen nennt Zeit, Watt und Puls an dieser Stelle
  const feld = $('bl-bild'), zeigen = e => {
    const svg = feld.querySelector('svg'), k = feld.k; if (!k) return;
    const r = svg.getBoundingClientRect(), B = svg.viewBox.baseVal.width, x = (e.clientX - r.left) / r.width * B, i = Math.min(k.w.length - 1, Math.max(0, Math.floor((x - L) / (B - L - R) * k.w.length))), strich = svg.querySelector('.zeiger'), t = i * k.s;
    strich.removeAttribute('hidden'); for (const a of ['x1', 'x2']) strich.setAttribute(a, L + (B - L - R) * (i + 0.5) / k.w.length);
    $('bl-punkt').textContent = `Minute ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}: ${k.w[i]} W${k.h[i] ? `, Puls ${k.h[i]}` : ''}, ${BEREICHE[k.z[i]][2]}`;
  };
  feld.addEventListener('pointermove', zeigen); feld.addEventListener('pointerdown', zeigen);
  feld.addEventListener('pointerleave', e => { if (feld.k && e.pointerType !== 'touch') { $('bl-punkt').textContent = LEGENDE; feld.querySelector('.zeiger').setAttribute('hidden', ''); } });
}
