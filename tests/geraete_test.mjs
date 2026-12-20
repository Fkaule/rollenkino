// Bluetooth: verbinden, verlieren, wieder verbinden, mit einem nachgebauten Zwift Click. Alle Zeiten laufen 20-mal so schnell.
// Chrome am Mac vergisst ein Gerät, das länger als 3 min nicht gesucht wurde, sobald es abreißt: dann hilft nur das Auswahlfenster.
import assert from 'node:assert/strict';
const uhr = performance.now.bind(performance), spaeter = setTimeout, immer = setInterval, warte = ms => new Promise(r => spaeter(r, ms / 20));
let sprung = 0;                             // ms, um lange Pausen zu überspringen
performance.now = () => uhr() * 20 + sprung;
globalThis.setTimeout = (f, ms) => spaeter(f, ms / 20);
globalThis.setInterval = (f, ms) => immer(f, ms / 20);
globalThis.localStorage = { getItem: () => null, setItem() {} };

class Merkmal extends EventTarget {
  geschrieben = [];
  async startNotifications() { if (click.stolpert) { click.stolpert = false; throw new Error('GATT operation failed'); } }
  async writeValueWithoutResponse(b) { this.geschrieben.push([...b].join(' ')); }
  melde(...b) { this.value = new DataView(Uint8Array.from(b).buffer); this.dispatchEvent(new Event('characteristicvaluechanged')); }
}
let merkmale = {};
const click = Object.assign(new EventTarget(), { id: '1', name: 'Zwift Click', vergessen: false, stolpert: false });
click.gatt = { async connect() {
  if (click.vergessen) throw new Error('Bluetooth Device is no longer in range.');
  return { getPrimaryService: async u => { if (!u.startsWith('00000001-19ca')) throw new Error('fehlt'); return { getCharacteristic: async c => merkmale[c[7]] ||= new Merkmal() }; } };
} };
const abreissen = () => { merkmale = {}; click.dispatchEvent(new Event('gattserverdisconnected')); };
let gewaehlt = click;
Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => { gewaehlt.vergessen = false; return gewaehlt; } } });   // das Fenster sucht und findet es

const { werte, weg, beiSchalten, schaltungVerbinden, funkVerlauf } = await import('../js/geraete.js');
let gang = 0; beiSchalten(r => { gang += r; });
const einGang = text => { const g = gang; merkmale[2].melde(0x37, 8, 0, 16, 1); merkmale[2].melde(0x37, 8, 0, 16, 1); merkmale[2].melde(0x37, 8, 1, 16, 1); assert.equal(gang, g + 1, text); };

await schaltungVerbinden(); assert.equal(werte.schaltung, 'Zwift Click'); einGang('gedrückt gehalten schaltet einen Gang');
abreissen(); await warte(200); assert.deepEqual([werte.schaltung, weg()], ['Zwift Click', undefined], 'kurzer Abriss: sofort wieder verbunden'); einGang('nach dem Abriss');
click.stolpert = true; abreissen(); await warte(1000); assert.equal(werte.schaltung, '', 'halb eingerichtet zählt nicht');
await warte(3500); assert.equal(werte.schaltung, 'Zwift Click', 'zweiter Versuch'); einGang('nach dem Stolpern');
click.vergessen = true; abreissen(); await warte(1000); assert.equal(weg(), undefined, 'erst einmal abwarten');
await warte(9000); assert.deepEqual([werte.schaltung, weg()], ['', 'schaltung'], 'vergessen: die Seite bietet den Knopf an');
await schaltungVerbinden(); assert.deepEqual([werte.schaltung, weg()], ['Zwift Click', undefined], 'über das Fenster wieder da'); einGang('nach dem Fenster');
await warte(4000); einGang('die alte Suche meldet sich nicht noch einmal an');
assert.match(funkVerlauf(), /schaltung weg.*no longer in range.*schaltung verbunden, Zwift Click$/);
console.log('Wiederverbinden in Ordnung');

