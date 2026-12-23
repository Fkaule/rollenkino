// FTP-Tests: jede Auswertung an einer ausgedachten Fahrt mit bekanntem Ergebnis
import assert from 'node:assert';
import { auswerten } from '../js/test.js';
import { TRAININGS } from '../js/trainings.js';

// Fahrt durch ein Training, je Abschnitt mit fester Leistung (Watt je mess, sonst 100 W)
const fahrt = (id, watt, kuerzer = {}) => TRAININGS.find(w => w.id === id).seg.flatMap(s => Array.from({ length: s.d - (kuerzer[s.mess] || 0) }, () => ({ w: watt[s.mess] ?? 100, ...(s.mess && { m: s.mess }) })));

// Das Rechenbeispiel von GCN auf Deutsch (youtu.be/t6RgQnn0E6s): 1 min 583 W und 12 min 335 W ergeben 306 W
const t = auswerten(fahrt('rpo', { 1: 583, 12: 335 }));
assert.equal(t.ftp, 306); assert.deepEqual(t.werte.map(x => x[1]), [583, 335, 306]);
assert.equal(auswerten(fahrt('rpo', { 1: 583, 12: 335 }, { 12: 60 })), null, 'zu früh abgebrochen');
assert.equal(auswerten(fahrt('rpo', { 1: 583, 12: 335 }, { 12: 720 })), null, 'nach der Minute aufgehört');
assert.equal(auswerten(fahrt('rpo', { 1: 320, 12: 335 })), null, 'die Minute war nicht mit voller Kraft');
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
