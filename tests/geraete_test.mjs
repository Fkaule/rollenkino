// Bluetooth: verbinden, verlieren, wieder verbinden, mit einem nachgebauten Zwift Click. Alle Zeiten laufen 20-mal so schnell.
// Chrome am Mac vergisst ein Gerät, das länger als 3 min nicht gesucht wurde, sobald es abreißt: dann hilft nur das Auswahlfenster.
import assert from 'node:assert/strict';
const uhr = performance.now.bind(performance), spaeter = setTimeout, warte = ms => new Promise(r => spaeter(r, ms / 20));
performance.now = () => uhr() * 20;
globalThis.setTimeout = (f, ms) => spaeter(f, ms / 20);
globalThis.localStorage = { getItem: () => null, setItem() {} };

class Merkmal extends EventTarget {
  async startNotifications() { if (click.stolpert) { click.stolpert = false; throw new Error('GATT operation failed'); } }
  async writeValueWithoutResponse() {}
  melde(...b) { this.value = new DataView(Uint8Array.from(b).buffer); this.dispatchEvent(new Event('characteristicvaluechanged')); }
}
let merkmale = {};
const click = Object.assign(new EventTarget(), { id: '1', name: 'Zwift Click', vergessen: false, stolpert: false });
click.gatt = { async connect() {
  if (click.vergessen) throw new Error('Bluetooth Device is no longer in range.');
  return { getPrimaryService: async u => { if (!u.startsWith('00000001-19ca')) throw new Error('fehlt'); return { getCharacteristic: async c => merkmale[c[7]] ||= new Merkmal() }; } };
} };
const abreissen = () => { merkmale = {}; click.dispatchEvent(new Event('gattserverdisconnected')); };
Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => { click.vergessen = false; return click; } } });   // das Fenster sucht und findet es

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
process.exit(0);
