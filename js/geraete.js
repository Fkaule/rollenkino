// Bluetooth: Smart-Trainer (FTMS, z. B. Kickr Core) mit ERG-Vorgabe und Pulsgurt. Dazu ein Simulator zum Ausprobieren.

import { tasten, gesperrt, uebersetzung } from './gaenge.js';

// echt: echte Übersetzung des Rads, geglättet aus Tempo und Trittfrequenz des Trainers; taste: zuletzt gedrückt, zum Ausprobieren
export const werte = { watt: null, kad: null, hf: null, echt: null, trainer: '', gurt: '', schaltung: '', taste: '', gesperrt: false, erg: false, sim: false };
const hoerer = new Set();
export const beiAenderung = f => hoerer.add(f);
const melde = () => hoerer.forEach(f => f());

// Kennungen ausgeschrieben: Bluefy (iPhone) nimmt keine Zahlen, sonst kommt kein Auswahlfenster
const uuid = n => '0000' + n.toString(16) + '-0000-1000-8000-00805f9b34fb';
const FTMS = uuid(0x1826), BIKE = uuid(0x2ad2), PUNKT = uuid(0x2ad9), LEISTUNG = uuid(0x1818), LEISTUNG_MESS = uuid(0x2a63);
let punkt = null, wunsch, gesendet, beschaeftigt = false, gehoert = 0;

// Indoor Bike Data: erst ein Flag-Wort, dann nur die Felder, die die Flags ankündigen, in fester Reihenfolge
function bikeDaten(d) {
  const f = d.getUint16(0, true);
  let o = 2, kmh = null;
  if (!(f & 0x01)) { kmh = d.getUint16(o, true) / 100; o += 2; }   // Geschwindigkeit
  if (f & 0x02) o += 2;                                     // mittlere Geschwindigkeit
  if (f & 0x04) {
    werte.kad = Math.round(d.getUint16(o, true) / 2); o += 2;
    const r = uebersetzung(kmh, werte.kad);
    if (r) werte.echt = werte.echt ? werte.echt + (r - werte.echt) * 0.1 : r;
  }
  if (f & 0x08) o += 2;                                     // mittlere Trittfrequenz
  if (f & 0x10) o += 3;                                     // Strecke
  if (f & 0x20) o += 2;                                     // Widerstand
  if (f & 0x40) { werte.watt = Math.max(0, d.getInt16(o, true)); gehoert = performance.now(); }
}

async function trainerEinrichten(server) {
  punkt = null; werte.erg = beschaeftigt = false;
  let ftms = null, leistung = null;
  try { ftms = await server.getPrimaryService(FTMS); } catch {}
  try { leistung = await (await server.getPrimaryService(LEISTUNG)).getCharacteristic(LEISTUNG_MESS); } catch {}
  if (!ftms && !leistung) throw new Error('Das Gerät meldet keine Leistung.');
  if (leistung) {
    leistung.addEventListener('characteristicvaluechanged', e => { werte.watt = Math.max(0, e.target.value.getInt16(2, true)); gehoert = performance.now(); });
    await leistung.startNotifications();
  }
  if (!ftms) return;
  const bike = await ftms.getCharacteristic(BIKE);
  bike.addEventListener('characteristicvaluechanged', e => bikeDaten(e.target.value));
  await bike.startNotifications();
  try {                                                     // Steuerung: ohne sie gibt es nur Messwerte, kein ERG
    const p = await ftms.getCharacteristic(PUNKT);
    await p.startNotifications();
    await p.writeValueWithResponse(Uint8Array.of(0x00));    // Kontrolle anfordern
    try { await p.writeValueWithResponse(Uint8Array.of(0x07)); } catch {}   // Start, manche Trainer wollen das
    punkt = p; werte.erg = true; gesendet = undefined; senden();
  } catch {}
}

