// Nachgestelltes Google und Strava und ein nachgestellter Mitteilungsdienst für die Tests, dazu der Start des echten Servers mit leerer Datenbank
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

export const mitteilungen = { da: [], code: 201, erst: [] };   // was beim Mitteilungsdienst ankam und was er antwortet, davor der Reihe nach die Codes aus erst (0: Verbindung bricht ab)
export const strava = { uploads: [], getrennt: 0, erneuert: 0, art: 'gut' };
export async function starten(port, vorher) {          // vorher: bereitet die Datenbank vor, bevor der Server startet
  const basis = `http://localhost:${port + 1}`, body = async req => { const t = []; for await (const x of req) t.push(x); return Buffer.concat(t); };
  const fremd = createServer(async (req, res) => {
    const u = new URL(req.url, basis), q = u.searchParams, json = (d, c = 200) => { res.writeHead(c, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(d)); };
    const weiter = felder => { const z = new URL(q.get('redirect_uri')); for (const [k, w] of Object.entries(felder)) z.searchParams.set(k, w); res.writeHead(302, { Location: z.href }); res.end(); };
    if (u.pathname === '/google') return weiter({ state: q.get('state'), code: Buffer.from(JSON.stringify({ sub: starten.sub, nonce: q.get('nonce'), c: q.get('code_challenge') })).toString('base64url') });
    if (u.pathname === '/google/tausch') {
      const f = new URLSearchParams((await body(req)).toString()), c = JSON.parse(Buffer.from(f.get('code'), 'base64url'));
      if (f.get('client_secret') !== 'g-geheim' || createHash('sha256').update(f.get('code_verifier')).digest('base64url') !== c.c) return json({ error: 'invalid_grant' }, 400);
      const t = d => Buffer.from(JSON.stringify(d)).toString('base64url');
      return json({ id_token: [t({}), t({ iss: 'https://accounts.google.com', aud: 'g-id', sub: c.sub, nonce: c.nonce, exp: Date.now() / 1000 + 3600 }), 'x'].join('.') });
    }
    if (u.pathname.startsWith('/geraet/')) { mitteilungen.da.push({ an: u.pathname.slice(8), kopf: req.headers, inhalt: await body(req) }); const code = mitteilungen.erst.shift() ?? mitteilungen.code; return code ? json({}, code) : req.socket.destroy(); }
    if (u.pathname === '/oauth/authorize') return weiter({ state: q.get('state'), code: 'abc', scope: strava.art === 'ohne' ? 'read' : 'read,' + q.get('scope') });
    if (u.pathname === '/oauth/token') {
      const f = new URLSearchParams((await body(req)).toString()); if (f.get('client_secret') !== 's-geheim') return json({}, 401);
      if (f.get('grant_type') === 'refresh_token') { strava.erneuert++; if (strava.art === 'widerrufen') return json({}, 400); }
      return json({ access_token: 'zugang', refresh_token: 'neu', expires_at: Math.round(Date.now() / 1000) + (strava.art === 'kurz' ? 10 : 21600) });
    }
    if (u.pathname === '/oauth/deauthorize') { strava.getrennt++; return json({}); }
    if (u.pathname === '/api/v3/uploads') {
      if (req.headers.authorization !== 'Bearer zugang') return json({}, 401);
      strava.uploads.push((await body(req)).toString('latin1'));
      return json({ id: 77, id_str: '77', error: null, activity_id: null }, 201);
    }
    if (u.pathname === '/api/v3/uploads/77') return json(strava.art === 'doppelt' ? { id: 77, error: 'fahrt.fit duplicate of <a href="/activities/987654321">x</a>' } : strava.art === 'kaputt' ? { id: 77, error: 'malformed' } : { id: 77, error: null, activity_id: 123456789 });
    json({}, 404);
  }).listen(port + 1);
  const ordner = mkdtempSync(tmpdir() + '/rollenkino-'), datei = ordner + '/test.sqlite'; vorher?.(datei);
  const kind = spawn(process.execPath, ['--no-warnings', 'konto/server.js'], {
    cwd: new URL('..', import.meta.url), stdio: ['ignore', 'pipe', 'inherit'],
    env: { PORT: port, ADRESSE: `http://localhost:${port}`, DATEI: datei, GOOGLE_ID: 'g-id', GOOGLE_SECRET: 'g-geheim', GOOGLE_AN: basis + '/google', GOOGLE_TAUSCH: basis + '/google/tausch', STRAVA: basis, STRAVA_ID: '1', STRAVA_SECRET: 's-geheim', SCHLUESSEL: 'test', DIENSTE: `^${basis}/geraet/`, PAUSEN: '300,50,50' },
  });
  await new Promise(r => kind.stdout.once('data', r));
  return { adresse: `http://localhost:${port}`, datei, ende: () => { kind.kill(); fremd.close(); fremd.closeAllConnections(); } };
}
starten.sub = '1';
