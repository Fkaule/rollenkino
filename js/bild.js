// Bild einer Fahrt zum Teilen (Strava, Nachrichten): Logo, Name, die Vorgabe als Farbflächen und darüber die gefahrene Leistung.
// Ohne FTP auf dem Bild. punkte wie in fit.js, dazu je Sekunde soll (Watt, wie in dem Moment vorgegeben).
// video: YouTube-Kennung, dann liegt das Vorschaubild des Videos abgedunkelt im Hintergrund.
import { farbe } from './trainings.js';

export async function fahrtBild({ titel, art, datum, punkte, ftp, k, video }) {
  const B = 1080, c = Object.assign(document.createElement('canvas'), { width: B, height: B }), g = c.getContext('2d');
  const schrift = (gr, dick = 600) => `${dick} ${gr}px Rollenkino, -apple-system, "Helvetica Neue", sans-serif`, L = 72, R = B - 72;
  await Promise.all([400, 700, 800].map(d => document.fonts.load(schrift(40, d)).catch(() => {})));   // das Canvas wartet nicht auf die Schrift
  g.fillStyle = '#0b1120'; g.fillRect(0, 0, B, B);
  const vor = video && await vorschau(video);
  if (vor) {                                   // 16:9 auf das Quadrat: Höhe füllen, Mitte zeigen, dann abdunkeln, oben und unten stärker
    const h = B, w = vor.naturalWidth * B / vor.naturalHeight; g.drawImage(vor, (B - w) / 2, 0, w, h);
    const dunkel = g.createLinearGradient(0, 0, 0, B);
    [[0, .85], [.35, .5], [.62, .6], [1, .93]].forEach(([o, a]) => dunkel.addColorStop(o, `rgba(11,17,32,${a})`));
    g.fillStyle = dunkel; g.fillRect(0, 0, B, B);
  }
  const schein = g.createRadialGradient(B * .85, 0, 0, B * .85, 0, 700); schein.addColorStop(0, 'rgba(255,99,69,.16)'); schein.addColorStop(1, 'rgba(255,99,69,0)');
  g.fillStyle = schein; g.fillRect(0, 0, B, B);

  // Kopf: Logo, Name der App, Datum
  const logo = new Image(); logo.src = 'bilder/symbol.svg';
  try { await logo.decode(); g.drawImage(logo, L, 70, 106, 70); } catch {}
  g.fillStyle = '#f4f6fb'; g.font = schrift(46, 800); g.fillText('Rollenkino', L + 124, 123);
  g.fillStyle = '#8a98b3'; g.font = schrift(30, 400); g.textAlign = 'right'; g.fillText(datum, R, 120); g.textAlign = 'left';

  // Name des Trainings, bei langen Namen kleiner
  let gr = 68; do g.font = schrift(gr--, 800); while (g.measureText(titel).width > R - L && gr > 40);
  g.fillStyle = '#f4f6fb'; g.fillText(titel, L, 262, R - L);
  g.fillStyle = '#ff9a66'; g.font = schrift(32, 400); g.fillText(art, L, 314);

  // Kurve: x = Sekunde der Fahrt, y = Watt
  const Y0 = 760, Y1 = 410, n = punkte.length, mitSoll = punkte.some(p => p.soll);
  const oben = Math.max(1, ...punkte.map(p => Math.max(p.w || 0, p.soll || 0))) * 1.08;
  const x = s => L + (R - L) * s / n, y = w => Y0 - (Y0 - Y1) * w / oben;
  const ein = punkte.findIndex((p, i) => p.m === 'puls' && punkte[i + 1]?.m !== 'puls');   // Ende des gleichen Einfahrens, es bleibt blau wie in der App
  const ton = i => farbe(Math.min(i <= ein ? 70 : 999, (punkte[i].soll || 0) / ftp * 100));
  if (mitSoll) for (let a = 0; a < n;) {          // gleiche Farbe am Stück als eine Fläche, sonst blitzen Fugen
    const f = ton(a); let e = a;
    g.beginPath(); g.moveTo(x(a), Y0);
    while (e < n && ton(e) === f) { g.lineTo(x(e), y(punkte[e].soll || 0)); g.lineTo(x(e + 1), y(punkte[e].soll || 0)); e++; }
    g.lineTo(x(e), Y0); g.globalAlpha = .8; g.fillStyle = f; g.fill(); g.globalAlpha = 1; a = e;
  }
  const glatt = punkte.map((_, i) => { const st = punkte.slice(Math.max(0, i - 4), i + 1); return st.reduce((s, p) => s + (p.w || 0), 0) / st.length; });   // über 5 s
  const linie = () => { g.beginPath(); glatt.forEach((v, i) => i ? g.lineTo(x(i + .5), y(v)) : g.moveTo(x(.5), y(v))); g.stroke(); };
  g.lineJoin = 'round'; g.strokeStyle = 'rgba(11,17,32,.85)'; g.lineWidth = 9; linie(); g.strokeStyle = '#fff'; g.lineWidth = 3.5; linie();
  g.fillStyle = '#8a98b3'; g.font = schrift(24, 400);
  g.fillText('0', L, Y0 + 36); g.textAlign = 'right'; g.fillText(`${Math.round(n / 60)} min`, R, Y0 + 36);
  g.fillText('gefahren', mitSoll ? R - 164 : R, Y1 - 54); g.fillStyle = '#fff'; g.fillRect((mitSoll ? R - 164 : R) - g.measureText('gefahren').width - 46, Y1 - 64, 34, 5);
  if (mitSoll) { g.fillStyle = '#8a98b3'; g.fillText('Vorgabe', R, Y1 - 54); g.fillStyle = '#ff8547'; g.fillRect(R - g.measureText('Vorgabe').width - 34, Y1 - 72, 22, 22); }
  g.textAlign = 'left';

  // Kennzahlen
  const rund = v => Math.round(v || 0), zeit = `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
  const felder = [['Zeit', zeit], ['Ø Leistung', `${rund(k.watt)} W`], ['NP', `${rund(k.np)} W`], ...(k.hf ? [['Ø Puls', `${rund(k.hf)}`]] : []), ['Arbeit', `${rund(k.kj)} kJ`]];
  const breite = (R - L) / felder.length;
  g.fillStyle = '#131c30'; g.beginPath(); g.roundRect(L - 8, 850, R - L + 16, 160, 28); g.fill();
  felder.forEach(([name, wert], i) => {
    const xx = L + 28 + i * breite;
    g.fillStyle = '#8a98b3'; g.font = schrift(26, 400); g.fillText(name, xx, 906);
    g.fillStyle = '#f4f6fb'; g.font = schrift(42, 700); g.fillText(wert, xx, 968, breite - 30);
  });
  return new Promise(r => c.toBlob(r, 'image/png'));
}

// Vorschaubild in der besten Größe, die es gibt (maxresdefault fehlt bei manchen Videos). i.ytimg.com erlaubt das Zeichnen ins Canvas.
async function vorschau(id) {
  for (const name of ['maxresdefault', 'hq720', 'mqdefault']) {
    const b = Object.assign(new Image(), { crossOrigin: 'anonymous', src: `https://i.ytimg.com/vi/${id}/${name}.jpg` });
    try { await b.decode(); if (b.naturalWidth > 120) return b; } catch {}
  }
  return null;
}
