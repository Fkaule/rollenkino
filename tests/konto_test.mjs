// Prüft Konto, Abgleich, Freunde, Mitteilungen und Strava gegen nachgestellte Dienste
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { starten, strava, mitteilungen } from './nachgestellt.mjs';
import { zusammen, saeubern } from '../js/abgleich.js';
import { TRAININGS } from '../js/trainings.js';

// ---------- Regeln des Abgleichs ----------
const V = 'aaaaaaaaaaa', X = 'bbbbbbbbbbb';
let z = zusammen({ videos: { [V]: 100, [X]: 'x' } }, { videos: { [V]: 50, [X]: 10 } });
assert.deepEqual(z.videos, { [V]: 100, [X]: 'x' }, 'weiter gesehen gewinnt, gesehen bleibt gesehen');
z = zusammen({ vergessen: 5, videos: {} }, { vergessen: 0, videos: { [V]: 'x' }, stellen: { [V]: { am: 1 } } });
assert.deepEqual([z.videos, z.stellen], [{}, {}], 'Vergessen gilt auch für das andere Gerät');
assert.equal(zusammen({ stellen: { liste: { id: V, am: 2 } } }, { stellen: { liste: { id: X, am: 1 } } }).stellen.liste.id, V, 'die jüngste Stelle gewinnt');
z = zusammen({ bewertungen: { a: [{ datum: '2026-12-01', sterne: 3, am: 1796083200000 }, { datum: '2026-11-01', sterne: 2 }] } }, { bewertungen: { a: [{ datum: '2026-12-01', sterne: 5, am: 1796083200000 }] } });
assert.deepEqual(z.bewertungen.a.map(b => b.sterne), [2, 5], 'geänderte Bewertung ersetzt die alte');
assert.equal(zusammen({ app: { am: 3, erg: true } }, { app: { am: 0, erg: false } }).app.erg, true, 'ein frisches Gerät überschreibt keine Einstellungen');
const s = saeubern(JSON.parse(`{"videos":{"__proto__":{"x":1},"${V}":"<b>","${X}":12},"app":{"am":1,"quelle":"q","ftp":250,"gewicht":70,"grenze":170},"stellen":[1],"bewertungen":{"a":[{"datum":"x","sterne":9}]}}`));
assert.deepEqual([s.videos, s.bewertungen, 'ftp' in s.app, 'gewicht' in s.app, 'grenze' in s.app], [{ [X]: 12 }, { a: [] }, true, true, true], 'nur Bekanntes; FTP, Gewicht und Pulsgrenze fürs eigene Konto');
assert.deepEqual(saeubern({ stellen: { PLabcdefghijkl: { id: V, zeit: 1, am: 1, auswahl: [X, '<b>', V] } } }).stellen.PLabcdefghijkl.auswahl, [X, V], 'ausgesuchte Videos bleiben in ihrer Reihenfolge');
assert.equal(({}).x, undefined);
for (const unsinn of [null, 5, 'x', [], { videos: null, app: 5 }]) zusammen(saeubern(unsinn), saeubern(unsinn));