async function gurtEinrichten(server) {
  const ch = await (await server.getPrimaryService('heart_rate')).getCharacteristic('heart_rate_measurement');
  ch.addEventListener('characteristicvaluechanged', e => { const d = e.target.value; werte.hf = d.getUint8(0) & 1 ? d.getUint16(1, true) : d.getUint8(1); });
  await ch.startNotifications();
}

// Zwift Click, Play und Ride: anmelden mit „RideOn“, danach melden sie ihre Tasten im Klartext. Click v2 und Play bestehen aus zwei Teilen, jeder wird einzeln verbunden.
const ZWIFT = '00000001-19ca-4651-86e5-fa29dcdd09d1', ZWIFT_NEU = uuid(0xfc82), zwiftTeil = n => `0000000${n}-19ca-4651-86e5-fa29dcdd09d1`;
// Click v2: Der rechte Teil allein schläft gut 1 min nach dem letzten Tastendruck ein, egal was man ihm schickt. Ist auch der linke verbunden, bleiben beide wach, solange der
// linke alle 3 s ein „RideOn“ bekommt. Gemessen vom Projekt zwiftboard, von dort auch die Anmeldung in drei Schritten.
let schaltet = () => {}, letzter = {}, getan = 0;           // letzter gezählter Druck: { g, k, um }; getan: zuletzt getreten, geschaltet oder verbunden
export const beiSchalten = f => { schaltet = f; };          // bekommt 1 (schwerer) oder -1 (leichter)

async function schalterEinrichten(server, g) {
  let dienst, neu = true;
  try { dienst = await server.getPrimaryService(ZWIFT_NEU); } catch { neu = false; dienst = await server.getPrimaryService(ZWIFT); }
  const click = /click/i.test(g.dev.name || ''), druck = await dienst.getCharacteristic(zwiftTeil(2)), antwort = await dienst.getCharacteristic(zwiftTeil(4));
  g.tasten = { plus: false, minus: false };  // die zuletzt gemeldeten, für jedes Teil einmal: so schaltet auch ein doppelt angemeldeter Leser nur einmal
  const lesen = e => {
    const v = e.target.value, d = new Uint8Array(v.buffer, v.byteOffset, v.byteLength), t = tasten(d, click);
    if (d[0] === 0xff) g.links = true;       // so meldet sich nur der linke Teil des Click v2
    if (gesperrt(d)) { werte.gesperrt = true; melde(); }
    if (!t) return;
    const um = performance.now();
    for (const [k, r] of [['plus', 1], ['minus', -1]]) {
      if (!t[k] || g.tasten[k]) continue;    // gehalten kommt dieselbe Meldung immer wieder: nur der Druck zählt
      getan = um;
      if (letzter.k === k && letzter.g !== g && um - letzter.um < 500) continue;   // der linke Teil des Click v2 meldet jede Taste des rechten noch einmal
      letzter = { g, k, um }; werte.taste = r > 0 ? '+' : '−'; schaltet(r); melde();
    }
    g.tasten = t;
  };
  druck.addEventListener('characteristicvaluechanged', lesen); antwort.addEventListener('characteristicvaluechanged', lesen);
  await druck.startNotifications(); await antwort.startNotifications();
  const gruss = [...'RideOn'].map(c => c.charCodeAt(0)), an = await dienst.getCharacteristic(zwiftTeil(3)), schreiben = b => an.writeValueWithoutResponse(Uint8Array.from(b));
  if (neu && click) {
    for (const b of [[...gruss, 2, 3], [0, 8, 0], [0, 8, 16]]) { await schreiben(b); await warte(100); }
    getan = performance.now(); clearInterval(g.takt);
    g.takt = setInterval(() => {
      if (werte.watt) getan = performance.now();
      if (performance.now() - getan < 6e5) schreiben(gruss).catch(() => {});   // 10 min nach dem letzten Tritt dürfen sie schlafen, sonst wäre die Batterie bald leer
    }, 3000);
  } else await schreiben(gruss);
}

