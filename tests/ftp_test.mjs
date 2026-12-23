// FTP-Tests: jede Auswertung an einer ausgedachten Fahrt mit bekanntem Ergebnis
import assert from 'node:assert';
import { auswerten } from '../js/test.js';
import { TRAININGS } from '../js/trainings.js';

// Fahrt durch ein Training, je Abschnitt mit fester Leistung (Watt je mess, sonst 100 W)
const fahrt = (id, watt, kuerzer = {}) => TRAININGS.find(w => w.id === id).seg.flatMap(s => Array.from({ length: s.d - (kuerzer[s.mess] || 0) }, () => ({ w: watt[s.mess] ?? 100, ...(s.mess && { m: s.mess }) })));

// 3 min 320 W und 12 min 265 W: kritische Leistung (4 · 265 − 320) / 3 = 246,7 W, FTP 97 % davon
const t = auswerten(fahrt('kritisch', { 3: 320, 12: 265 }));
assert.equal(t.ftp, 239); assert.deepEqual(t.werte.map(x => x[1]), [320, 265, 247]);
assert.equal(auswerten(fahrt('kritisch', { 3: 320, 12: 265 }, { 12: 60 })), null, 'zu früh abgebrochen');
assert.equal(auswerten(fahrt('kritisch', { 3: 250, 12: 265 })), null, 'der kurze Teil war nicht mit voller Kraft');
assert.equal(auswerten(fahrt('test20', { 20: 200 })).ftp, 190);
assert.equal(auswerten(fahrt('test8', { '8a': 210, '8b': 190 })).ftp, 180);
assert.equal(auswerten(fahrt('vierwerte', { sprint: 700, 5: 260, 20: 200, 1: 380 })).ftp, 190);
assert.equal(auswerten(fahrt('sweetspot37', {})), null);

// Wer genau nach den Richtwerten fährt, landet wieder bei seiner FTP, und kein Test misst im Einfahren den Puls
for (const w of TRAININGS.filter(w => w.kat === 'Test')) {
  assert(!w.seg.some(s => s.mess === 'puls' || s.fest), w.name);
  if (w.id === 'rampe') continue;
  const ftp = auswerten(fahrt(w.id, Object.fromEntries(w.seg.filter(s => s.mess).map(s => [s.mess, 2 * s.a])))).ftp;
  assert(Math.abs(ftp - 200) <= 12, `${w.name}: ${ftp} statt 200 W`);
}
console.log('FTP-Tests in Ordnung');
