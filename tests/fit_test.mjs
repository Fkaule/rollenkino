// Prüft den FIT-Export mit Garmins eigenem Leser: Datei gültig, Prüfsumme stimmt, Werte kommen wieder heraus.
import assert from 'node:assert/strict';
import { Decoder, Stream } from '@garmin/fitsdk';
import { fitDatei } from '../js/fit.js';
import { TRAININGS, LAENGEN, segBei } from '../js/trainings.js';

for (const w of TRAININGS) console.log(String(Math.round(w.D / 60)).padStart(3), 'min  Stufe', w.stufe, ' Intervalle', String(w.laeufe.length).padStart(2), ' ', w.name);
assert.ok(TRAININGS.every(w => w.D >= 30 * 60 && w.D <= 120 * 60), 'alle Trainings dauern 30 bis 120 min');
assert.equal(new Set(TRAININGS.map(w => w.id)).size, TRAININGS.length, 'jede Kennung nur einmal');
assert.ok(TRAININGS.every(w => !w.nach || w.quelle), 'jede genannte Quelle gibt es');
assert.ok(TRAININGS.every(w => LAENGEN.filter(([, von, bis]) => w.D > von * 60 && w.D <= bis * 60).length === 1), 'jedes Training liegt in genau einer Länge');

// eine Fahrt nach Plan: Schwelle 4 mal 5 bei FTP 200, mit einer Pause von 40 s mittendrin
const w = TRAININGS.find(x => x.id === 'schwelle'), ftp = 200, start = 1797350400;
const punkte = [], grenzen = [];
let dist = 0, segK = 0;
for (let s = 0; s < w.D; s++) {
  const z = segBei(w, s + 0.5);
  if (z.k !== segK) { segK = z.k; grenzen.push(punkte.length); }
  dist += 8;
  punkte.push({ t: start + s + (s >= 600 ? 40 : 0), w: Math.round(ftp * z.pct / 100), hf: 120 + z.pct / 4, kad: s % 50 ? 88 : null, v: 8, dist });
}
const bytes = fitDatei(punkte, grenzen, ftp);
const stream = Stream.fromByteArray(Array.from(bytes));
assert.ok(Decoder.isFIT(stream), 'ist eine FIT-Datei');
const decoder = new Decoder(stream);
assert.ok(decoder.checkIntegrity(), 'Prüfsummen stimmen');
const { messages: m, errors } = decoder.read();
assert.deepEqual(errors, []);

const sitzung = m.sessionMesgs[0];
assert.equal(m.fileIdMesgs[0].type, 'activity');
assert.equal(m.recordMesgs.length, w.D);
assert.equal(m.lapMesgs.length, w.seg.length);
assert.equal(sitzung.sport, 'cycling');
assert.equal(sitzung.subSport, 'virtualActivity');
assert.equal(sitzung.totalTimerTime, w.D);
assert.equal(sitzung.totalElapsedTime, w.D + 40);
assert.equal(sitzung.numLaps, w.seg.length);
assert.equal(sitzung.thresholdPower, ftp);
assert.equal(sitzung.maxPower, 200);
assert.equal(m.recordMesgs[700].power, punkte[700].w);
assert.equal(m.recordMesgs[700].heartRate, Math.round(punkte[700].hf));
assert.equal(m.recordMesgs[700].timestamp.getTime() / 1000, punkte[700].t);
assert.equal(m.recordMesgs[50].cadence, undefined, 'fehlende Trittfrequenz bleibt leer');
const erstes = m.lapMesgs[w.seg.findIndex(s => s.art === 'i')];
assert.equal(erstes.avgPower, 200);
assert.equal(erstes.totalTimerTime, 300);
assert.ok(Math.abs(sitzung.totalDistance - w.D * 8) < 1);
// Zweimal „Abschnitt“ in derselben Sekunde: dazwischen liegt kein Punkt, also auch keine Runde
const doppelt = new Decoder(Stream.fromByteArray(Array.from(fitDatei(punkte, [grenzen[0], grenzen[0], ...grenzen], ftp)))).read();
assert.deepEqual([doppelt.errors.length, doppelt.messages.lapMesgs.length, doppelt.messages.recordMesgs.length], [0, w.seg.length, w.D], 'doppelte Grenzen zählen einmal');
console.log('\nFIT in Ordnung:', bytes.length, 'Bytes,', m.recordMesgs.length, 'Punkte,', m.lapMesgs.length, 'Runden');
console.log('Sitzung:', { avgPower: sitzung.avgPower, normalizedPower: sitzung.normalizedPower, tss: sitzung.trainingStressScore, if: sitzung.intensityFactor, kcal: sitzung.totalCalories, km: sitzung.totalDistance / 1000 });