// Click v2 aus zwei Teilen. Der linke meldet jede Taste des rechten noch einmal. Wach bleiben beide nur, wenn beide verbunden sind und der linke laufend ein „RideOn“ bekommt
// (gemessen von den Projekten zwiftboard und click2whoosh, hier nachgestellt).
click.vergessen = true; abreissen();
const teil = id => {
  const t = Object.assign(new EventTarget(), { id, name: 'Zwift Click', m: {} });
  t.gatt = { connect: async () => ({ getPrimaryService: async u => { if (!u.startsWith('0000fc82')) throw new Error('fehlt'); return { getCharacteristic: async c => t.m[c[7]] ||= new Merkmal() }; } }) };
  t.ab = () => { t.m = {}; t.dispatchEvent(new Event('gattserverdisconnected')); };
  return t;
};
const rechts = teil('r'), links = teil('l'), PLUS = 0x1000, MINUS = 0x100, B = 0x20;
const halte = (t, maske = 0) => { let x = 0xffffffff - maske; const b = [0x23, 8]; while (x > 127) { b.push(x % 128 + 128); x = Math.floor(x / 128); } t.m[2].melde(...b, x); };
const gaenge = async (soll, text, f) => { const g = gang; await f(); await warte(1000); assert.equal(gang - g, soll, text); };
gewaehlt = rechts; await schaltungVerbinden(); gewaehlt = links; await schaltungVerbinden();
assert.equal(werte.schaltung, 'Zwift Click, 2 Teile');
await gaenge(1, 'rechts +, links meldet es kurz danach auch', async () => { halte(rechts, PLUS); await warte(40); halte(links, PLUS); halte(rechts); await warte(40); halte(links); });
await gaenge(1, 'links meldet es zuerst', async () => { halte(links, PLUS); halte(links); await warte(40); halte(rechts, PLUS); halte(rechts); });
await gaenge(2, 'zweimal schnell hintereinander', async () => { for (let i = 0; i < 2; i++) { halte(rechts, PLUS); halte(links, PLUS); await warte(80); halte(rechts); halte(links); await warte(120); } });
await gaenge(-1, 'B am rechten Teil', async () => { halte(rechts, B); halte(links, B); halte(rechts); halte(links); });
await gaenge(-1, 'minus am linken Teil', async () => { halte(links, MINUS); halte(links); });
const RIDEON = '82 105 100 101 79 110', an = t => t.m[3].geschrieben;
assert.deepEqual(an(links).slice(0, 4), [RIDEON + ' 2 3', '0 8 0', '0 8 16', RIDEON], 'Anmeldung in drei Schritten, danach „RideOn“');
let n = an(links).length; await warte(30000); assert(Math.abs(an(links).length - n - 10) <= 1, `alle 3 s ein „RideOn“: ${an(links).length - n}`);
links.ab(); await warte(1000); n = an(links).length; await warte(30000); assert(Math.abs(an(links).length - n - 10) <= 1, `nach dem Abriss weiter genau einmal: ${an(links).length - n}`);
sprung += 11 * 60000; await warte(4000); n = an(links).length; await warte(30000); assert.equal(an(links).length, n, 'nach 10 min ohne Tritt und Taste dürfen sie schlafen');
halte(rechts, PLUS); halte(rechts); await warte(7000); assert(an(links).length > n, 'eine Taste rechts weckt beide');
const zustand = n => links.m[2].melde(0xff, 5, 0, 0xea, 5, 18, 10, 12, ...'ABCDEF123456'.split('').map(c => c.charCodeAt(0)), 16, n, 24, 15);
zustand(0); assert.equal(werte.gesperrt, false); zustand(1); assert.equal(werte.gesperrt, true, 'Zwift sperrt den linken Teil');
rechts.ab(); await warte(1000); assert.equal(werte.gesperrt, true, 'der rechte ändert daran nichts');
links.ab(); await warte(1000); assert.equal(werte.gesperrt, false); assert.match(funkVerlauf(), /schaltung weg.*schaltung links weg/);
console.log('Click v2 mit zwei Teilen in Ordnung');
process.exit(0);
