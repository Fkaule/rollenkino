// Prüft, was eine Fahrt für das Blatt unter Freunde mitbringt: Belastung und Verlauf
import assert from 'node:assert/strict';
import { kennzahlen } from '../js/fit.js';
import { kurve } from '../js/fahrtblatt.js';
import { TRAININGS, BEREICHE, bereich, segBei } from '../js/trainings.js';

// Belastung: 1 h an der FTP sind 100 Punkte, bei gleichem Mittel zählen Spitzen mehr
const fahrt = watt => Array.from({ length: 3600 }, (_, t) => ({ t, w: watt(t), v: 0, dist: 0 })), last = watt => kennzahlen(fahrt(watt), 200).belastung;
assert.equal(Math.round(last(() => 200)), 100); assert.equal(Math.round(last(() => 100)), 25);
assert.ok(last(t => t % 600 < 300 ? 250 : 50) > last(() => 150) * 1.5, 'Spitzen zählen mehr als dieselbe Arbeit am Stück');
assert.equal(kennzahlen(fahrt(() => 200), 0).belastung, null);

// Verlauf: höchstens 400 Werte, und solange die Vorgabe gefahren wird, springt der Bereich nicht an den Grenzen (hier 75, 88 und 105 %)
let saat = 3; const r = () => (saat = saat * 16807 % 2147483647) / 2147483647 - 0.5, FTP = 200;
const stufen = [75, 88, 105, 50], plan = t => stufen[Math.floor(t / 300) % 4], bei = t => bereich(plan(t));
const erg = Array.from({ length: 4000 }, (_, t) => { const soll = FTP * plan(t) / 100, vorher = FTP * plan(Math.max(0, t - 4)) / 100; return { w: Math.round((soll + vorher) / 2 * (1 + 0.1 * r())), soll, hf: t > 3000 ? null : 140.4 }; });
const k = kurve(erg, FTP);
assert.ok(k.s === 10 && k.w.length === 400 && k.h.length === 400 && k.z.length === 400);
assert.ok([...k.z].every((z, i) => +z === bei(i * 10 + 5)), 'Bereich folgt der Vorgabe');
assert.deepEqual([k.h[0], k.h[399], k.w.every(Number.isInteger)], [140, 0, true], 'ohne Gurt steht 0');
assert.ok(Math.abs(k.w.reduce((s, w) => s + w, 0) / 400 - erg.reduce((s, p) => s + p.w, 0) / 4000) < 0.6, 'das Mittel bleibt');
// mit voller Kraft oder eigenem Gang zählt, was gefahren wurde
assert.ok([...kurve(erg.map(p => ({ ...p, w: 240 })), FTP).z].every(z => z === '4'));
assert.ok([...kurve(erg.map(p => ({ ...p, w: 0 })), FTP).z].every(z => z === '0'));
assert.equal(kurve(erg.slice(0, 31), FTP).w.length, 31);
assert.match(kurve(erg.map((p, t) => ({ w: t < 900 ? 0 : 210, hf: 130 })), FTP).z, /^0{90}[03]{6}3{304}$/, 'ohne Vorgabe und im Stillstand gibt es trotzdem je Wert genau einen Bereich');

// Alle Trainings: die Zeit je Bereich ist die des Plans
for (const w of TRAININGS) {
  const k = kurve(Array.from({ length: w.D }, (_, t) => { const soll = FTP * segBei(w, t).pct / 100; return { w: Math.round(soll), soll, hf: 130 }; }), FTP);
  const soll = BEREICHE.map((_, b) => Array.from({ length: w.D }, (_, t) => bereich(segBei(w, t).pct)).filter(x => x === b).length);
  assert.ok(k.w.length <= 400); assert.deepEqual(k.b, soll, w.id);
}
console.log('Blatt in Ordnung');