// Gerät wählen (Fenster des Browsers), einrichten und verbunden halten
const geraete = new Map();                   // je Kennung eins: { dev, feld, bereit, weg: seit wann verloren, fehler }
const warte = ms => new Promise(r => setTimeout(r, ms)), frist = ms => warte(ms).then(() => { throw new Error('Das Gerät antwortet nicht.'); });

async function verbinden(optionen, einrichten, feld) {
  if (!navigator.bluetooth) throw new Error('Bluetooth geht nur in Chrome oder Edge.');
  const dev = await navigator.bluetooth.requestDevice(optionen);
  if (geraete.get(dev.id)?.dev !== dev) geraete.set(dev.id, halten({ dev, feld, bereit: false, weg: 0 }, einrichten));
  await Promise.race([geraete.get(dev.id).versuch(), frist(30000)]);
}

function halten(g, einrichten) {
  const { dev, feld } = g;
  const setzen = name => {
    g.bereit = !!name;
    const teile = [...geraete.values()].filter(x => x.feld === 'schaltung' && x.bereit);
    if (feld !== 'schaltung') werte[feld] = name;
    else werte.schaltung = teile.length ? teile[0].dev.name + (teile.length > 1 ? `, ${teile.length} Teile` : '') : '';
    melde();
  };
  // Mehrere Versuche dürfen zugleich auf das Gerät warten, eingerichtet wird je Verbindung nur einmal: sonst schaltete der Click doppelt
  let richtet = null;
  g.versuch = async () => {
    try {
      const server = await dev.gatt.connect();
      if (!g.bereit && geraete.get(dev.id) === g) await (richtet ||= Promise.race([einrichten(server, g), frist(15000)]).then(() => {
        g.weg = 0; g.fehler = ''; setzen(dev.name || 'verbunden');
        merke(`${feld} verbunden, ${(dev.name || '').replace(/[ :-]*[0-9A-F]{4,}$/i, '')}`);   // ohne Seriennummer
      }).finally(() => { richtet = null; }));
    } catch (err) {
      const text = err?.message || String(err);
      if (g.fehler !== text) merke(`${feld}: ${g.fehler = text}`);
      throw err;
    }
  };
  // Nach einem Abriss sofort neu verbinden. Chrome am Mac vergisst ein Gerät, das 3 min nicht mehr gesucht und gerade nicht verbunden ist:
  // connect() scheitert dann oder antwortet nie mehr, und nur das Auswahlfenster findet es wieder. Dafür gibt es in der Fahrt einen Knopf.
  let sucht = false;
  dev.addEventListener('gattserverdisconnected', async () => {
    clearInterval(g.takt);
    if (g.links) werte.gesperrt = false;
    if (g.bereit) { g.weg = performance.now(); merke(feld + (g.links ? ' links' : '') + ' weg'); }
    if (feld === 'trainer') { punkt = null; werte.erg = false; }
    if (feld === 'gurt') werte.hf = null;    // sonst bliebe die letzte Zahl stehen und zählte weiter
    setzen('');
    if (sucht) return;
    sucht = true;
    for (let k = 0; !g.bereit && geraete.get(dev.id) === g && (k < 100 || feld === 'schaltung'); k++) {   // die Controller schlafen ein und wachen erst beim nächsten Tastendruck auf
      if (k) await warte(3000);
      await Promise.race([g.versuch(), warte(10000)]).catch(() => {});
    }
    sucht = false;
  });
  return g;
}

// Was verloren ging und nach 3 s nicht von selbst wiederkam, das Wichtigste zuerst
export const weg = () => ['trainer', 'gurt', 'schaltung'].find(f => (f === 'schaltung' || !werte[f]) && [...geraete.values()].some(g => g.feld === f && g.weg && performance.now() - g.weg > 3000));

