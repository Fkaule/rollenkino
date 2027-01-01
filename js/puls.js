// Pulsmodell: Pulskinetik als lineares System erster Ordnung mit zwei Anteilen, angetrieben von der Leistung P(t).
//
//   dx1/dt = (P − x1) / τ        schneller Anteil: der Puls folgt einem Leistungswechsel (beim Abfall langsamer, τ_ab = 1,5 τ)
//   dx2/dt = (P − x2) / τ_lang   langsamer Anteil: der Puls steigt in langen Blöcken weiter (kardiovaskuläre Drift)
//   Puls   = a + b1 · x1 + b2 · x2 + k
//
//   a        Grundpuls ohne Leistung (Schläge/min)
//   b1, b2   Pulsanstieg je Watt der beiden Anteile; b1 + b2 = Anstieg im Dauerzustand
//   τ, τ_lang  Zeitkonstanten in s
//   k        Korrektur aus dem gemessenen Puls, über 10 s gemittelt (Tagesform, Wärme, Kaffee)
//
// Nach jeder Fahrt passt der Browser a, b1, b2, τ und τ_lang an Puls und Leistung an (kleinste Quadrate, τ über ein Raster)
// und hängt die Werte an den Verlauf. Das Modell sagt voraus, wann das Video ausgeht. Ob die Form besser wird, misst form.js.
// Der Verlauf bleibt im Browser.
const T_KORR = 10, AB = 1.5, MERKEN = 100;
const RASTER = [30, 45, 60, 80, 100].flatMap(t => [300, 600, 900].map(l => [t, l]));
const SCHLUESSEL = 'rk-pulsverlauf';

export const verlauf = () => { try { return JSON.parse(localStorage.getItem(SCHLUESSEL)) || []; } catch { return []; } };

// Modell für die Vorhersage: die letzten Fahrten gemittelt, die jüngste zählt am meisten (Gewicht halbiert sich je Fahrt).
// Ohne eigene Fahrten: Dauerpuls an der FTP etwa 175, ohne Leistung 95
export function modell(ftp) {
  const v = verlauf().slice(-5);
  if (!v.length) return { a: 95, b1: 62 / ftp, b2: 18 / ftp, tau: 60, tauLang: 600, fahrten: 0 };
  let g = 0; const m = { a: 0, b1: 0, b2: 0, tau: 0, tauLang: 0 };
  v.forEach((e, i) => { const w = 0.5 ** (v.length - 1 - i); g += w; for (const k in m) m[k] += w * e[k]; });
  for (const k in m) m[k] /= g;
  return { ...m, fahrten: verlauf().length };
}

export const zustand = () => ({ x1: 0, x2: 0, k: 0 });
export function schritt(m, z, p) { z.x1 += (p - z.x1) / (p > z.x1 ? m.tau : m.tau * AB); z.x2 += (p - z.x2) / m.tauLang; }   // ein Schritt = 1 s
export const puls = (m, z) => m.a + m.b1 * z.x1 + m.b2 * z.x2 + z.k;
export function messen(m, z, hf) { if (hf) z.k += (hf - puls(m, z)) / T_KORR; }   // nach schritt(), einmal je Sekunde

// Erwarteter Puls je Sekunde, von t0 bis t1 vorausgerechnet; leistung(t) ist die geplante Leistung in Watt
export function voraus(m, z0, leistung, t0, t1) {
  const z = { ...z0 }, p = [];
  for (let t = t0; t < t1; t++) { schritt(m, z, leistung(t)); p.push(puls(m, z)); }
  return p;
}

// Abschnitte über der Grenze. p: Puls je Sekunde ab t0
export function ueber(p, t0, grenze) {
  const liste = [];
  let start = null;
  p.forEach((q, i) => {
    if (q >= grenze && start === null) start = t0 + i;
    if (q < grenze && start !== null) { liste.push({ t: start, ende: t0 + i }); start = null; }
  });
  if (start !== null) liste.push({ t: start, ende: t0 + p.length });
  return liste;
}

