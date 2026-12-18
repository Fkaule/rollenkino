// Prüft die Form-Auswertung mit ausgedachten Fahrten: Messung aus der Aufzeichnung, Urteil, Fehlalarme und Erkennung
import assert from 'node:assert/strict';
import { TRAININGS, MESS, segBei } from '../js/trainings.js';
globalThis.localStorage = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } };
const { messung, messWatt, jeWatt, gerade, auswertung, vergleich, fitness, fahrtMerken, form, formSichern, formStand, formSetzen } = await import('../js/form.js'), { schritt, puls, zustand } = await import('../js/puls.js');

// Jedes Training beginnt mit denselben 7 min, und nur dort wird der Puls gemessen. Die FTP-Tests bleiben, wie sie gedacht sind.
for (const w of TRAININGS) {
  if (w.kat === 'Test') { assert.ok(w.seg.every(s => !s.fest && s.mess !== 'puls') && w.seg[0].b <= 75, w.id); continue; }
  assert.deepEqual(w.seg.slice(0, 2).map(s => [s.d, s.a, s.b, s.fest, s.mess]), [[120, 45, MESS, true, undefined], [300, MESS, MESS, true, 'puls']], w.id);
  assert.ok(w.seg.slice(2).every(s => !s.fest && s.mess !== 'puls'), w.id);
}

// Messung aus einer nachgestellten Fahrt: FTP 225, Puls pendelt um 130
const W = TRAININGS.find(w => w.id === 'schwelle'), Z = 180;
const fahrt = (puls = s => 130 + s % 3 - 1, watt = Z, luecke = 0, wann = 300) => Array.from({ length: 900 }, (_, s) => { const q = segBei(W, s + 0.5); return { t: 1.8e9 + s + (s > wann ? luecke : 0), w: watt * q.pct / MESS, hf: puls(s), kad: 88, ...(q.seg.mess && { m: q.seg.mess }) }; });
assert.deepEqual(messung(fahrt(), Z), { z: 180, w: 180, hf: 130, kad: 88 });
assert.equal(messung(fahrt(() => null), Z), null, 'ohne Pulsgurt keine Messung'); assert.equal(messung(fahrt(), 0), null, 'bei einem FTP-Test auch nicht');
assert.match(messung(fahrt(() => 80), Z).grund, /Pulsgurt/, 'ein hängender Gurt zählt nicht');
assert.equal(messung(fahrt(s => s < 400 ? 141 : 140), Z).hf, 140.8, 'ein sehr ruhiger Puls zählt');
assert.match(messung(fahrt(s => s > 400 ? null : 130 + s % 3), Z).grund, /Pulsgurt/, 'Puls fehlt am Ende');
assert.match(messung(fahrt(undefined, 150), Z).grund, /150 W/, 'zu weit neben der Vorgabe');
assert.match(messung(fahrt(undefined, Z, 40), Z).grund, /unterbrochen/, 'Pause im Einfahren');
assert.equal(messung(fahrt(undefined, Z, 90, 3), Z).hf, 130, 'nach dem Start erst aufs Rad gestiegen');
assert.match(messung(fahrt(s => s < 180 ? 110 + s % 9 : 121), Z).grund, /Pulsgurt/, 'der Gurt ist nach 3 min stehen geblieben');
assert.match(messung(fahrt().slice(60), Z).grund, /unterbrochen/, 'Anfang übersprungen');
assert.match(messung(fahrt().slice(0, 300), Z).grund, /unterbrochen/, 'zu früh beendet');

// Messwatt: 80 % der FTP, bleibt bei kleinen Änderungen der FTP und springt erst bei großen
assert.equal(messWatt(225), 180); assert.equal(messWatt(203), 160);
fahrtMerken({ t: 1, d: 1800, z: 180, w: 181, hf: 130 });
assert.equal(messWatt(250), 180); assert.equal(messWatt(210), 180); assert.equal(messWatt(275), 220);
formSichern(null); assert.deepEqual(form(), { am: 0, an: false, fahrten: [] });

// Beim ersten Mal kommen die Fahrten aus dem Pulsmodell dazu (nur für den Umfang), Fahrten ohne Messung fallen nach 60 Tagen weg
localStorage.d = {}; localStorage.setItem('rk-pulsverlauf', JSON.stringify([{ datum: 1.8e12, minuten: 40, a: 90, b1: 0.3, b2: 0.1, tauLang: 600 }]));
assert.deepEqual(form().fahrten.map(x => ({ ...x, st: +x.st.toFixed(3) })), [{ t: 1.8e9, d: 2520, st: 0.342 }]);
const T = 1.8e9 + 50 * 86400; fahrtMerken({ t: T, d: 900 }); assert.equal(form().fahrten.length, 2);
fahrtMerken({ t: T + 20 * 86400, d: 900, z: 180, w: 180, hf: 130 }); assert.deepEqual(form().fahrten.map(x => x.t), [T, T + 20 * 86400]);

// Konto: ohne Erlaubnis verlässt keine Messung den Browser, und was vom Server kommt, ersetzt keine eigenen Fahrten
assert.deepEqual(formStand(), { am: 0, an: false, fahrten: [] });
formSetzen({ am: 0, an: false, fahrten: [] }); assert.equal(form().fahrten.length, 2);
formSetzen({ am: 5, an: true, fahrten: [{ t: T + 5 * 86400, d: 1800, z: 180, w: 180, hf: 128 }] });
assert.deepEqual([form().an, form().fahrten.map(x => x.hf)], [true, [undefined, 128, 130]]); assert.equal(formStand().fahrten.length, 3);
formSetzen({ am: 9, an: false, fahrten: [] }); assert.deepEqual([form().fahrten.length, formStand().fahrten.length], [3, 0], 'vom Server gelöscht, im Browser noch da');
formSichern(null);