// ---------- Server ----------
const { adresse, datei, ende } = await starten(8940); let geraete = 0;
try {
  const neu = () => {                        // ein Browser mit eigenen Cookies
    const k = {}, ip = `10.0.0.${++geraete}`, b = {
      async geh(url, o = {}) {
        const r = await fetch(new URL(url, adresse), { redirect: 'manual', ...o, headers: { 'fly-client-ip': ip, ...(url.startsWith('http') && !url.startsWith(adresse) ? {} : { cookie: Object.entries(k).map(x => x.join('=')).join('; ') }), ...o.headers } });
        for (const c of r.headers.getSetCookie()) { const [n, w] = c.split(';')[0].split(/=(.*)/); if (w) k[n] = w; else delete k[n]; }
        return r;
      },
      async kette(url) { let r = await b.geh(url); while (r.status === 302) { const ziel = r.headers.get('location'); if (ziel.startsWith('/#')) return ziel; r = await b.geh(ziel); } return r.status; },
      async ruf(weg, d = {}, herkunft = adresse) { const r = await b.geh('/api/' + weg, { method: 'POST', headers: { origin: herkunft }, body: d instanceof Uint8Array ? d : JSON.stringify(d) }); return { code: r.status, ...(await r.json()) }; },
      konto: async () => (await (await b.geh('/api/konto')).json()), k,
    };
    return b;
  };
  const felix = neu(), klaus = neu(), dritter = neu();
  assert.equal((await felix.konto()).ich, null);
  const inhalt = async (b, weg) => { const r = await b.geh(weg); return r.status === 200 ? (await r.text()).includes('id="tor"') ? 'Anmeldeseite' : 'Datei' : r.headers.get('location') || r.status; };
  assert.equal(await inhalt(felix, '/'), 'Anmeldeseite');
  for (const weg of ['/js/app.js', '/index.html', '/konto/tor.html', '/gibtsnicht', '/konto/server.js']) assert.equal(await inhalt(felix, weg), 'https://fkaule.github.io/rollenkino/', weg + ' nur mit Anmeldung');
  for (const weg of ['/datenschutz.html', '/css/style.css', '/tor.js', '/bilder/symbol.svg', '/manifest.webmanifest', '/bilder/icon-192.png', '/mitteilung.js', '/css/schrift/400.woff2', '/css/schrift/800.woff2']) assert.equal(await inhalt(felix, weg), 'Datei', weg);
  assert.equal((await felix.ruf('stand')).code, 401, 'ohne Anmeldung geht nichts');
  starten.sub = '111'; assert.equal(await felix.kette('/anmelden'), '/#angemeldet');
  assert.deepEqual([await inhalt(felix, '/'), await inhalt(felix, '/js/app.js'), await inhalt(felix, '/konto/server.js')], ['Datei', 'Datei', 404]);
  const gast = (await felix.ruf('einladung')).link.split('freund=')[1];
  starten.sub = '222'; assert.equal(await klaus.kette('/anmelden'), '/#nur-eingeladen', 'ohne Einladung kein neues Konto');
  assert.equal((await klaus.konto()).ich, null);
  assert.equal(await klaus.kette('/anmelden?freund=falsch'), '/#nur-eingeladen');
  assert.equal(await klaus.kette('/anmelden?freund=' + gast), '/#angemeldet');
  assert.equal(await neu().kette('/anmelden'), '/#angemeldet', 'mit Konto geht es ohne Link');
  const fremd = (await klaus.ruf('einladung')).link.split('freund=')[1];
  starten.sub = '333'; assert.equal(await dritter.kette('/anmelden?freund=' + fremd), '/#nur-eingeladen', 'nur der Gastgeber lädt neue Leute ein');
  assert.equal(await dritter.kette('/anmelden?freund=' + gast), '/#angemeldet');
  assert.deepEqual([(await felix.konto()).ich.gastgeber, (await klaus.konto()).ich.gastgeber], [true, false]);
  assert.equal(await neu().kette('/anmelden/zurueck?code=x&state=y'), '/#anmeldung-abgebrochen', 'fremde Antwort wird nicht angenommen');
  const a = neu(); await a.geh('/anmelden'); assert.equal(await a.kette('/anmelden/zurueck?code=x&state=falsch'), '/#anmeldung-abgebrochen');
  const ersteId = (await felix.konto()).ich.id;

  for (const h of ['https://boese.example', 'null', '']) assert.equal((await felix.ruf('ich', { name: 'X' }, h)).code, 403, 'fremde Herkunft');
  assert.equal((await felix.ruf('ich', { name: '  ' })).code, 400);
  assert.equal((await felix.ruf('ich', { name: 'Felix', werte: true })).code, 200);
  await klaus.ruf('ich', { name: '<b>Klaus</b>' });

  // Abgleich über zwei Geräte
  await felix.ruf('stand', { videos: { [V]: 300 }, stellen: { PLabcdefghijkl: { id: V, zeit: 300, titel: 'Film', am: 5 } }, app: { am: 5, quelle: 'PLabcdefghijkl', ftp: 250 } });
  const { seit } = await (await neu().geh('/api/ruhe')).json();
  assert.ok(Number.isInteger(seit) && seit < 5, 'deploy.sh sieht, dass gerade jemand aktiv war');
  const handy = neu(); starten.sub = '111'; await handy.kette('/anmelden');
  assert.equal((await handy.konto()).ich.id, ersteId, 'dasselbe Konto');
  const st = await handy.ruf('stand', { app: { am: 0, quelle: '' } });
  assert.deepEqual([st.videos[V], st.stellen.PLabcdefghijkl.zeit, st.app.quelle, st.app.ftp], [300, 300, 'PLabcdefghijkl', 250], 'FTP im eigenen Konto');
  assert.equal((await handy.ruf('stand', { app: { am: 6, ftp: 9999, gewicht: 'viel', grenze: 165 } })).app.ftp, undefined, 'Unsinn wird verworfen');

  // Messungen für die Analyse: nur mit Erlaubnis im Konto, beide Geräte zusammen, Löschen gilt für alle
  const M = (n, mehr) => ({ t: 1.8e9 + n * 86400, d: 2400, z: 180, w: 181.2, hf: 130 + n, kad: 88, st: 0.4, ...mehr }), form = async (b, f) => (await b.ruf('stand', { form: f })).form;
  assert.deepEqual(await form(felix, { am: 0, an: false, fahrten: [M(1)] }), { am: 0, an: false, fahrten: [] }, 'ohne Erlaubnis speichert der Server nichts');
  assert.deepEqual((await form(felix, { am: 10, an: true, fahrten: [M(1), M(3, { test: ['Rampentest', 210], gewicht: 75 }), M(4, { hf: 900 }), { t: 'x' }] })).fahrten, [M(1), M(3, { test: ['Rampentest', 210] }), { t: 1.8e9 + 4 * 86400, d: 2400, st: 0.4 }], 'nur gültige Werte');
  assert.deepEqual((await form(handy, { am: 0, an: false, fahrten: [] })).fahrten.length, 3, 'das andere Gerät bekommt sie');
  assert.deepEqual((await form(handy, { am: 10, an: true, fahrten: [M(2)] })).fahrten.map(x => x.hf), [131, 132, 133, undefined], 'nach Zeit sortiert');
  assert.deepEqual((await handy.ruf('stand', {})).form.fahrten.length, 4, 'ein alter Browser ohne Analyse löscht nichts');
  assert.deepEqual(await form(felix, { am: 20, an: false, fahrten: [] }), { am: 20, an: false, fahrten: [] });
  assert.deepEqual(await form(handy, { am: 10, an: true, fahrten: [M(2)] }), { am: 20, an: false, fahrten: [] }, 'nach dem Löschen bringt sie kein Gerät zurück');
  await form(felix, { am: 25, an: true, fahrten: [M(5)] });
  let rest; const langsam = new ReadableStream({ start(c) { const t = new TextEncoder().encode(JSON.stringify({ form: { am: 25, an: true, fahrten: [M(5)] } })); c.enqueue(t.slice(0, 20)); rest = () => { c.enqueue(t.slice(20)); c.close(); }; } });
  const spaet = handy.geh('/api/stand', { method: 'POST', duplex: 'half', headers: { origin: adresse }, body: langsam });
  await new Promise(w => setTimeout(w, 200)); await form(felix, { am: 27, an: false, fahrten: [] }); rest(); assert.equal((await spaet).status, 200);
  assert.deepEqual((await felix.ruf('stand', {})).form, { am: 27, an: false, fahrten: [] }, 'ein Abgleich, der schon unterwegs war, macht das Löschen nicht rückgängig');
  assert.equal((await form(felix, { am: 30, an: true, fahrten: [M(5)] })).fahrten.length, 1);

  // Fahrten und Freunde
  const kurve = { s: 7, w: [100, 180, 0], h: [98, 0, 140], z: '024', b: [900, 0, 600, 1200, 0] }, fitness = { urteil: 'besser', n: 12, wochen: 8, d: -4, lage: 'tief', heute: -5 };
  const zeit = Math.round(Date.now() / 1000) - 3600, fahrt = { zeit, trainings: ['sweetspot37'], dauer: 2700, intensitaet: 100, belastung: 51, watt: 180, np: 190, hf: 140, hfmax: 165, kurve, fitness };
  assert.equal((await felix.ruf('fahrt', fahrt)).code, 200);
  assert.equal((await klaus.ruf('fahrt', { ...fahrt, zeit: zeit + 60 })).code, 200);
  assert.equal((await felix.ruf('fahrt', { ...fahrt, trainings: ['gibtsnicht'] })).code, 400);
  await felix.ruf('fahrt', { ...fahrt, sterne: 4 });
  assert.equal((await klaus.konto()).ich.fahrten.length, 1, 'ohne Freundschaft sieht niemand etwas');
  const code = (await felix.ruf('einladung')).link.split('freund=')[1];
  assert.equal((await klaus.ruf('einladung/zeigen', { code })).name, 'Felix');
  assert.equal((await felix.ruf('einladung/annehmen', { code })).code, 400, 'nicht mit sich selbst');
  assert.equal((await klaus.ruf('einladung/annehmen', { code: 'falsch' })).code, 404);
  assert.equal((await klaus.ruf('einladung/annehmen', { code })).code, 200);
  let ich = (await klaus.konto()).ich;
  const f = ich.fahrten.find(x => x.name === 'Felix');
  assert.deepEqual([ich.freunde.length, f.watt, f.np, f.hf, f.hfmax, f.sterne, f.trainings], [1, 180, 190, 140, 165, 4, ['sweetspot37']], 'Freunde sehen Watt und Puls');
  const k = (await felix.konto()).ich.fahrten.find(x => x.name !== 'Felix');
  assert.deepEqual([k.watt, k.hf], [null, null], 'ohne Freigabe werden Watt und Puls nicht gespeichert');
  assert.equal((await dritter.konto()).ich.fahrten.length, 0);
  assert.equal((await dritter.konto()).ich.woche.length, 0, 'Wochenvergleich nur unter Freunden');
  await felix.ruf('stand', { videos: { [X]: 'x' }, filme: { [V]: { sterne: 5, am: 1, titel: 'Ein Film', von: 'Jemand', sek: 1500 }, [X]: { sterne: 9, am: 1 } } });
  assert.deepEqual((await klaus.konto()).ich.filmtipps, [{ id: V, wer: 'Felix', sterne: 5, am: 1, titel: 'Ein Film', von: 'Jemand', sek: 1500 }], 'Filmtipps: nur gültige Radfilme, keine Playlist');
  assert.equal((await dritter.konto()).ich.filmtipps.length, 0, 'Filmtipps nur unter Freunden');
  assert.ok(!/"(ftp|gewicht|grenze|form)"/.test(JSON.stringify(await klaus.konto())), 'FTP, Gewicht, Pulsgrenze und die Analyse sehen Freunde nie');
  const wk = (await klaus.konto()).ich.woche; assert.ok(wk.length >= 2 && wk.every(x => Object.keys(x).join() === 'nutzer,zeit,dauer,belastung'), 'Wochenvergleich: nur Zeit, Dauer und Belastung');

  // Belastung: gemessen, sonst aus dem Plan (Browser mit alter Fassung)
  const punkte = async (z, mehr) => { await klaus.ruf('fahrt', { ...fahrt, zeit: z, belastung: undefined, ...mehr }); return (await klaus.konto()).ich.fahrten.find(x => x.zeit === z).belastung; };
  assert.equal(f.belastung, 51); const ganz = await punkte(zeit - 60), halb = await punkte(zeit - 120, { dauer: 1200 }), mehr = await punkte(zeit - 180, { intensitaet: 110 });
  assert.ok(ganz > 35 && ganz < 50 && halb < ganz * 0.6 && mehr > ganz * 1.1 && mehr < ganz * 1.25, `aus dem Plan: ${ganz}, ${halb}, ${mehr}`);
  assert.equal(await punkte(zeit - 240, { belastung: 9999 }), ganz, 'Unsinn zählt nicht'); for (const n of [60, 120, 180, 240]) await klaus.ruf('fahrt/weg', { zeit: zeit - n });

  // Verlauf und Fitness: die alte Erlaubnis (werte: true) umfasst sie nicht, die neue (2) gilt ab der nächsten Fahrt. Nur Freunde sehen sie.
  const felixId = f.nutzer, blatt = async (b, z) => { const a = await b.ruf('fahrt/zeigen', { nutzer: felixId, zeit: z }); return a.code === 200 ? a.kurve : a.code; }, von = async (b, z) => (await b.konto()).ich.fahrten.find(x => x.zeit === z);
  assert.deepEqual([f.verlauf, f.fitness, await blatt(klaus, zeit)], [0, null, null], 'die alte Erlaubnis gilt nur für Mittelwerte');
  await felix.ruf('ich', { werte: 2 }); await felix.ruf('ich', { werte: true }); assert.equal((await felix.konto()).ich.werte, 2, 'eine alte Fassung in einem anderen Tab nimmt nichts zurück');
  await felix.ruf('fahrt', { ...fahrt, zeit: zeit + 5 });
  assert.deepEqual([(await von(klaus, zeit + 5)).verlauf, (await von(klaus, zeit + 5)).fitness, await blatt(klaus, zeit + 5), await blatt(felix, zeit + 5)], [1, fitness, kurve, kurve]);
  assert.deepEqual([await blatt(dritter, zeit + 5), await blatt(klaus, 5)], [404, 404], 'Fremde sehen den Verlauf nicht');
  const falsch = [{ w: ['<b>', 1, 1] }, { h: [1] }, { z: '029' }, { z: ['0', '2', '4'] }, { s: 0 }, { b: [1, 2] }, { b: [1, 2, 3, 4, '5'] }, { w: Array(401).fill(1), h: Array(401).fill(1), z: '0'.repeat(401) }, { w: [], h: [], z: '' }].map(x => ({ ...kurve, ...x })).concat('x', null);
  for (const [i, k] of falsch.entries()) { await felix.ruf('fahrt', { ...fahrt, zeit: zeit + 10 + i, kurve: k, fitness: { ...fitness, urteil: '<b>' } }); const x = await von(klaus, zeit + 10 + i); assert.deepEqual([x.verlauf, x.fitness], [0, null], `Unsinn ${i}`); await felix.ruf('fahrt/weg', { zeit: zeit + 10 + i }); }

  // Mitteilungen: ein Gerät mit eigenem Schlüssel. Es liest, was ankommt (RFC 8291), und prüft den Ausweis des Servers (RFC 8292)
  const klausId = (await klaus.konto()).ich.id, { ausweis } = (await felix.konto()).ich, { name, D } = TRAININGS.find(t => t.id === 'sweetspot37');
  const geraet = an => {
    const ecdh = createECDH('prime256v1'), mein = ecdh.generateKeys(), auth = randomBytes(16), hkdf = (a, b, c, n) => Buffer.from(hkdfSync('sha256', a, b, c, n));
    return { endpoint: `http://localhost:8941/geraet/${an}`, keys: { p256dh: mein.toString('base64url'), auth: auth.toString('base64url') }, lies({ kopf, inhalt }) {
      const [, t, k] = /^vapid t=(\S+), k=(\S+)$/.exec(kopf.authorization), [a, b, c] = t.split('.'), p = Buffer.from(k, 'base64url'), schein = JSON.parse(Buffer.from(b, 'base64url')), xy = [p.subarray(1, 33), p.subarray(33)].map(x => x.toString('base64url'));
      assert.ok(k === ausweis && verify('sha256', Buffer.from(`${a}.${b}`), { key: createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: xy[0], y: xy[1] } }), dsaEncoding: 'ieee-p1363' }, Buffer.from(c, 'base64url')), 'Unterschrift');
      assert.ok(schein.aud === 'http://localhost:8941' && schein.exp * 1000 > Date.now() && schein.exp * 1000 < Date.now() + 864e5 && kopf['content-encoding'] === 'aes128gcm');
      const salz = inhalt.subarray(0, 16), ab = 21 + inhalt[20], seiner = inhalt.subarray(21, ab), geheim = hkdf(ecdh.computeSecret(seiner), auth, Buffer.concat([Buffer.from('WebPush: info\0'), mein, seiner]), 32);
      const d = createDecipheriv('aes-128-gcm', hkdf(geheim, salz, 'Content-Encoding: aes128gcm\0', 16), hkdf(geheim, salz, 'Content-Encoding: nonce\0', 12)); d.setAuthTag(inhalt.subarray(-16));
      const text = Buffer.concat([d.update(inhalt.subarray(ab, -16)), d.final()]); assert.equal(text.at(-1), 2);
      const { title, body, navigate } = JSON.parse(text.subarray(0, -1)).notification; return [title, body, navigate.slice(adresse.length), +kopf.ttl];
    } };
  };
  const angekommen = async () => { await new Promise(r => setTimeout(r, 150)); return mitteilungen.da.splice(0); }, uhr = geraet('uhr'), laptop = geraet('laptop');
  assert.equal((await neu().ruf('geraet', uhr)).code, 401);
  assert.deepEqual([(await felix.ruf('geraet', { ...uhr, endpoint: 'http://localhost:8930/api/ruhe' })).code, (await felix.ruf('geraet', { ...uhr, keys: { p256dh: 'abc', auth: 'x' } })).code, (await felix.ruf('geraet')).code], [400, 400, 400], 'nur bekannte Dienste, nur mit Schlüssel');
  assert.equal((await felix.ruf('geraet', { ...uhr, probe: true })).code, 200);
  assert.deepEqual((await angekommen()).map(uhr.lies), [['Mitteilungen sind an', 'So meldet sich Rollenkino, wenn ein Freund losfährt.', '/#freunde', 60]]);
  await felix.ruf('geraet', uhr); await klaus.ruf('geraet', laptop); await dritter.ruf('geraet', geraet('fremd')); assert.equal((await angekommen()).length, 0, 'ohne probe kommt nichts');
  await klaus.ruf('live', { training: 'sweetspot37', rest: D - 30 }); assert.equal((await angekommen()).length, 0, 'die erste Minute noch nicht');
  await klaus.ruf('live', { training: 'sweetspot37', rest: D - 61 }); await klaus.ruf('live', { training: 'sweetspot37', rest: D - 76 });
  let da = await angekommen(); assert.deepEqual(da.map(x => x.an), ['uhr'], 'einmal, nur an den Freund'); assert.deepEqual(uhr.lies(da[0]), ['<b>Klaus</b> fährt gerade', `${name}, noch ${Math.ceil((D - 61) / 60)} min`, '/#freunde', D - 61]);
  await felix.ruf('live', { training: 'sweetspot37', rest: 1000 }); assert.equal((await angekommen()).length, 0, 'wer selbst fährt, bekommt nichts'); await felix.ruf('live'); await klaus.ruf('live');
  await felix.ruf('geraet', laptop); mitteilungen.code = 403; assert.equal((await felix.ruf('geraet', { ...uhr, probe: true })).code, 502, 'abgelehnt: die Seite erfährt es'); mitteilungen.code = 201; await angekommen();
  const gemerkt = () => { const d = new DatabaseSync(datei, { readOnly: true }), l = d.prepare('SELECT n.name, g.adresse FROM geraet g JOIN nutzer n ON n.id = g.nutzer ORDER BY 2').all().map(x => [x.name, x.adresse.split('/').pop()]); d.close(); return l; };
  assert.deepEqual(gemerkt().map(x => x[1]), ['fremd', 'laptop'], 'abgelehnte Geräte sind vergessen'); assert.equal(gemerkt()[1][0], 'Felix', 'ein Gerät gehört dem, der dort zuletzt angemeldet war');
  await klaus.ruf('geraet/weg', laptop); assert.equal(gemerkt().length, 2, 'fremde Geräte kann man nicht abmelden'); await felix.ruf('geraet/weg', laptop); assert.equal(gemerkt().length, 1); await felix.ruf('geraet', uhr);

  // Google meldet ein frisch angemeldetes Gerät manchmal einige Sekunden lang als abgemeldet: neu versuchen, ohne dass die Seite darauf wartet, und es erst vergessen, wenn es dabei bleibt
  const alleVersuche = async () => { await new Promise(r => setTimeout(r, 700)); return angekommen(); }, kennt = async (b, g) => (await b.ruf('geraet/da', g)).da;
  mitteilungen.erst = [410, 500, 0]; assert.equal((await felix.ruf('geraet', { ...uhr, probe: true })).code, 200); assert.equal(mitteilungen.da.length, 1, 'die Seite wartet nur auf den ersten Versuch');
  da = await alleVersuche(); assert.deepEqual([da.length, uhr.lies(da[3])[0], await kennt(felix, uhr), await kennt(klaus, uhr)], [4, 'Mitteilungen sind an', true, false], 'beim vierten Versuch angenommen, das Gerät bleibt');
  const nochmal = new DatabaseSync(datei); nochmal.exec('UPDATE nutzer SET gemeldet = 0'); nochmal.close();   // sonst käme die nächste erst in drei Stunden
  mitteilungen.erst = [410]; await klaus.ruf('live', { training: 'sweetspot37', rest: D - 61 }); await klaus.ruf('live');
  da = await alleVersuche(); assert.deepEqual([da.length, uhr.lies(da[1])[0], await kennt(felix, uhr)], [2, '<b>Klaus</b> fährt gerade', true], 'auch beim Losfahren');
  mitteilungen.code = 410; await felix.ruf('geraet', { ...uhr, probe: true }); await felix.ruf('geraet/weg', uhr); assert.equal((await alleVersuche()).length, 1, 'inzwischen ausgeschaltet: kein weiterer Versuch');
  mitteilungen.code = 503; await felix.ruf('geraet', { ...uhr, probe: true }); assert.deepEqual([(await alleVersuche()).length, await kennt(felix, uhr)], [4, true], 'eine Störung des Dienstes kostet kein Gerät');
  mitteilungen.code = 410; await felix.ruf('geraet', { ...uhr, probe: true }); assert.deepEqual([(await alleVersuche()).length, await kennt(felix, uhr), gemerkt().length], [4, false, 1], 'bleibt es dabei, ist das Gerät vergessen');
  mitteilungen.code = 201; await felix.ruf('geraet', uhr);

  // Anfeuern: nur Freunde, nur während der Fahrt, jeder Zuruf kommt einmal an
  const wer = async b => (await b.ruf('live/freunde')).faehrt;
  assert.deepEqual((await klaus.ruf('live', { training: 'sweetspot37', rest: 600 })).jubel, []);
  assert.deepEqual((await wer(felix)).map(f => [f.id, f.training, f.rest > 595]), [[klausId, 'sweetspot37', true]]);
  assert.deepEqual([await wer(dritter), (await dritter.ruf('live/jubel', { id: klausId, was: 1 })).code], [[], 404], 'Fremde sehen und rufen nichts');
  assert.deepEqual([(await felix.ruf('live/jubel', { id: klausId, was: 2 })).code, (await felix.ruf('live/jubel', { id: klausId, was: '<b>' })).code], [200, 400]);
  assert.deepEqual((await klaus.ruf('live', { training: 'sweetspot37', rest: 580 })).jubel, [{ von: 'Felix', was: 2 }]);
  assert.deepEqual((await klaus.ruf('live', { training: 'sweetspot37', rest: 560 })).jubel, []);
  await klaus.ruf('live'); assert.deepEqual([await wer(felix), (await felix.ruf('live/jubel', { id: klausId, was: 1 })).code], [[], 404], 'nach der Fahrt ist niemand mehr da');

  await felix.ruf('ich', { werte: false });
  assert.deepEqual((await klaus.konto()).ich.fahrten.filter(x => x.name === 'Felix').map(x => [x.watt, x.hf, x.verlauf, x.fitness, x.belastung]), [[null, null, 0, null, 51], [null, null, 0, null, 51]], 'Freigabe zurückgenommen: Werte gelöscht');
  assert.equal(await blatt(klaus, zeit + 5), null); await felix.ruf('fahrt/weg', { zeit: zeit + 5 });
  await dritter.ruf('freund/weg', { id: ersteId }); await dritter.ruf('fahrt/weg', { zeit });
  assert.equal((await klaus.konto()).ich.fahrten.length, 2, 'ein Dritter kann nichts davon entfernen');

  // Strava
  const fit = Buffer.concat([Buffer.alloc(8), Buffer.from('.FIT'), Buffer.alloc(50, 1)]), hoch = `strava/hochladen?zeit=${zeit}&name=${encodeURIComponent('Rollenkino - Test')}`;
  assert.equal((await felix.ruf(hoch, fit)).code, 409, 'nicht verbunden');
  strava.art = 'ohne'; assert.equal(await felix.kette('/strava/verbinden'), '/#strava-ohne-recht');
  strava.art = 'kurz'; assert.equal(await felix.kette('/strava/verbinden'), '/#strava-verbunden');
  strava.art = 'gut';
  const h = await felix.ruf(hoch, fit); assert.deepEqual([h.code, h.id], [200, '123456789']);
  assert.equal(strava.erneuert, 1, 'abgelaufener Zugang wird erneuert');
  assert.ok(strava.uploads[0].includes('Rollenkino - Test') && strava.uploads[0].includes('.FIT'));
  assert.equal((await felix.ruf(hoch, Buffer.from('<html>'))).code, 400);
  strava.art = 'doppelt'; assert.equal((await felix.ruf(hoch, fit)).id, '987654321', 'schon da gilt als hochgeladen');
  strava.art = 'kaputt'; assert.equal((await felix.ruf(hoch, fit)).code, 502);
  assert.equal((await felix.konto()).ich.fahrten.find(x => x.name === 'Felix').strava, '987654321');
  assert.equal((await klaus.konto()).ich.fahrten.find(x => x.name === 'Felix').strava, null, 'den Strava-Verweis sieht nur der Besitzer');
  assert.ok(!['zugang', '"neu"'].some(t => readFileSync(datei, 'latin1').includes(t)), 'Strava-Zugang liegt verschlüsselt');

  // Seite und Kopfzeilen
  const r = await felix.geh('/'); assert.ok(r.headers.get('content-security-policy').includes("frame-ancestors 'none'"));
  for (const weg of ['/konto/server.js', '/../konto/server.js', '/%2e%2e/package.json', '/fahrten/', '/js/../konto.sqlite', '/package.json']) assert.equal((await felix.geh(weg)).status, 404, weg);
  const { connect } = await import('node:net');
  await new Promise(ja => { const c = connect(8940, 'localhost', () => c.write('GET // HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n')); c.on('data', () => {}); c.on('close', ja); });
  assert.equal((await felix.geh('/')).status, 200, 'kaputte Adresse wirft den Server nicht um');
  assert.equal((await felix.ruf('stand', Buffer.alloc(6e5, 32))).code, 413);

  // Freund entfernen, abmelden, Konto löschen
  await klaus.ruf('freund/weg', { id: ersteId }); assert.equal((await felix.konto()).ich.freunde.length, 0, 'gilt für beide');
  await handy.ruf('abmelden'); assert.equal((await handy.konto()).ich, null); assert.ok((await felix.konto()).ich);
  assert.equal((await felix.ruf('konto/loeschen')).code, 200); assert.equal(strava.getrennt, 1); assert.equal((await felix.konto()).ich, null);
  const db = new DatabaseSync(datei, { readOnly: true });
  for (const [t, sp] of [['nutzer', 'id'], ['fahrt', 'nutzer'], ['sitzung', 'nutzer'], ['freund', 'a'], ['geraet', 'nutzer']]) assert.equal(db.prepare(`SELECT count(*) AS n FROM ${t} WHERE ${sp} = ?`).get(ersteId).n, 0, t + ' ist leer');
} finally { ende(); }

