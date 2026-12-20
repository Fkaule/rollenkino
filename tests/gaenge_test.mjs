// Virtuelle Gänge und Tasten der Zwift-Controller
import assert from 'node:assert';
import { GAENGE, gangWatt, gangFuer, gangSteigung, uebersetzung, tasten, gesperrt, ECHT } from '../js/gaenge.js';

// Der Trainer verlangt im echten Gang dieselbe Leistung wie die Straße im virtuellen (solange die Steigung nicht anschlägt)
for (const kad of [60, 85, 110]) for (const echt of [2.2, ECHT, 3.5]) for (let n = 1; n <= GAENGE.length; n++) {
  const g = gangSteigung(n, kad, 84, echt), v = kad / 60 * echt * 2.1;
  if (g > -5 && g < 16) assert(Math.abs((84 * 9.81 * (g / 100 + 0.004) + 0.255 * v * v) * v - gangWatt(n, kad, 84)) < 0.5);
  if (n > 1) assert(gangWatt(n, kad, 84) > gangWatt(n - 1, kad, 84) && g >= gangSteigung(n - 1, kad, 84, echt), 'höherer Gang, mehr Widerstand');
}
for (const w of [100, 180, 250, 400]) { const n = gangFuer(w, 85, 84); console.log(`${w} W bei 85 U/min: Gang ${n} (${Math.round(gangWatt(n, 85, 84))} W, Steigung ${gangSteigung(n, 85, 84).toFixed(1)} %)`); }
assert.equal(Math.round(uebersetzung(90 / 60 * 2.5 * 2.1 * 3.6, 90) * 100), 250);
assert.equal(uebersetzung(30, 0), null);

// Tasten: 0 = gedrückt
const t = (hex, click) => tasten(Uint8Array.from(hex.split(' ').map(x => parseInt(x, 16))), click);
const aus = { plus: false, minus: false }, plus = { plus: true, minus: false }, minus = { plus: false, minus: true };
assert.deepEqual(t('37 08 00 10 01'), plus); assert.deepEqual(t('37 08 01 10 00'), minus); assert.deepEqual(t('37 08 01 10 01'), aus);          // Click
assert.deepEqual(t('07 08 00 10 01 18 01 20 01 28 01 30 00 38 01 40 00 48 00'), plus);                                                         // Play rechts, Seitentaste
assert.deepEqual(t('07 08 01 10 01 18 01 20 01 28 01 30 00 38 01 40 00 48 00'), minus);                                                        // Play links
assert.deepEqual(t('07 08 00 10 00 18 01 20 01 28 01 30 01 38 01 40 c7 01 48 00'), aus);                                                       // andere Taste und Paddel
const bits = m => { let x = 0xffffffff - m, h = '23 08'; while (x > 127) { h += ' ' + (x % 128 + 128).toString(16); x = Math.floor(x / 128); } return h + ' ' + x.toString(16); };
assert.equal(bits(0), '23 08 ff ff ff ff f');
assert.deepEqual(t(bits(0), true), aus); assert.deepEqual(t(bits(0x1000), true), plus); assert.deepEqual(t(bits(0x100), true), minus);          // Click v2
assert.deepEqual(t(bits(0x20), true), minus); assert.deepEqual(t(bits(0x20), false), aus);                                                     // B schaltet nur am Click
assert.equal(t('15'), null); assert.equal(t('19 10 64'), null); assert.equal(t('23 08 ff'), null);
const zustand = (n, ...wert) => Uint8Array.of(0xff, 5, 0, 0xea, 5, 17 + wert.length, 10, 12, ...'ABCDEF123456'.split('').map(c => c.charCodeAt(0)), 16, n, 24, ...wert);
assert(!gesperrt(zustand(0, 15)) && gesperrt(zustand(1, 0x84, 7)) && !gesperrt(zustand(1, 15).slice(0, 12)) && !gesperrt(Uint8Array.of(0x15)));   // linker Teil des Click v2: erst frei, dann gesperrt
console.log('Gänge und Zwift-Tasten: alles in Ordnung');
