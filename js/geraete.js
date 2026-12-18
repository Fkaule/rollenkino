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

async function trainerEinrichten(dev) {
  const server = await dev.gatt.connect();
  punkt = null; werte.erg = false;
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

async function gurtEinrichten(dev) {
  const server = await dev.gatt.connect();
  const ch = await (await server.getPrimaryService('heart_rate')).getCharacteristic('heart_rate_measurement');
  ch.addEventListener('characteristicvaluechanged', e => { const d = e.target.value; werte.hf = d.getUint8(0) & 1 ? d.getUint16(1, true) : d.getUint8(1); });
  await ch.startNotifications();
}

// Zwift Click, Play und Ride: anmelden mit „RideOn“, danach melden sie ihre Tasten im Klartext. Click v2 und Play bestehen aus zwei Teilen, jeder wird einzeln verbunden.
const ZWIFT = '00000001-19ca-4651-86e5-fa29dcdd09d1', ZWIFT_NEU = uuid(0xfc82), zwiftTeil = n => `0000000${n}-19ca-4651-86e5-fa29dcdd09d1`;
const schalter = new Set();
let schaltet = () => {};
export const beiSchalten = f => { schaltet = f; };          // bekommt 1 (schwerer) oder -1 (leichter)

async function schalterEinrichten(dev) {
  const server = await dev.gatt.connect();
  let dienst, neu = true;
  try { dienst = await server.getPrimaryService(ZWIFT_NEU); } catch { neu = false; dienst = await server.getPrimaryService(ZWIFT); }
  const click = /click/i.test(dev.name || ''), druck = await dienst.getCharacteristic(zwiftTeil(2)), antwort = await dienst.getCharacteristic(zwiftTeil(4));
  let vor = { plus: false, minus: false };
  const lesen = e => {
    const v = e.target.value, d = new Uint8Array(v.buffer, v.byteOffset, v.byteLength), t = tasten(d, click);
    if (gesperrt(d)) { werte.gesperrt = true; melde(); }
    if (!t) return;
    for (const [k, r] of [['plus', 1], ['minus', -1]]) if (t[k] && !vor[k]) { werte.taste = r > 0 ? '+' : '−'; schaltet(r); melde(); }   // gehalten kommt dieselbe Meldung immer wieder: nur der Druck zählt
    vor = t;
  };
  druck.addEventListener('characteristicvaluechanged', lesen); antwort.addEventListener('characteristicvaluechanged', lesen);
  await druck.startNotifications(); await antwort.startNotifications();
  const gruss = [...'RideOn'].map(c => c.charCodeAt(0));
  await (await dienst.getCharacteristic(zwiftTeil(3))).writeValueWithoutResponse(Uint8Array.from(neu && click ? [...gruss, 2, 3] : gruss));
  werte.gesperrt = false;
}

// Gerät wählen (Fenster des Browsers), verbinden und bei Abbruch der Verbindung von selbst wieder suchen
async function verbinden(optionen, einrichten, feld) {
  if (!navigator.bluetooth) throw new Error('Bluetooth geht nur in Chrome oder Edge.');
  const dev = await navigator.bluetooth.requestDevice(optionen);
  const setzen = name => {
    if (feld !== 'schaltung') { werte[feld] = name; return; }
    name ? schalter.add(dev) : schalter.delete(dev);
    werte.schaltung = schalter.size ? [...schalter][0].name + (schalter.size > 1 ? `, ${schalter.size} Teile` : '') : '';
  };
  if (schalter.has(dev)) return;             // dasselbe Teil noch einmal gewählt
  let sucht = false;
  dev.addEventListener('gattserverdisconnected', async () => {
    setzen(''); if (feld === 'trainer') { punkt = null; werte.erg = false; }
    if (feld === 'gurt') werte.hf = null;    // sonst bliebe die letzte Zahl stehen und zählte weiter
    melde();
    if (sucht) return;
    sucht = true;
    for (let k = 0; (k < 100 || feld === 'schaltung') && !dev.gatt.connected; k++) {   // die Controller schlafen ein und wachen erst beim nächsten Tastendruck auf
      await new Promise(r => setTimeout(r, 3000));
      try { await einrichten(dev); setzen(dev.name || 'verbunden'); } catch {}
    }
    sucht = false; melde();
  });
  await einrichten(dev);
  setzen(dev.name || 'verbunden'); melde();
}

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