// ---------- Datenbank von vor der Belastung: die Spalten kommen dazu, alte Fahrten bekommen den Wert aus dem Plan ----------
const alt = await starten(8944, datei => {
  const d = new DatabaseSync(datei);
  d.exec(`CREATE TABLE nutzer (id TEXT PRIMARY KEY, google TEXT UNIQUE NOT NULL, name TEXT NOT NULL DEFAULT '', werte INTEGER NOT NULL DEFAULT 0, stand TEXT NOT NULL DEFAULT '{}', strava TEXT, hochladen INTEGER NOT NULL DEFAULT 1, einladung TEXT UNIQUE, einladung_bis INTEGER, seit INTEGER NOT NULL);
    CREATE TABLE fahrt (nutzer TEXT NOT NULL REFERENCES nutzer ON DELETE CASCADE, zeit INTEGER NOT NULL, trainings TEXT NOT NULL, dauer INTEGER NOT NULL, intensitaet INTEGER NOT NULL, sterne INTEGER, watt INTEGER, np INTEGER, hf INTEGER, hfmax INTEGER, strava TEXT, PRIMARY KEY (nutzer, zeit));
    INSERT INTO nutzer (id, google, name, werte, seit) VALUES ('a', 'x', 'Felix', 1, 0);
    INSERT INTO fahrt VALUES ('a', 1797000000, 'sweetspot37', 2400, 100, 4, 170, 180, 140, 165, '77'), ('a', 1797100000, 'gibtsnichtmehr', 2400, 100, NULL, NULL, NULL, NULL, NULL, NULL);`);
  d.close();
});
try {
  const [a, b] = new DatabaseSync(alt.datei, { readOnly: true }).prepare('SELECT * FROM fahrt ORDER BY zeit').all();
  assert.ok(a.belastung > 35 && a.belastung < 50 && b.belastung === 0, `nachgerechnet: ${a.belastung}, ${b.belastung}`);
  assert.deepEqual([a.sterne, a.watt, a.hfmax, a.strava, a.kurve, a.fitness], [4, 170, 165, '77', null, null], 'alles Übrige bleibt');
} finally { alt.ende(); }
console.log('Konto, Abgleich, Freunde, Mitteilungen und Strava: alles in Ordnung');
