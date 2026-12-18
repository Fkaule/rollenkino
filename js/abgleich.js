// Der gemerkte Stand eines Nutzers und wie zwei Stände zusammenkommen. Browser und Server (konto/server.js) benutzen dieselben Regeln.
// { vergessen, videos: { id: 'x' | Sekunde }, stellen: { quelle: { id, zeit, titel, am, auswahl } }, bewertungen: { training: [{ datum, sterne, am }] },
//   filme: { id: { sterne (0 = nur gesehen), am, titel, von, sek } } (Radfilme, Freunde sehen sie als Tipp), app: { …, am },
//   form: { an, am, fahrten } (Messungen für die Analyse, siehe form.js; nur im eigenen Konto und nur mit Erlaubnis, sonst an: false und leer) }

const zahl = (w, von, bis) => Number.isFinite(w) && w >= von && w <= bis;
const text = (w, laenge) => typeof w === 'string' ? w.slice(0, laenge) : '';

// Lässt nur durch, was die App selbst schreibt
export function saeubern(s) {
  const o = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  s = o(s);
  const videos = {}, stellen = {}, bewertungen = {}, filme = {}, a = o(s.app);
  for (const [id, w] of Object.entries(o(s.videos))) if (/^[\w-]{11}$/.test(id) && (w === 'x' || zahl(w, 0, 1e6))) videos[id] = w;
  for (const [q, w] of Object.entries(o(s.stellen))) if (/^[\w-]{11,64}$/.test(q) && zahl(w?.zeit, 0, 1e6) && zahl(w.am, 0, 1e14)) stellen[q] = { id: /^[\w-]{11}$/.test(w.id) ? w.id : '', zeit: w.zeit, titel: text(w.titel, 200), am: w.am, ...(Array.isArray(w.auswahl) && { auswahl: w.auswahl.filter(v => /^[\w-]{11}$/.test(v)).slice(0, 200) }) };
  for (const [id, liste] of Object.entries(o(s.bewertungen))) if (/^[a-z0-9-]{1,40}$/i.test(id) && Array.isArray(liste)) {
    bewertungen[id] = liste.slice(-200).filter(b => /^\d{4}-\d\d-\d\d$/.test(b?.datum) && [1, 2, 3, 4, 5].includes(b.sterne)).map(b => ({ datum: b.datum, sterne: b.sterne, ...(zahl(b.am, 1, 1e14) && { am: b.am }) }));
  }
  for (const [id, f] of Object.entries(o(s.filme)).slice(-500)) if (/^[\w-]{11}$/.test(id) && [0, 1, 2, 3, 4, 5].includes(f?.sterne) && zahl(f.am, 1, 1e14))
    filme[id] = { sterne: f.sterne, am: f.am, titel: text(f.titel, 200), von: text(f.von, 100), sek: zahl(f.sek, 0, 36000) ? Math.round(f.sek) : 0 };
  // FTP, Gewicht und Pulsgrenze nur im eigenen Konto (Wunsch Felix 17.12.2026), Freunde bekommen sie nie; die Intensität bleibt im Browser
  const app = s.app ? { am: zahl(a.am, 0, 1e14) ? a.am : 0, quelle: text(a.quelle, 300), spotify: text(a.spotify, 300), videoAus: zahl(a.videoAus, 0, 500) ? a.videoAus : 106, pauseMin: zahl(a.pauseMin, 0, 3600) ? a.pauseMin : 90, erg: a.erg !== false, videoImmer: a.videoImmer === true,
    ...(zahl(a.ftp, 50, 600) && { ftp: Math.round(a.ftp) }), ...(zahl(a.gewicht, 30, 200) && { gewicht: Math.round(a.gewicht * 10) / 10 }), ...(zahl(a.grenze, 90, 230) && { grenze: Math.round(a.grenze) }) } : null;
  const f = o(s.form), an = f.an === true, zehntel = x => Math.round(x * 10) / 10;
  const form = { am: zahl(f.am, 0, 1e14) ? f.am : 0, an, fahrten: !an || !Array.isArray(f.fahrten) ? [] : f.fahrten.slice(-300).filter(x => zahl(x?.t, 1e9, 1e10) && zahl(x.d, 0, 1e5)).map(x => ({ t: Math.round(x.t), d: Math.round(x.d),
    ...(zahl(x.hf, 40, 230) && zahl(x.w, 20, 800) && zahl(x.z, 20, 800) && { z: Math.round(x.z), w: zehntel(x.w), hf: zehntel(x.hf), ...(zahl(x.kad, 20, 200) && { kad: Math.round(x.kad) }) }),
    ...(zahl(x.st, 0.05, 2) && { st: Math.round(x.st * 1000) / 1000 }), ...(Array.isArray(x.test) && zahl(x.test[1], 50, 600) && { test: [text(x.test[0], 40), Math.round(x.test[1])] }) })) };
  return { vergessen: zahl(s.vergessen, 0, 1e14) ? s.vergessen : 0, videos, stellen, bewertungen, filme, app, form };
}

// a: was schon da war, b: was dazukommt
export function zusammen(a, b) {
  const vergessen = Math.max(a.vergessen || 0, b.vergessen || 0), videos = {}, stellen = {}, bewertungen = {}, filme = {};
  for (const s of [a, b]) {
    for (const [id, liste] of Object.entries(s.bewertungen || {})) {          // je Fahrt eine Bewertung, die spätere Seite gewinnt
      const m = new Map((bewertungen[id] || []).map(x => [x.am || x.datum, x]));
      for (const x of liste) m.set(x.am || x.datum, x);
      bewertungen[id] = [...m.values()].sort((x, y) => (x.am || Date.parse(x.datum)) - (y.am || Date.parse(y.datum)));
    }
    for (const [id, f] of Object.entries(s.filme || {})) if (!filme[id] || f.am >= filme[id].am) filme[id] = f;   // gilt auch nach „Gesehene vergessen“, der Tipp bleibt
    if ((s.vergessen || 0) < vergessen) continue;                            // die andere Seite hat „Gesehene vergessen“ nach diesem Stand gedrückt
    for (const [id, w] of Object.entries(s.videos || {})) videos[id] = w === 'x' || videos[id] === 'x' ? 'x' : Math.max(w, videos[id] || 0);
    for (const [q, w] of Object.entries(s.stellen || {})) if (!stellen[q] || w.am >= stellen[q].am) stellen[q] = w;
  }
  const neueste = Object.entries(stellen).sort((x, y) => y[1].am - x[1].am).slice(0, 30);
  const app = !a.app ? b.app : !b.app || b.app.am <= a.app.am ? a.app : b.app;
  // Messungen: der jüngere Klick auf „merken“ oder „löschen“ gilt. Nach dem Löschen bleibt auf dem Server keine zurück
  const [fa, fb] = [a, b].map(s => s.form || { am: 0, an: false, fahrten: [] }), { am, an } = fb.am >= fa.am ? fb : fa;
  const form = { am, an, fahrten: an ? [...new Map([...fa.fahrten, ...fb.fahrten].map(x => [x.t, x])).values()].sort((x, y) => x.t - y.t).slice(-300) : [] };
  return { vergessen, videos, stellen: Object.fromEntries(neueste), bewertungen, filme, app: app || null, form };
}
