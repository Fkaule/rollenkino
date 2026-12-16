// Empfänger für Fehler und Wünsche aus Rollenkino. GitHub Pages kann nichts speichern, deshalb dieser kleine Dienst auf Fly.io.
// Nimmt nur entgegen und gibt nichts heraus: gelesen wird mit meldungen/holen.sh. IP-Adressen werden nicht gespeichert.
import { createServer } from 'node:http';
import { appendFileSync, existsSync, statSync } from 'node:fs';

const DATEI = process.env.DATEI || 'meldungen.jsonl';
const ERLAUBT = new Set(['https://fkaule.github.io', 'https://rollenkino.fly.dev', 'http://localhost:8925', 'http://127.0.0.1:8925']);
const JE_ADRESSE = 5, FENSTER = 10 * 60e3, HOECHSTENS = 5e6;   // Meldungen je Adresse in 10 min, Größe der Datei in Byte
const zuletzt = new Map();

function zuViele(adresse) {
  const jetzt = Date.now();
  for (const [a, zeiten] of zuletzt) if (jetzt - zeiten.at(-1) > FENSTER) zuletzt.delete(a);
  const zeiten = (zuletzt.get(adresse) || []).filter(t => jetzt - t < FENSTER);
  if (zeiten.length >= JE_ADRESSE) return true;
  zuletzt.set(adresse, [...zeiten, jetzt]);
  return false;
}
const text = (wert, laenge) => typeof wert === 'string' ? wert.trim().slice(0, laenge) : '';

createServer((req, res) => {
  const herkunft = req.headers.origin;
  const antwort = (code, daten) => {
    res.writeHead(code, { 'Content-Type': 'application/json', Vary: 'Origin', ...(ERLAUBT.has(herkunft) && { 'Access-Control-Allow-Origin': herkunft }) });
    res.end(JSON.stringify(daten));
  };
  if (req.method !== 'POST' || req.url !== '/melden') return antwort(404, { fehler: 'unbekannt' });
  if (!ERLAUBT.has(herkunft)) return antwort(403, { fehler: 'abgelehnt' });
  const teile = []; let laenge = 0;
  req.on('data', t => { laenge += t.length; if (laenge > 16384) req.destroy(); else teile.push(t); });
  req.on('end', () => {
    let m; try { m = JSON.parse(Buffer.concat(teile).toString()); } catch { return antwort(400, { fehler: 'unlesbar' }); }
    if (m?.webseite) return antwort(200, { ok: true });         // unsichtbares Feld: füllt nur ein Automat aus
    const eintrag = {
      zeit: new Date().toISOString(), art: m?.art === 'wunsch' ? 'wunsch' : 'fehler', text: text(m?.text, 3000), name: text(m?.name, 60), kontakt: text(m?.kontakt, 120),
      training: text(m?.training, 40), bluetooth: m?.bluetooth === true, fehler: text(m?.fehler, 500), browser: text(req.headers['user-agent'], 300),
    };
    if (eintrag.text.length < 3) return antwort(400, { fehler: 'leer' });
    if (zuViele(req.headers['fly-client-ip'] || req.socket.remoteAddress)) return antwort(429, { fehler: 'zu viele' });
    if (existsSync(DATEI) && statSync(DATEI).size > HOECHSTENS) return antwort(507, { fehler: 'voll' });
    try { appendFileSync(DATEI, JSON.stringify(eintrag) + '\n'); } catch (e) { console.error(e); return antwort(500, { fehler: 'nicht gespeichert' }); }
    antwort(200, { ok: true });
  });
}).listen(+process.env.PORT || 8080);