// Zeiten ohne Video wegen des Pulses. Es geht nur aus, wenn sich das lohnt: der Puls bleibt voraussichtlich mindestens MIN über der Grenze.
// Dann aus wie vor einem Intervall, vorlauf Sekunden vorher. laeuft: die Phase, in der es schon aus ist; sie bleibt, solange er bald wieder darüber ist.
const MIN = 60, LUECKE = 60;                // s; kürzere Lücken überbrücken
const RAND = 1, HYST = 3;                   // aus erst ab Grenze + 1, wieder an erst unter Grenze − 3: sonst flackert es, wenn der Puls an der Grenze pendelt
export function ohneVideo(p, t0, grenze, vorlauf, laeuft) {
  const hoch = ueber(p, t0, grenze + RAND).filter(l => l.ende - l.t >= MIN), liste = laeuft ? [{ t: laeuft.t, ende: t0 }] : [];
  for (const l of ueber(p, t0, grenze - HYST)) {
    const f = liste[liste.length - 1], h = hoch.find(h => h.t >= l.t && h.t < l.ende);
    if (f && l.t - f.ende <= LUECKE) f.ende = l.ende; else if (h) liste.push({ t: Math.max(t0, h.t - vorlauf), ende: l.ende });
  }
  return liste.filter(f => f.ende > t0);
}

// Nach der Fahrt: Modell an Puls und Leistung anpassen und an den Verlauf hängen.
// punkte: je Sekunde { w, hf }. Nur mit genug Puls und wechselnder Leistung, sonst null.
export function lernen(punkte, datum = Date.now()) {
  let best = null;
  for (const [tau, tauLang] of RASTER) {
    const m = { tau, tauLang }, z = zustand(), A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], r = [0, 0, 0];
    let n = 0, yy = 0, s = 0, s2 = 0;
    punkte.forEach((p, i) => {
      schritt(m, z, p.w || 0);
      if (i < 120 || !p.hf) return;            // am Anfang haben die Anteile noch keine Vorgeschichte
      const x = [1, z.x1, z.x2];
      for (let j = 0; j < 3; j++) { r[j] += x[j] * p.hf; for (let k = 0; k < 3; k++) A[j][k] += x[j] * x[k]; }
      n++; yy += p.hf * p.hf; s += p.w || 0; s2 += (p.w || 0) ** 2;
    });
    if (n < 900 || Math.sqrt(s2 / n - (s / n) ** 2) < 15) return null;
    const c = loesen(A, r);
    if (!c || c[1] < 0 || c[2] < 0 || c[1] + c[2] < 0.05 || c[1] + c[2] > 2) continue;
    // Quadratsumme der Abweichungen ohne zweiten Durchlauf: Σy² − 2 cᵀr + cᵀAc
    const sse = yy - 2 * c.reduce((q, ci, j) => q + ci * r[j], 0) + c.reduce((q, ci, j) => q + ci * c.reduce((u, ck, k) => u + A[j][k] * ck, 0), 0);
    const rmse = Math.sqrt(Math.max(0, sse) / n);
    if (!best || rmse < best.rmse) best = { datum, a: c[0], b1: c[1], b2: c[2], tau, tauLang, rmse, minuten: Math.round(n / 60) };
  }
  if (!best) return null;
  const v = verlauf().filter(x => x.datum !== datum); v.push(best);   // dieselbe Fahrt noch einmal gespeichert: zählt einmal
  localStorage.setItem(SCHLUESSEL, JSON.stringify(v.slice(-MERKEN)));
  return best;
}

// 3 × 3 Gleichungssystem nach Gauß mit Spaltenpivot
function loesen(A, r) {
  const M = A.map((z, i) => [...z, r[i]]);
  for (let i = 0; i < 3; i++) {
    const p = M.slice(i).reduce((b, z, k) => Math.abs(z[i]) > Math.abs(M[b][i]) ? i + k : b, i);
    [M[i], M[p]] = [M[p], M[i]];
    if (Math.abs(M[i][i]) < 1e-9) return null;
    for (let k = i + 1; k < 3; k++) { const f = M[k][i] / M[i][i]; for (let j = i; j < 4; j++) M[k][j] -= f * M[i][j]; }
  }
  const x = [0, 0, 0];
  for (let i = 2; i >= 0; i--) { let s = M[i][3]; for (let j = i + 1; j < 3; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; }
  return x;
}