// Gerade: findet eine saubere Steigung, ein Ausreißer verschiebt sie kaum, zwei Punkte behaupten nichts
const x = Array.from({ length: 24 }, (_, i) => i * 3.5), y = x.map(q => 130 - q * 0.1);
assert.ok(Math.abs(gerade(x, y).m + 0.1) < 0.01);
assert.ok(Math.abs(gerade(x, y.map((v, i) => i === 20 ? v + 20 : v)).m + 0.1) < 0.02);
const zwei = gerade([0, 3], [130, 120]); assert.ok(Math.abs(zwei.m) / zwei.fehler < 1);

// Zufall mit festem Start: Streuung 3,5 Schläge, zwei Fahrten je Woche
let saat = 7; const r = () => (saat = saat * 16807 % 2147483647) / 2147483647, N = () => Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r());
const reihe = (jeAchtWochen, wochen) => Array.from({ length: wochen * 2 }, (_, i) => { const t = 1.8e9 + (i * 3.5 + r()) * 86400, tag = (t - 1.8e9) / 86400; return { t, d: 2400, z: 180, w: 180, hf: 130 + jeAchtWochen * tag / 56 + 3.5 * N(), st: 0.35 }; });
const urteile = (je, wochen) => { const l = reihe(je, wochen); return l.map((e, i) => auswertung(225, e.t, l.slice(0, i + 1)).urteil); };
assert.ok(urteile(0, 4).slice(0, 7).every(u => u === 'warten'), 'vor der achten Fahrt kein Urteil');
const anteil = (je, wochen, art) => { let n = 0; for (let k = 0; k < 400; k++) n += urteile(je, wochen).includes(art); return n / 400; };
const falsch = anteil(0, 26, 'besser'), fuenf = anteil(-5, 12, 'besser'), acht = anteil(-8, 12, 'besser'), verkehrt = anteil(-5, 12, 'schlechter');
assert.ok(falsch < 0.07 && verkehrt === 0, `falsche Meldungen: ${falsch}, ${verkehrt}`);
assert.ok(fuenf > 0.4 && acht > 0.85, `erkannt: ${fuenf}, ${acht}`);

// Umrechnung: 10 W mehr gefahren und 3,5 Schläge höher, oder 10 U/min schneller getreten und 3,7 Schläge höher, ist derselbe Punkt
const l = reihe(0, 8); for (const e of l) { e.hf = 130; e.kad = 85; } l[3].w = 190; l[3].hf = 133.5; l[5].kad = 95; l[5].hf = 133.7;
assert.ok(auswertung(225, l.at(-1).t, l).punkte.every(p => Math.abs(p.y - 130) < 1e-6));
assert.equal(auswertung(225, l.at(-1).t, l).urteil, 'gleich');
assert.equal(auswertung(225, l.at(-1).t + 30 * 86400, l).urteil, 'alt');

// Neue FTP, neue Messwatt: derselbe Fahrer bleibt derselbe Punkt, auch wenn sein Puls in langen Fahrten stark steigt
const M = { a: 92, b1: 0.24, b2: 0.14, tau: 45, tauLang: 900 }, pulsBei = z => { const q = zustand(); let s = 0; for (let i = 0; i < 420; i++) { schritt(M, q, z * segBei(W, i).pct / MESS); if (i >= 300) s += puls(M, q) / 120; } return s; };
const wechsel = auswertung(245, 1.8e9, [160, 195].map(z => ({ t: 1.8e9, d: 2400, z, w: z, hf: pulsBei(z), st: jeWatt(M) }))).punkte;
assert.ok(pulsBei(195) - pulsBei(160) > 8 && Math.abs(wechsel[0].y - wechsel[1].y) < 0.5, `nach dem Wechsel ${wechsel.map(p => p.y.toFixed(1))}`);

// Vergleich nach der Fahrt: erst ab drei Fahrten davor, der Bereich wird mit mehr Fahrten enger
for (const e of l) fahrtMerken(e);
const heute = { t: l.at(-1).t + 3 * 86400, z: 180, w: 180, hf: 131, kad: 85 };
// Fitness für das Blatt unter Freunde: Stand am Tag der Fahrt, spätere Fahrten zählen nicht, und weder Watt noch Puls selbst stehen darin
assert.deepEqual(JSON.parse(JSON.stringify(fitness(225, l.at(-1).t))), { urteil: 'gleich', n: 16, wochen: 7, d: 0, lage: 'normal', heute: 0 });
assert.deepEqual([fitness(225, l[2].t).urteil, fitness(225, l[2].t).n, fitness(225, l[2].t).lage, fitness(225, 12345)], ['warten', 3, null, null]);
assert.equal(vergleich(225, heute).lage, 'normal'); assert.equal(vergleich(225, { ...heute, hf: 142 }).lage, 'hoch'); assert.equal(vergleich(225, { ...heute, hf: 118 }).lage, 'tief');
assert.equal(vergleich(225, l[2]).lage, undefined); const eng = vergleich(225, heute), weit = vergleich(225, l[3]); assert.ok(eng.bis - eng.von < weit.bis - weit.von);
console.log(`Form in Ordnung: Fehlalarm "besser" in einem halben Jahr ${Math.round(falsch * 100)} %, in 12 Wochen erkannt: 5 Schläge je 8 Wochen ${Math.round(fuenf * 100)} %, 8 Schläge ${Math.round(acht * 100)} %; üblicher Bereich ± ${((weit.bis - weit.von) / 2).toFixed(1)} auf ± ${((eng.bis - eng.von) / 2).toFixed(1)} Schläge`);
