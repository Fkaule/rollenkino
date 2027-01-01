// Pulsvorhersage: die Zeiten ohne Video, die schon zu Beginn im Bild stehen, sind die, in denen es dann wirklich ausgeht
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null };
const { modell, zustand, schritt, voraus, ueber, ohneVideo, lernen, verlauf } = await import('../js/puls.js'), { TRAININGS, segBei } = await import('../js/trainings.js');

assert.deepEqual(ueber([1, 5, 5, 1, 5], 10, 5), [{ t: 11, ende: 13 }, { t: 14, ende: 15 }]);

// Lohnt sich nicht: unter 1 min. Pendelt: Lücken bis 1 min überbrücken. Läuft schon: bleibt bis unter Grenze − 3
const puls = (...teile) => teile.flatMap(([s, q]) => Array(s).fill(q));
assert.deepEqual(ohneVideo(puls([100, 140], [50, 170], [100, 140]), 0, 165, 10), []);
assert.deepEqual(ohneVideo(puls([100, 140], [70, 170], [50, 140], [20, 163], [100, 140]), 0, 165, 10), [{ t: 90, ende: 240 }]);
assert.deepEqual(ohneVideo(puls([100, 140], [70, 170], [70, 140], [20, 170], [100, 140]), 0, 165, 10), [{ t: 90, ende: 170 }]);
assert.deepEqual(ohneVideo(puls([30, 163], [100, 140]), 500, 165, 10, { t: 400, ende: 600 }), [{ t: 400, ende: 530 }]);
assert.deepEqual(ohneVideo(puls([100, 140]), 500, 165, 10, { t: 400, ende: 600 }), []);

let phasen = 0;
for (const w of TRAININGS) for (const grenze of [150, 160, 170]) {
  const m = modell(200), z = zustand(), watt = t => 2 * segBei(w, t).pct, erwartet = voraus(m, z, watt, 0, w.D);
  assert.deepEqual(z, zustand(), 'die Vorhersage ändert den Zustand nicht');
  const soll = new Uint8Array(w.D), ist = new Uint8Array(w.D); let laeuft = null;
  for (const f of ohneVideo(erwartet, 0, grenze, 10)) { soll.fill(1, f.t, f.ende); phasen++; }
  for (let t = 0; t < w.D; t++) {                    // so läuft es in der Fahrt: jede Sekunde neu gerechnet
    laeuft = ohneVideo(voraus(m, z, watt, t, w.D), t, grenze, 10, laeuft).find(f => f.t <= t) || null; ist[t] = laeuft ? 1 : 0;
    schritt(m, z, watt(t));
  }
  assert.deepEqual(ist, soll, `${w.id} bei Grenze ${grenze}`);
}
assert.ok(phasen > 100);
// Dieselbe Fahrt noch einmal gespeichert, weil sie nach einem Absturz wieder angeboten wurde: Das Modell merkt sie sich einmal
const ablage = {}; globalThis.localStorage = { getItem: k => ablage[k] ?? null, setItem: (k, wert) => { ablage[k] = wert; } };
let x = 0; const fahrt = Array.from({ length: 1800 }, (_, t) => { const w = t % 600 < 300 ? 220 : 120; x += (w - x) / 50; return { w, hf: 95 + 0.3 * x }; });
assert.ok(lernen(fahrt, 1e12)); lernen(fahrt, 1e12); assert.equal(verlauf().length, 1); lernen(fahrt, 2e12); assert.equal(verlauf().length, 2);
console.log(`Puls in Ordnung: ${TRAININGS.length} Trainings, das Video geht zur angezeigten Zeit aus und wieder an`);
