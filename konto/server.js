// Rollenkino mit Konto, auf Fly.io: liefert die Seite aus, meldet über Google an, gleicht den Stand ab, lädt zu Strava hoch, zeigt Fahrten von Freunden und meldet, wenn einer losfährt.
// Ohne fremde Pakete. Gespeichert wird in einer SQLite-Datei, was genau steht in datenschutz.html.
import { createServer } from 'node:http';
import { createHash, randomBytes, createCipheriv, createDecipheriv, createECDH, createPrivateKey, hkdfSync, sign } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { extname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { saeubern, zusammen } from '../js/abgleich.js';
import { TRAININGS, segBei } from '../js/trainings.js';
import { kennzahlen } from '../js/fit.js';

const U = process.env;
const ADRESSE = U.ADRESSE || 'http://localhost:8930', SICHER = ADRESSE.startsWith('https:');
const GOOGLE = { an: U.GOOGLE_AN || 'https://accounts.google.com/o/oauth2/v2/auth', tausch: U.GOOGLE_TAUSCH || 'https://oauth2.googleapis.com/token' };
const STRAVA = U.STRAVA || 'https://www.strava.com';
const GOOGLE_DA = !!(U.GOOGLE_ID && U.GOOGLE_SECRET), STRAVA_DA = !!(U.STRAVA_ID && U.STRAVA_SECRET && U.SCHLUESSEL);
const TAG = 864e5, ANMELDUNG = 90 * TAG, EINLADUNG = 7 * TAG;

// ---------- Daten ----------
const db = new DatabaseSync(U.DATEI || 'konto.sqlite');
db.exec(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON;
CREATE TABLE IF NOT EXISTS nutzer (id TEXT PRIMARY KEY, google TEXT UNIQUE NOT NULL, name TEXT NOT NULL DEFAULT '', werte INTEGER NOT NULL DEFAULT 0, stand TEXT NOT NULL DEFAULT '{}',
  strava TEXT, hochladen INTEGER NOT NULL DEFAULT 1, einladung TEXT UNIQUE, einladung_bis INTEGER, seit INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sitzung (hash TEXT PRIMARY KEY, nutzer TEXT NOT NULL REFERENCES nutzer ON DELETE CASCADE, bis INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS fahrt (nutzer TEXT NOT NULL REFERENCES nutzer ON DELETE CASCADE, zeit INTEGER NOT NULL, trainings TEXT NOT NULL, dauer INTEGER NOT NULL, intensitaet INTEGER NOT NULL,
  sterne INTEGER, watt INTEGER, np INTEGER, hf INTEGER, hfmax INTEGER, strava TEXT, PRIMARY KEY (nutzer, zeit));
CREATE TABLE IF NOT EXISTS freund (a TEXT NOT NULL REFERENCES nutzer ON DELETE CASCADE, b TEXT NOT NULL REFERENCES nutzer ON DELETE CASCADE, PRIMARY KEY (a, b));
CREATE TABLE IF NOT EXISTS geraet (adresse TEXT PRIMARY KEY, nutzer TEXT NOT NULL REFERENCES nutzer ON DELETE CASCADE, p256dh TEXT NOT NULL, auth TEXT NOT NULL);`);
const fragen = {};
const sql = (text, ...werte) => (fragen[text] ||= db.prepare(text)).all(...werte);

// Belastung aus dem Plan, wenn der Browser keine gemessene mitschickt
function geplant(trainings, dauer, intensitaet) {
  const plan = trainings.map(id => TRAININGS.find(w => w.id === id)).filter(Boolean).flatMap(w => Array.from({ length: w.D }, (_, t) => ({ w: segBei(w, t).pct * intensitaet / 100 }))).slice(0, dauer);
  return plan.length ? Math.round(kennzahlen(plan, 100).belastung) : 0;
}
// Spalten, die seit dem 18.12.2026 dazugekommen sind
for (const [tabelle, name, art] of [['fahrt', 'belastung', 'INTEGER'], ['fahrt', 'fitness', 'TEXT'], ['fahrt', 'kurve', 'TEXT'], ['nutzer', 'gemeldet', 'INTEGER NOT NULL DEFAULT 0']])
  if (!sql(`PRAGMA table_info(${tabelle})`).some(s => s.name === name)) db.exec(`ALTER TABLE ${tabelle} ADD COLUMN ${name} ${art}`);
for (const f of sql('SELECT nutzer, zeit, trainings, dauer, intensitaet FROM fahrt WHERE belastung IS NULL')) sql('UPDATE fahrt SET belastung = ? WHERE nutzer = ? AND zeit = ?', geplant(f.trainings.split(' '), f.dauer, f.intensitaet), f.nutzer, f.zeit);

const zufall = () => randomBytes(32).toString('base64url');
const hash = t => createHash('sha256').update(t).digest('base64url');

// Stravas Zugang liegt nur verschlüsselt in der Datei, der Schlüssel steht bei Fly in den Geheimnissen
const schluessel = createHash('sha256').update(U.SCHLUESSEL || '').digest();
function zu(daten) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', schluessel, iv);
  return Buffer.concat([iv, c.update(JSON.stringify(daten)), c.final(), c.getAuthTag()]).toString('base64');
}
function auf(text) {
  const b = Buffer.from(text, 'base64'), c = createDecipheriv('aes-256-gcm', schluessel, b.subarray(0, 12));
  c.setAuthTag(b.subarray(-16));
  return JSON.parse(Buffer.concat([c.update(b.subarray(12, -16)), c.final()]));
}

// ---------- Seite: nur diese Dateien, beim Start gelesen ----------
const ARTEN = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const ORT = new URL('../', import.meta.url), seite = new Map();
const FREI = 'https://fkaule.github.io/rollenkino/';        // die Fassung ohne Konto, dorthin geht, wer nicht angemeldet ist
// Was die Anmeldeseite braucht. Das Manifest, seine Symbole und die Datei für Mitteilungen holt der Browser ohne Cookie
const OFFEN = new Set(['/datenschutz.html', '/css/style.css', '/konto/tor.js', '/konto/mitteilung.js', '/manifest.webmanifest', ...['symbol.svg', 'favicon-32.png', 'favicon-48.png', 'icon-180.png', 'icon-192.png', 'icon-512.png'].map(d => '/bilder/' + d), ...[400, 600, 700, 800].map(d => `/css/schrift/${d}.woff2`)]);
for (const pfad of ['index.html', 'konto/tor.html', 'konto/tor.js', 'konto/mitteilung.js', 'datenschutz.html', 'manifest.webmanifest', ...['css', 'css/schrift', 'js', 'bilder'].flatMap(o => readdirSync(new URL(o, ORT)).map(d => `${o}/${d}`))]) {
  const art = ARTEN[extname(pfad)]; if (!art) continue;
  const roh = readFileSync(new URL(pfad, ORT)), klein = /png|woff2/.test(art) ? null : gzipSync(roh);
  seite.set(pfad === 'index.html' ? '/' : '/' + pfad, { art, roh, klein, marke: `"${hash(roh).slice(0, 20)}"` });
}
const KOPF = {                               // Skripte nur von hier, YouTube und Spotify, nichts Eingeschleustes; Spotifys Player braucht eval
  'Content-Security-Policy': "default-src 'none'; script-src 'self' 'unsafe-eval' https://www.youtube.com https://s.ytimg.com https://open.spotify.com https://embed-cdn.spotifycdn.com; "
    + "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://i.ytimg.com https://*.scdn.co https://*.spotifycdn.com; font-src 'self'; manifest-src 'self'; connect-src 'self' https://rollenkino-meldungen.fly.dev https://www.youtube.com https://open.spotify.com; "
    + "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://open.spotify.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',      // YouTube verlangt die Herkunft, sonst startet kein Video
  ...(SICHER && { 'Strict-Transport-Security': 'max-age=31536000' }),
};

// ---------- Cookies und Sitzung ----------
const KEKS = SICHER ? '__Host-rk' : 'rk', START = SICHER ? '__Host-rk-start' : 'rk-start';
const keks = (name, wert, sekunden) => `${name}=${wert}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${sekunden}${SICHER ? '; Secure' : ''}`;
const kekse = req => Object.fromEntries((req.headers.cookie || '').split(/; */).map(k => [k.slice(0, k.indexOf('=')), k.slice(k.indexOf('=') + 1)]));
function wer(req) {
  const k = kekse(req)[KEKS]; if (!k) return null;
  return sql('SELECT n.*, s.hash, s.bis FROM sitzung s JOIN nutzer n ON n.id = s.nutzer WHERE s.hash = ? AND s.bis > ?', hash(k), Date.now())[0] || null;
}
function anmelden(nutzer) {
  const k = zufall();
  sql('DELETE FROM sitzung WHERE bis < ?', Date.now());
  sql('INSERT INTO sitzung VALUES (?, ?, ?)', hash(k), nutzer, Date.now() + ANMELDUNG);
  return keks(KEKS, k, ANMELDUNG / 1000);
}

// Zu viele Versuche von einer Adresse: je Minute höchstens so viele Aufrufe
const zuletzt = new Map();
setInterval(() => zuletzt.clear(), 60e3).unref();
const zuViele = (req, art, grenze) => {
  const k = art + (req.headers['fly-client-ip'] || req.socket.remoteAddress), n = (zuletzt.get(k) || 0) + 1;
  zuletzt.set(k, n); return n > grenze;
};

class Fehler extends Error { constructor(code, text) { super(text); this.code = code; } }
const koerper = (req, grenze) => new Promise((ja, nein) => {
  const teile = []; let laenge = 0;
  req.on('data', t => { laenge += t.length; if (laenge > grenze) { nein(new Fehler(413, 'zu groß')); req.removeAllListeners('data'); req.resume(); } else teile.push(t); });
  req.on('end', () => ja(Buffer.concat(teile))); req.on('error', nein);
});
const holen = (adresse, felder) => fetch(adresse, { method: 'POST', body: new URLSearchParams(felder), signal: AbortSignal.timeout(15000) });

// ---------- Wege mit Weiterleitung: Google und Strava ----------
function losSchicken(ziel, art, felder, mitPkce, freund) {
  const geheim = { art, freund, state: zufall(), nonce: zufall(), pkce: zufall() };
  const u = new URL(ziel);
  u.search = new URLSearchParams({ ...felder, response_type: 'code', state: geheim.state, ...(mitPkce && { nonce: geheim.nonce, code_challenge: hash(geheim.pkce), code_challenge_method: 'S256' }) });
  return { ziel: u.href, keks: keks(START, Buffer.from(JSON.stringify(geheim)).toString('base64url'), 600) };
}
function zurueck(req, url, art) {            // gehört die Antwort zu dem, was dieser Browser angefangen hat?
  let g; try { g = JSON.parse(Buffer.from(kekse(req)[START] || '', 'base64url')); } catch { return null; }
  return g.art === art && g.state && g.state === url.searchParams.get('state') && url.searchParams.get('code') ? g : null;
}

// Neue Konten nur über einen Einladungslink des Gastgebers: das ist, wer sich als Erster angemeldet hat. Links von anderen verbinden nur, wer schon ein Konto hat.
const gastgeber = () => sql('SELECT id FROM nutzer ORDER BY seit, rowid LIMIT 1')[0]?.id;
const darfRein = code => !gastgeber() || !!sql('SELECT id FROM nutzer WHERE id = ? AND einladung = ? AND einladung_bis > ?', gastgeber(), String(code), Date.now()).length;

const WEGE = {
  '/anmelden': (req, url) => GOOGLE_DA && losSchicken(GOOGLE.an, 'google', { client_id: U.GOOGLE_ID, redirect_uri: ADRESSE + '/anmelden/zurueck', scope: 'openid', prompt: 'select_account' }, true, url.searchParams.get('freund')?.slice(0, 40)),

  async '/anmelden/zurueck'(req, url) {
    const g = zurueck(req, url, 'google'); if (!g) return { ziel: wer(req) ? '/' : '/#anmeldung-abgebrochen' };   // Web-Apps am iPhone rufen das manchmal zweimal auf
    const r = await holen(GOOGLE.tausch, { code: url.searchParams.get('code'), client_id: U.GOOGLE_ID, client_secret: U.GOOGLE_SECRET, redirect_uri: ADRESSE + '/anmelden/zurueck', grant_type: 'authorization_code', code_verifier: g.pkce });
    if (!r.ok) throw new Error('Google ' + r.status);
    // Die Antwort kommt über eine geschützte Verbindung direkt von Google, die Unterschrift muss deshalb nicht geprüft werden
    const p = JSON.parse(Buffer.from((await r.json()).id_token.split('.')[1], 'base64url'));
    if (!['https://accounts.google.com', 'accounts.google.com'].includes(p.iss) || p.aud !== U.GOOGLE_ID || p.exp * 1000 < Date.now() || p.nonce !== g.nonce || !p.sub) throw new Error('Google: Antwort passt nicht');
    let [n] = sql('SELECT id FROM nutzer WHERE google = ?', String(p.sub));
    if (!n && !darfRein(g.freund)) return { ziel: '/#nur-eingeladen' };   // es wird nichts gespeichert
    if (!n) { n = { id: randomBytes(9).toString('base64url') }; sql('INSERT INTO nutzer (id, google, seit) VALUES (?, ?, ?)', n.id, String(p.sub), Date.now()); }
    return { ziel: '/#angemeldet', keks: anmelden(n.id) };
  },

  '/strava/verbinden': req => STRAVA_DA && wer(req) && losSchicken(STRAVA + '/oauth/authorize', 'strava', { client_id: U.STRAVA_ID, redirect_uri: ADRESSE + '/strava/zurueck', approval_prompt: 'auto', scope: 'activity:write' }),

  async '/strava/zurueck'(req, url) {
    const ich = wer(req);
    if (!ich || !zurueck(req, url, 'strava')) return { ziel: '/#strava-abgebrochen' };
    if (!(url.searchParams.get('scope') || '').split(',').includes('activity:write')) return { ziel: '/#strava-ohne-recht' };
    const r = await holen(STRAVA + '/oauth/token', { client_id: U.STRAVA_ID, client_secret: U.STRAVA_SECRET, code: url.searchParams.get('code'), grant_type: 'authorization_code' });
    if (!r.ok) throw new Error('Strava ' + r.status);
    stravaMerken(ich.id, await r.json());
    return { ziel: '/#strava-verbunden' };
  },
};

// ---------- Strava ----------
const stravaMerken = (id, t) => sql('UPDATE nutzer SET strava = ? WHERE id = ?', zu({ zugang: t.access_token, neu: t.refresh_token, bis: t.expires_at * 1000 }), id);
async function stravaZugang(ich) {
  if (!STRAVA_DA || !ich.strava) throw new Fehler(409, 'Strava ist nicht verbunden');
  const t = auf(ich.strava);
  if (t.bis > Date.now() + 5 * 60e3) return t.zugang;
  const r = await holen(STRAVA + '/oauth/token', { client_id: U.STRAVA_ID, client_secret: U.STRAVA_SECRET, refresh_token: t.neu, grant_type: 'refresh_token' });
  if (r.status === 400 || r.status === 401) { sql('UPDATE nutzer SET strava = NULL WHERE id = ?', ich.id); throw new Fehler(409, 'Die Verbindung zu Strava gilt nicht mehr, bitte neu verbinden'); }
  if (!r.ok) throw new Fehler(502, 'Strava antwortet gerade nicht');
  const neu = await r.json(); stravaMerken(ich.id, neu);
  return neu.access_token;
}
async function stravaTrennen(ich) {
  if (!ich.strava) return;
  try { const z = await stravaZugang(ich); await holen(STRAVA + '/oauth/deauthorize', { access_token: z }); } catch {}   // auch wenn Strava nicht antwortet: hier ist der Zugang weg
  sql('UPDATE nutzer SET strava = NULL WHERE id = ?', ich.id);
}
async function stravaHoch(ich, name, zeit, datei) {
  const kopf = { Authorization: 'Bearer ' + await stravaZugang(ich) }, f = new FormData();
  f.set('file', new Blob([datei]), 'fahrt.fit'); f.set('data_type', 'fit'); f.set('name', name); f.set('trainer', '1'); f.set('external_id', `rollenkino-${ich.id}-${zeit}`);
  let r = await fetch(STRAVA + '/api/v3/uploads', { method: 'POST', headers: kopf, body: f, signal: AbortSignal.timeout(30000) });
  for (let k = 0; k < 30; k++) {              // meist sind es wenige Sekunden, höchstens wird drei Minuten lang gefragt
    if (r.status === 401 || r.status === 403) throw new Fehler(409, 'Strava hat den Upload abgelehnt, bitte neu verbinden');
    if (r.status === 429) throw new Fehler(502, 'Strava nimmt gerade nichts mehr an, bitte später');
    const u = await r.json().catch(() => ({}));
    const doppelt = /duplicate of.*?(\d{6,})/i.exec(u.error || '')?.[1], id = u.activity_id ? String(u.activity_id) : doppelt;
    if (id) { sql('UPDATE fahrt SET strava = ? WHERE nutzer = ? AND zeit = ?', id, ich.id, zeit); return id; }
    if (u.error || !r.ok || !u.id) { console.error('Strava-Upload', r.status, u.error || ''); throw new Fehler(502, 'Strava hat die Datei nicht angenommen'); }
    await new Promise(w => setTimeout(w, k < 15 ? 1500 : 10000));
    r = await fetch(`${STRAVA}/api/v3/uploads/${u.id_str || u.id}`, { headers: kopf, signal: AbortSignal.timeout(15000) });
  }
  return null;
}

// ---------- Schnittstelle der Seite ----------
const ganz = (w, von, bis) => Number.isInteger(w) && w >= von && w <= bis ? w : null;
const KENNUNGEN = new Set(TRAININGS.map(t => t.id));
// Was Freunde von einer Fahrt zu sehen bekommen, kommt aus einem fremden Browser: nur Zahlen in engen Grenzen (Aufbau siehe js/fahrtblatt.js und fitness() in js/form.js)
function kurvePruefen(k) {
  const n = k?.w?.length, reihe = (a, bis) => Array.isArray(a) && a.length === n && a.every(x => ganz(x, 0, bis) !== null);
  return n && n <= 400 && ganz(k.s, 1, 120) && reihe(k.w, 2000) && reihe(k.h, 250) && typeof k.z === 'string' && k.z.length === n && /^[0-4]+$/.test(k.z)
    && Array.isArray(k.b) && k.b.length === 5 && k.b.every(x => ganz(x, 0, 36000) !== null) ? JSON.stringify({ s: k.s, w: k.w, h: k.h, z: k.z, b: k.b }) : null;
}
function fitnessPruefen(f) {
  const zahlen = f && [ganz(f.n, 0, 999), ganz(f.wochen, 0, 99), ganz(f.d, -99, 99), ganz(f.heute, -99, 99)];
  return zahlen && !zahlen.includes(null) && ['besser', 'schlechter', 'eher besser', 'eher schlechter', 'gleich', 'offen', 'alt', 'warten'].includes(f.urteil) && ['tief', 'normal', 'hoch', null].includes(f.lage) ? JSON.stringify({ urteil: f.urteil, n: f.n, wochen: f.wochen, d: f.d, lage: f.lage, heute: f.heute }) : null;
}
const freunde = id => sql('SELECT n.id, n.name FROM freund f JOIN nutzer n ON n.id = f.b WHERE f.a = ? ORDER BY n.name', id);
const uebersicht = ich => ({
  google: GOOGLE_DA, ich: ich && {
    id: ich.id, name: ich.name, gastgeber: ich.id === gastgeber(), werte: ich.werte, ausweis: AUSWEIS, freunde: freunde(ich.id), strava: { da: STRAVA_DA, verbunden: !!ich.strava, hochladen: !!ich.hochladen },
    fahrten: sql(`SELECT f.nutzer, n.name, f.zeit, f.trainings, f.dauer, f.intensitaet, f.belastung, f.sterne, f.watt, f.np, f.hf, f.hfmax, f.fitness, f.kurve IS NOT NULL AS verlauf, CASE WHEN f.nutzer = ? THEN f.strava END AS strava FROM fahrt f JOIN nutzer n ON n.id = f.nutzer
      WHERE f.nutzer = ? OR f.nutzer IN (SELECT b FROM freund WHERE a = ?) ORDER BY f.zeit DESC LIMIT 40`, ich.id, ich.id, ich.id).map(f => ({ ...f, trainings: f.trainings.split(' '), fitness: JSON.parse(f.fitness) })),
    filmtipps: sql('SELECT n.name, n.stand FROM freund f JOIN nutzer n ON n.id = f.b WHERE f.a = ?', ich.id)   // Radfilme der Freunde, nicht ihre eigenen Playlists
      .flatMap(f => Object.entries(saeubern(JSON.parse(f.stand)).filme).map(([id, x]) => ({ id, wer: f.name, ...x }))),
    woche: sql(`SELECT nutzer, zeit, dauer, belastung FROM fahrt WHERE zeit > ? AND (nutzer = ? OR nutzer IN (SELECT b FROM freund WHERE a = ?))`, Date.now() / 1000 - 16 * 86400, ich.id, ich.id),   // für den Wochenvergleich, die Woche beginnt im Browser
  },
});

// ---------- Mitteilungen (Web Push): je Gerät freiwillig, wenn ein Freund losfährt ----------
// Nur an die Dienste der Browser, die Adresse kommt ja aus einem fremden Browser: Chrome, Firefox, Safari, Edge
const DIENSTE = new RegExp(U.DIENSTE || String.raw`^https://(fcm\.googleapis\.com|jmt17\.google\.com|updates\.push\.services\.mozilla\.com|[\w-]+\.push\.apple\.com|[\w.-]+\.notify\.windows\.com)/`);
// Damit weist sich der Server dort aus (VAPID, RFC 8292). Der Schlüssel folgt aus SCHLUESSEL, so muss er nirgends liegen
const eigener = createECDH('prime256v1'); eigener.setPrivateKey(createHash('sha256').update('mitteilung ' + U.SCHLUESSEL).digest());
const punkt = eigener.getPublicKey(), AUSWEIS = punkt.toString('base64url'), b64 = d => Buffer.from(d).toString('base64url');
const unterschrift = createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: eigener.getPrivateKey('base64url'), x: b64(punkt.subarray(1, 33)), y: b64(punkt.subarray(33)) } });
function ausweisen(adresse) {
  const text = [{ typ: 'JWT', alg: 'ES256' }, { aud: new URL(adresse).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: ADRESSE }].map(x => b64(JSON.stringify(x))).join('.');
  return `vapid t=${text}.${sign('sha256', text, { key: unterschrift, dsaEncoding: 'ieee-p1363' }).toString('base64url')}, k=${AUSWEIS}`;
}
// Nur das Gerät kann sie lesen, nicht der Dienst dazwischen (RFC 8291)
function verschluesseln(text, g) {
  const ecdh = createECDH('prime256v1'), offen = ecdh.generateKeys(), seiner = Buffer.from(g.p256dh, 'base64url'), salz = randomBytes(16);
  const ableiten = (geheim, salz, zweck, laenge) => Buffer.from(hkdfSync('sha256', geheim, salz, zweck, laenge));
  const geheim = ableiten(ecdh.computeSecret(seiner), Buffer.from(g.auth, 'base64url'), Buffer.concat([Buffer.from('WebPush: info\0'), seiner, offen]), 32);
  const c = createCipheriv('aes-128-gcm', ableiten(geheim, salz, 'Content-Encoding: aes128gcm\0', 16), ableiten(geheim, salz, 'Content-Encoding: nonce\0', 12));
  return Buffer.concat([salz, Buffer.of(0, 0, 16, 0, offen.length), offen, c.update(text + '\x02'), c.final(), c.getAuthTag()]);
}
// Google meldet ein frisch angemeldetes Gerät manchmal bis zu 9 s lang als abgemeldet (gemessen am 24.12.2026). Deshalb nach so vielen ms neu versuchen und es erst vergessen, wenn es dabei bleibt
const PAUSEN = (U.PAUSEN || '4000,12000,40000').split(',').map(Number);
// dauer: so viele Sekunden lang lohnt sich die Zustellung noch. Der Aufbau (8030) ist der, den Safari ab iOS 18.4 selbst anzeigt, sonst liest ihn konto/mitteilung.js
// Wartet nur auf den ersten Versuch, die weiteren laufen nebenher. false: der Dienst nimmt sie auch später nicht an
async function mitteilen(g, title, body, dauer, tag, pausen = PAUSEN) {
  try {
    if (!geraetDa(g.nutzer, g.adresse)) return false;   // inzwischen ausgeschaltet
    const r = await fetch(g.adresse, { method: 'POST', signal: AbortSignal.timeout(15000), body: verschluesseln(JSON.stringify({ web_push: 8030, notification: { title, body, tag, lang: 'de', navigate: ADRESSE + '/#freunde' } }), g),
      headers: { Authorization: ausweisen(g.adresse), TTL: String(dauer), Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream' } }).catch(e => new Response(e.message, { status: 503 }));   // keine Verbindung
    if (r.ok) return true;
    const weg = r.status === 404 || r.status === 410;
    if ((weg || r.status === 429 || r.status >= 500) && pausen.length) { setTimeout(mitteilen, pausen[0], g, title, body, dauer, tag, pausen.slice(1)); return true; }
    console.error('Mitteilung', new URL(g.adresse).host, r.status, (await r.text()).slice(0, 200));
    if (weg) sql('DELETE FROM geraet WHERE adresse = ?', g.adresse);   // dort abgeschaltet, siehe mitteilungPruefen() in js/konto.js
  } catch (e) { console.error('Mitteilung', e.message); }
  return false;
}
// Erst nach einer Minute Fahrt und höchstens einmal in drei Stunden. Wer selbst gerade fährt, bekommt nichts
function losgefahren(ich, { name, D }, rest) {
  if (D - rest < 60 || ich.gemeldet > Date.now() - 3 * 36e5) return;
  sql('UPDATE nutzer SET gemeldet = ? WHERE id = ?', Date.now(), ich.id);
  for (const g of sql('SELECT g.* FROM geraet g JOIN freund f ON f.b = g.nutzer WHERE f.a = ?', ich.id)) if (!faehrt(g.nutzer)) mitteilen(g, `${ich.name} fährt gerade`, `${name}, noch ${Math.ceil(rest / 60)} min`, rest, ich.id);
}

// Wer gerade fährt und was ihm zugerufen wurde: nur im Speicher, nach 90 s ohne Meldung vergessen
const live = new Map();                      // Nutzer → { training, rest, am, jubel: [{ von, was }] }
function faehrt(id) {
  const l = live.get(id);
  if (l && Date.now() - l.am > 9e4) { live.delete(id); return null; }
  return l || null;
}

let aktiv = Date.now();                      // letzte Meldung eines Nutzers: während einer Fahrt kommt mindestens jede Minute eine, siehe deploy.sh

// alle außer GET /api/konto und /api/ruhe brauchen eine Anmeldung; d: was der Browser schickt
const API = {
  'POST /api/stand': (ich, d) => {
    aktiv = Date.now();
    const neu = zusammen(saeubern(JSON.parse(ich.stand)), saeubern(d));
    sql('UPDATE nutzer SET stand = ? WHERE id = ?', JSON.stringify(neu), ich.id);
    return neu;
  },
  'POST /api/ich': (ich, d) => {
    const name = typeof d.name === 'string' ? d.name.replace(/\s+/g, ' ').trim().slice(0, 30) : ich.name;
    if (!name) throw new Fehler(400, 'Bitte einen Namen eintragen');
    // Was Freunde sehen: 0 keine Werte, 1 Mittelwerte und Höchstpuls (Erlaubnis von vor dem 18.12.2026, alte Fassungen schicken true), 2 dazu Verlauf und Fitness
    const werte = d.werte === undefined ? ich.werte : d.werte === true ? Math.max(1, ich.werte) : ganz(d.werte, 0, 2) ?? 0, hochladen = d.hochladen ?? !!ich.hochladen;
    sql('UPDATE nutzer SET name = ?, werte = ?, hochladen = ? WHERE id = ?', name, werte, hochladen === true ? 1 : 0, ich.id);
    if (!werte) sql('UPDATE fahrt SET watt = NULL, np = NULL, hf = NULL, hfmax = NULL, fitness = NULL, kurve = NULL WHERE nutzer = ?', ich.id);
  },
  'POST /api/fahrt': (ich, d) => {
    const zeit = ganz(d.zeit, 1.6e9, Date.now() / 1000 + 600), dauer = ganz(d.dauer, 30, 36000), intensitaet = ganz(d.intensitaet, 10, 200);
    const trainings = Array.isArray(d.trainings) ? d.trainings.filter(t => KENNUNGEN.has(t)).slice(0, 10) : [];
    if (!zeit || !dauer || !intensitaet || !trainings.length) throw new Fehler(400, 'unvollständig');
    const w = ich.werte ? [ganz(d.watt, 0, 2000), ganz(d.np, 0, 2000), ganz(d.hf, 20, 250), ganz(d.hfmax, 20, 250)] : [null, null, null, null];
    if (ich.werte > 1) w.push(fitnessPruefen(d.fitness), kurvePruefen(d.kurve)); else w.push(null, null);
    sql(`INSERT INTO fahrt (nutzer, zeit, trainings, dauer, intensitaet, belastung, sterne, watt, np, hf, hfmax, fitness, kurve) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT DO UPDATE SET sterne = excluded.sterne`, ich.id, zeit, trainings.join(' '), dauer, intensitaet, ganz(d.belastung, 0, 2000) ?? geplant(trainings, dauer, intensitaet), ganz(d.sterne, 1, 5), ...w);
  },
  'POST /api/fahrt/zeigen': (ich, d) => {    // der Verlauf kommt erst, wenn jemand die Fahrt öffnet
    const [f] = sql('SELECT kurve FROM fahrt WHERE nutzer = ? AND zeit = ? AND (nutzer = ? OR nutzer IN (SELECT b FROM freund WHERE a = ?))', String(d.nutzer), ganz(d.zeit, 1, 1e11) || 0, ich.id, ich.id);
    if (!f) throw new Fehler(404, 'Diese Fahrt gibt es nicht mehr');
    return { kurve: JSON.parse(f.kurve) };
  },
  'POST /api/live': (ich, d) => {             // alle 15 s von dem, der fährt; zurück kommt, was Freunde seitdem zugerufen haben
    aktiv = Date.now();
    const jubel = faehrt(ich.id)?.jubel || [], rest = ganz(d.rest, 0, 36000);
    live.delete(ich.id);
    const t = TRAININGS.find(t => t.id === d.training);
    if (t && rest !== null) { live.set(ich.id, { training: t.id, rest, am: Date.now(), jubel: [] }); losgefahren(ich, t, rest); }
    return { jubel };
  },
  'POST /api/live/freunde': ich => ({ faehrt: freunde(ich.id).flatMap(f => { const l = faehrt(f.id); return l ? [{ ...f, training: l.training, rest: Math.max(0, l.rest - Math.round((Date.now() - l.am) / 1000)) }] : []; }) }),
  'POST /api/live/jubel': (ich, d) => {
    const l = freunde(ich.id).some(f => f.id === d.id) && faehrt(d.id), was = ganz(d.was, 0, 3);
    if (!l) throw new Fehler(404, 'Die Fahrt ist gerade zu Ende gegangen');
    if (was === null) throw new Fehler(400, 'unbekannt');
    if (l.jubel.length < 10) l.jubel.push({ von: ich.name, was });
  },
  'POST /api/geraet': async (ich, d) => {    // Mitteilungen auf diesem Gerät, mit probe kommt gleich eine
    const g = { nutzer: ich.id, adresse: String(d.endpoint).slice(0, 1000), p256dh: String(d.keys?.p256dh), auth: String(d.keys?.auth) };
    try { verschluesseln('', g); } catch { throw new Fehler(400, 'unvollständig'); }
    if (!DIENSTE.test(g.adresse)) throw new Fehler(400, 'Mitteilungen gehen in diesem Browser nicht');
    sql('INSERT INTO geraet VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET nutzer = excluded.nutzer, p256dh = excluded.p256dh, auth = excluded.auth', g.adresse, ich.id, g.p256dh, g.auth);
    sql('DELETE FROM geraet WHERE nutzer = ? AND rowid NOT IN (SELECT rowid FROM geraet WHERE nutzer = ? ORDER BY rowid DESC LIMIT 10)', ich.id, ich.id);
    if (d.probe && !await mitteilen(g, 'Mitteilungen sind an', 'So meldet sich Rollenkino, wenn ein Freund losfährt.', 60, 'probe')) { geraetWeg(ich, g.adresse); throw new Fehler(502, 'Der Mitteilungsdienst deines Browsers hat nicht angenommen'); }
  },
  'POST /api/geraet/da': (ich, d) => ({ da: geraetDa(ich.id, String(d.endpoint)) }),   // beim Öffnen der Seite: kennt der Server dieses Gerät noch?
  'POST /api/geraet/weg': (ich, d) => { geraetWeg(ich, String(d.endpoint)); },
  'POST /api/fahrt/weg': (ich, d) => { sql('DELETE FROM fahrt WHERE nutzer = ? AND zeit = ?', ich.id, ganz(d.zeit, 1, 1e11) || 0); },
  'POST /api/einladung': ich => {            // ein Link gilt sieben Tage, auch für mehrere Freunde
    let code = ich.einladung;
    if (!code || ich.einladung_bis < Date.now() + 2 * TAG) { code = randomBytes(15).toString('base64url'); sql('UPDATE nutzer SET einladung = ?, einladung_bis = ? WHERE id = ?', code, Date.now() + EINLADUNG, ich.id); }
    return { link: `${ADRESSE}/#freund=${code}` };
  },
  'POST /api/einladung/zeigen': (ich, d) => ({ name: einlader(ich, d).name }),
  'POST /api/einladung/annehmen': (ich, d) => {
    const n = einlader(ich, d);
    sql('INSERT OR IGNORE INTO freund VALUES (?, ?), (?, ?)', ich.id, n.id, n.id, ich.id);
  },
  'POST /api/freund/weg': (ich, d) => { sql('DELETE FROM freund WHERE (a = ? AND b = ?) OR (b = ? AND a = ?)', ich.id, String(d.id), ich.id, String(d.id)); },
  'POST /api/strava/trennen': async ich => { await stravaTrennen(ich); },
  'POST /api/konto/loeschen': async ich => { await stravaTrennen(ich); live.delete(ich.id); sql('DELETE FROM nutzer WHERE id = ?', ich.id); },
  'POST /api/abmelden': ich => { sql('DELETE FROM sitzung WHERE hash = ?', ich.hash); },
};
const geraetDa = (nutzer, adresse) => sql('SELECT 1 FROM geraet WHERE nutzer = ? AND adresse = ?', nutzer, adresse).length > 0;
const geraetWeg = (ich, adresse) => sql('DELETE FROM geraet WHERE nutzer = ? AND adresse = ?', ich.id, adresse);
function einlader(ich, d) {
  const [n] = sql('SELECT id, name FROM nutzer WHERE einladung = ? AND einladung_bis > ?', String(d.code), Date.now());
  if (!n) throw new Fehler(404, 'Der Einladungslink ist abgelaufen');
  if (n.id === ich.id) throw new Fehler(400, 'Das ist dein eigener Einladungslink');
  return n;
}

async function schnittstelle(req, url, kopf) {
  const weg = `${req.method} ${url.pathname}`; let ich = wer(req);
  if (weg === 'GET /api/konto') {
    if (ich && ich.bis < Date.now() + ANMELDUNG / 2) {      // wer regelmäßig fährt, bleibt angemeldet
      sql('UPDATE sitzung SET bis = ? WHERE hash = ?', Date.now() + ANMELDUNG, ich.hash); kopf['Set-Cookie'] = keks(KEKS, kekse(req)[KEKS], ANMELDUNG / 1000);
    }
    return uebersicht(ich);
  }
  if (weg === 'GET /api/ruhe') return { seit: Math.floor((Date.now() - aktiv) / 1000) };
  if (req.headers.origin !== ADRESSE) throw new Fehler(403, 'abgelehnt');   // keine fremde Seite darf im Namen eines Angemeldeten schreiben
  if (!ich) throw new Fehler(401, 'nicht angemeldet');
  if (zuViele(req, 'api', 120)) throw new Fehler(429, 'zu viele Anfragen');
  if (weg === 'POST /api/strava/hochladen') {
    if (zuViele(req, 'strava', 6)) throw new Fehler(429, 'zu viele Uploads kurz hintereinander');
    const zeit = ganz(+url.searchParams.get('zeit'), 1.6e9, 1e11), name = (url.searchParams.get('name') || 'Rollenkino').slice(0, 200), datei = await koerper(req, 3e6);
    if (!zeit || datei.subarray(8, 12).toString('latin1') !== '.FIT') throw new Fehler(400, 'keine FIT-Datei');
    return { id: await Promise.race([stravaHoch(ich, name, zeit, datei), new Promise(w => setTimeout(w, 25000, null))]) };   // null: angenommen, aber noch in Arbeit, die Nummer kommt nach
  }
  const tun = Object.hasOwn(API, weg) && API[weg]; if (!tun) throw new Fehler(404, 'unbekannt');
  if (weg.includes('einladung/') && zuViele(req, 'code', 20)) throw new Fehler(429, 'zu viele Versuche');
  if (weg.endsWith('/jubel') && zuViele(req, 'jubel', 20)) throw new Fehler(429, 'Langsam, gleich wieder');
  let d; try { d = JSON.parse(await koerper(req, 5e5) || '{}'); } catch (e) { throw e instanceof Fehler ? e : new Fehler(400, 'unlesbar'); }
  ich = wer(req); if (!ich) throw new Fehler(401, 'nicht angemeldet');   // neu lesen: solange die Daten unterwegs waren, kann ein anderes Gerät gespeichert oder gelöscht haben
  const antwort = await tun(ich, d && typeof d === 'object' ? d : {});
  if (weg.endsWith('/abmelden') || weg.endsWith('/loeschen')) kopf['Set-Cookie'] = keks(KEKS, '', 0);
  return antwort ?? { ok: true };
}

createServer(async (req, res) => {
  const kopf = { ...KOPF }; let url;
  try { url = new URL(req.url, ADRESSE); } catch { res.writeHead(400); return res.end(); }
  const raus = (code, mehr, inhalt = '') => { res.writeHead(code, { ...kopf, ...mehr }); res.end(req.method === 'HEAD' ? undefined : inhalt); };
  try {
    if (url.pathname.startsWith('/api/')) {
      kopf['Cache-Control'] = 'no-store';
      const daten = await schnittstelle(req, url, kopf);
      return raus(200, { 'Content-Type': 'application/json' }, JSON.stringify(daten));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return raus(405, {});
    if (Object.hasOwn(WEGE, url.pathname)) {
      if (zuViele(req, 'weg', 20)) return raus(429, {}, 'Zu viele Versuche, bitte in einer Minute noch einmal.');
      let w; try { w = await WEGE[url.pathname](req, url); } catch (e) { console.error(url.pathname, e.message); w = { ziel: '/#anmeldung-fehler' }; }
      w ||= { ziel: '/' };
      const fertig = url.pathname.endsWith('/zurueck') ? [keks(START, '', 0)] : [];
      return raus(302, { Location: w.ziel, 'Cache-Control': 'no-store', 'Set-Cookie': [...fertig, ...(w.keks ? [w.keks] : [])] });
    }
    const weg = { '/': wer(req) ? '/' : '/konto/tor.html', '/tor.js': '/konto/tor.js', '/mitteilung.js': '/konto/mitteilung.js' }[url.pathname] || url.pathname;
    if (url.pathname !== '/' && !OFFEN.has(weg) && !wer(req)) return raus(302, { Location: FREI, 'Cache-Control': 'no-store' });
    const s = seite.get(weg); if (!s) return raus(404, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Nicht gefunden');
    Object.assign(kopf, { 'Cache-Control': 'no-cache', ETag: s.marke, Vary: 'Accept-Encoding, Cookie' });
    if (req.headers['if-none-match'] === s.marke) return raus(304, {});
    const klein = s.klein && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    raus(200, { 'Content-Type': s.art, ...(klein && { 'Content-Encoding': 'gzip' }) }, klein ? s.klein : s.roh);
  } catch (e) {
    if (!(e instanceof Fehler)) console.error(url.pathname, e);
    if (!res.headersSent) raus(e.code >= 400 && e.code < 600 ? e.code : 500, { 'Content-Type': 'application/json' }, JSON.stringify({ fehler: e instanceof Fehler ? e.message : 'Da ist etwas schiefgegangen' }));
  }
}).listen(+U.PORT || 8930, () => console.log('Rollenkino mit Konto:', ADRESSE));
