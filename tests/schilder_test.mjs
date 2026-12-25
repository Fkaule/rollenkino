// Schilder über den Trainings auf der Startseite: passen sie zu den Abschnitten und zum Text des Trainings?
import assert from 'node:assert';
import { TRAININGS, schilder } from '../js/trainings.js';

const namen = id => schilder(TRAININGS.find(w => w.id === id)).map(s => s.name);
assert.deepEqual(namen('vo262'), ['6 mal 2 min']);
assert.deepEqual(namen('fuenfzehn'), ['47 mal 15 s'], 'gleich lange Pausen: ein Satz');
assert.deepEqual(namen('ronnestad12'), ['5 Sätze mit 12 mal 30 s'], 'längere Pausen trennen Sätze');
assert.deepEqual(namen('pyramide'), ['1 min', '2 min', '3 min', '4 min', '3 min', '2 min', '1 min']);
assert.deepEqual(namen('vierwerte'), ['2 mal 5 s', '5 min', '20 min', '1 min']);

for (const w of TRAININGS) {
  const l = schilder(w), text = l.map(s => s.name).join(', ');
  assert.equal(l.reduce((n, s) => n + s.mal, 0), w.laeufe.length, `${w.id}: ${text} zählt nicht alle Intervalle`);   // auch, wenn die Sätze einmal ungleich lang wären
  assert(l.every((s, k) => s.t < s.ende && s.t >= (l[k - 1]?.ende ?? 0) && s.ende <= w.D), w.id + ': Schilder der Reihe nach, im Training');
  const steht = /\d+ Sätze mit \d+ mal [\d:]+ (s|min)|\d+ mal \d+ (s|min)/.exec(w.text)?.[0];   // was im Text steht, muss auch das Schild sagen
  if (steht && !/Blöcke/.test(w.text)) assert.equal(l[0].name, steht, `${w.id}: Text und Schild`);
}
console.log('Schilder: in Ordnung');