// Die letzten Ereignisse gehen bei „Fehler melden“ mit, sonst ist ein Abriss nicht zu verstehen. Sie überstehen das Neuladen nach der Fahrt
const funk = (() => { try { return JSON.parse(localStorage.getItem('rk-funk')) || []; } catch { return []; } })();
function merke(text) {
  funk.push([Date.now(), text]); funk.splice(0, funk.length - 12);
  localStorage.setItem('rk-funk', JSON.stringify(funk));
}
export const funkVerlauf = () => funk.filter(([am]) => Date.now() - am < 6 * 36e5)
  .reduceRight((s, [am, text]) => s.length > 320 ? s : `${new Date(am).toLocaleTimeString('de')} ${text}${s && ', '}${s}`, '');

export const trainerVerbinden = () => verbinden({ filters: [{ services: [FTMS] }, { services: [LEISTUNG] }], optionalServices: [FTMS, LEISTUNG] }, trainerEinrichten, 'trainer');
export const gurtVerbinden = () => verbinden({ filters: [{ services: ['heart_rate'] }] }, gurtEinrichten, 'gurt');
export const schaltungVerbinden = () => verbinden({ filters: ['Zwift Click', 'Zwift Play', 'Zwift Ride', 'Zwift SF2'].map(namePrefix => ({ namePrefix })), optionalServices: [ZWIFT, ZWIFT_NEU] }, schalterEinrichten, 'schaltung');

// ERG: Zielleistung in Watt, null gibt den Trainer wieder frei, 'frei' schaltet auf flache Straße (für Tests mit voller Kraft:
// Leistung über die Gänge, die Steuerung bleibt bei uns), 'g3.4' ist eine Steigung in % (virtuelle Gänge). Es zählt immer der letzte Wunsch.
async function senden() {
  if (!punkt || beschaeftigt || wunsch === gesendet || wunsch === undefined) return;
  beschaeftigt = true;
  const w = wunsch;
  // 0x11 Simulation: Wind 0, Steigung 1 % (in 0,01 %), Rollwiderstand 0,004, Luftwiderstand 0,51 kg/m
  const g = w === 'frei' ? 100 : typeof w === 'string' ? Math.round(w.slice(1) * 100) : 0;
  const befehl = w === null ? Uint8Array.of(0x01) : typeof w === 'string' ? Uint8Array.of(0x11, 0, 0, g & 0xFF, (g >> 8) & 0xFF, 40, 51) : Uint8Array.of(0x05, w & 0xFF, (w >> 8) & 0xFF);
  try {
    await punkt.writeValueWithResponse(befehl);
    if (w === null) await punkt.writeValueWithResponse(Uint8Array.of(0x00));   // das Freigeben nimmt uns die Kontrolle, für später wieder anfordern
    gesendet = w;
  } catch {}
  beschaeftigt = false;
  if (wunsch !== gesendet) setTimeout(senden, 500);
}
export function zielSetzen(watt) { wunsch = watt; senden(); }

// Kommt keine Leistung mehr an, gilt der Wert nicht weiter
setInterval(() => { if (!werte.sim && werte.watt !== null && performance.now() - gehoert > 4000) werte.watt = werte.kad = null; }, 1000);

// Simulator: tritt die Vorgabe mit etwas Streuung, der Puls folgt träge
export function simStarten(ziel, ftp) {
  werte.sim = true; werte.hf = 95; werte.watt = 0;
  const lauf = setInterval(() => {
    if (werte.trainer) { werte.sim = false; if (!werte.gurt) werte.hf = null; return clearInterval(lauf); }   // unterwegs doch noch verbunden
    const z = ziel();
    werte.watt = Math.max(0, Math.round(werte.watt + (z - werte.watt) * 0.5 + (Math.random() - 0.5) * 8));
    werte.kad = 85 + Math.round((Math.random() - 0.5) * 6);
    if (!werte.gurt) werte.hf = Math.round((werte.hf + (95 + 78 * werte.watt / ftp - werte.hf) / 30) * 10) / 10;
  }, 1000);
}
