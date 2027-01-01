// Konto, freiwillig: Anmeldung mit Google, Abgleich zwischen Geräten, Strava-Upload, Fahrten von Freunden. Gegenstück: konto/server.js.
// Auf GitHub Pages und lokal gibt es keinen Server dafür, dort führt der Knopf nur zur Fassung mit Konto.
import { KONTO } from './medien.js';
import { saeubern, zusammen } from './abgleich.js';
import { TRAININGS, profil } from './trainings.js';
import { blattEinrichten, blattZeigen, minuten } from './fahrtblatt.js';
import { fitnessHtml } from './formansicht.js';
import { dateiAblegen, dateiHolen, dateienLoeschen, fahrtVergessen } from './ablage.js';

const FLY = 'https://rollenkino.fly.dev', ANDERE = ['https://fkaule.github.io', 'http://localhost:8925', 'http://127.0.0.1:8925'];
const OFFEN = true;                          // zeigt auf Pages und lokal den Weg zur Fassung mit Konto
const $ = id => document.getElementById(id);
export const sicher = t => String(t).replace(/[&<>"']/g, z => `&#${z.charCodeAt(0)};`);   // Namen stammen von anderen Nutzern
let ich = null, app = null;                  // app: { stand(), setzen(stand), leeren(), waehlen(training) }
let privat = null;                           // js/privat.js, eigene Ergänzungen, die nicht im Repo stehen. Fehlt sie, läuft alles ohne

async function ruf(weg, daten = {}, mehr = {}) {
  const r = await fetch('/api/' + weg, { method: 'POST', body: daten instanceof Blob ? daten : JSON.stringify(daten), signal: AbortSignal.timeout(60000), ...mehr });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 401) { ich = null; zeigen(); } throw Object.assign(new Error(d.fehler || 'Der Server antwortet nicht'), { code: r.status }); }
  return d;
}

// ---------- Abgleich ----------
let unterwegs = false, nochmal = false, uhr = 0;
export async function abgleichenJetzt() {      // wirft, wenn der Server es nicht bestätigt
  const eigen = app.stand(), text = JSON.stringify(eigen);
  const r = await ruf('stand', eigen, { keepalive: text.length < 6e4 });   // geht auch noch raus, wenn die Seite gerade geschlossen wird
  app.setzen(zusammen(r, app.stand()));      // inzwischen kann sich hier etwas geändert haben
}
export async function abgleichen() {
  if (!ich?.name) return;
  if (unterwegs) { nochmal = true; return; }
  unterwegs = true;
  try { await abgleichenJetzt(); } catch {} finally { unterwegs = false; }
  if (nochmal) { nochmal = false; abgleichen(); }
}
export const baldAbgleichen = () => { clearTimeout(uhr); uhr = setTimeout(abgleichen, 1500); };

// ---------- Fahrten: erst in eine Liste im Browser, dann zum Server, damit ohne Netz keine verloren geht ----------
const warteliste = () => { try { return JSON.parse(localStorage.getItem('rk-fahrten')) || []; } catch { return []; } };
const wartelisteSetzen = l => localStorage.setItem('rk-fahrten', JSON.stringify(l));
async function senden() {
  for (const f of warteliste().filter(f => f.nutzer === ich?.id)) {
    try { await ruf('fahrt', f); } catch (e) { if (e.code !== 400) return; }
    wartelisteSetzen(warteliste().filter(x => JSON.stringify(x) !== JSON.stringify(f)));
  }
}
// Watt, Puls, Verlauf und Fitness der eigenen Fahrten bleiben in diesem Browser, zum Server geht nur, was Freunde sehen dürfen
const eigeneWerte = () => { try { return JSON.parse(localStorage.getItem('rk-fahrtwerte')) || {}; } catch { return {}; } };
const eigeneWerteSetzen = w => { try { localStorage.setItem('rk-fahrtwerte', JSON.stringify(Object.fromEntries(Object.entries(w).sort((a, b) => b[0] - a[0]).slice(0, 30)))); } catch {} };   // voll: dann eben ohne
let letzte = null;
function ablegen() { wartelisteSetzen([...warteliste().filter(f => f.zeit !== letzte.zeit), letzte]); return senden(); }
export const kontoName = () => ich?.name || '', kontoId = () => ich?.id || '';
export function bewertet(sterne) { if (letzte) { letzte.sterne = sterne; ablegen(); } }

const hochladen = async (zeit, datei) => (await ruf(`strava/hochladen?zeit=${zeit}&name=${encodeURIComponent(datei.name.replace(/\.fit$/, ''))}`, datei)).id;   // null: angenommen, aber noch in Arbeit
// Nach der Fahrt. echt: kein Simulator und mindestens fünf Minuten, sonst erscheint sie nicht in der Liste
export async function fahrtFertig(f, werte, echt, datei) {
  if (!ich?.name) return;
  abgleichen(); privat?.schluss(datei);
  if (echt) {
    dateiAblegen(ich.id, f.zeit, datei).then(() => fahrtVergessen(ich.id, f.zeit)).catch(() => {});   // zum späteren Hochladen, siehe wegeZeigen
    const { kurve, fitness, ...zahlen } = werte;
    eigeneWerteSetzen({ ...eigeneWerte(), [f.zeit]: werte });
    letzte = { ...f, ...(ich.werte && zahlen), ...(ich.werte > 1 && { kurve, fitness }), nutzer: ich.id }; await ablegen();
  }
  if (!ich?.strava.verbunden) return;
  const feld = $('e-strava'), knopf = $('e-strava-los');
  $('e-strava-hand').hidden = $('e-strava-tipp').hidden = true;
  const hoch = async () => {
    knopf.hidden = true; feld.hidden = false; feld.textContent = 'Wird zu Strava hochgeladen …';
    try {
      const id = await hochladen(f.zeit, datei);
      $('e-datei').hidden = true;
      if (id) feld.innerHTML = `In Strava gespeichert. <a href="https://www.strava.com/activities/${sicher(id)}" target="_blank" rel="noopener">In Strava ansehen</a>`;
      else feld.textContent = 'Strava hat die Datei und verarbeitet sie noch.';
    } catch (e) { feld.textContent = `${e.message}.`; knopf.textContent = 'Noch einmal zu Strava'; knopf.hidden = false; $('e-strava-hand').hidden = $('e-strava-tipp').hidden = false; }
  };
  knopf.onclick = hoch;
  knopf.textContent = 'Zu Strava hochladen'; knopf.hidden = false;   // ob die Fahrt zu Strava geht, entscheidet man am Ende selbst
}

// ---------- Anfeuern: Freunde sehen, wer gerade fährt, und rufen ihm etwas zu ----------
// Nur feste Zurufe, der Server kennt ihre Nummern. Wer fährt, sieht das Symbol mit dem Namen aufsteigen.
const symbol = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const RUFE = [
  ['Los geht’s', symbol('M14 1.500 4 13.500h6.500L9 22.500l11-13h-7z')],
  ['Stark', symbol('M2 10.500h4V21H2zM8 10.500 12.300 2c1.900 0 3.200 1.400 2.800 3.300L14.300 9H20a2 2 0 0 1 2 2.400l-1.500 8a2 2 0 0 1-2 1.600H8z')],
  ['Durchhalten', symbol('M12 21C5 16 2.500 12 2.500 8.300A4.800 4.800 0 0 1 12 6.500a4.800 4.800 0 0 1 9.500 1.800C21.500 12 19 16 12 21Z')],
  ['Gleich geschafft', symbol('M3 2h2v20H3zM6 3h4v3.500H6zM14 3h4v3.500h-4zM10 6.500h4V10h-4zM18 6.500h4V10h-4zM6 10h4v3.500H6zM14 10h4v3.500h-4z')],
];
const sichtbar = () => localStorage.getItem('rk-live') !== '0';
// Während der Fahrt alle 15 s, ohne training ist sie zu Ende. Zurück kommen die Zurufe seit dem letzten Mal: [{ von, was }]
export async function liveMelden(training, rest) {
  if (!ich?.name || !ich.freunde.length || !sichtbar()) return [];
  try { return (await ruf('live', training ? { training, rest } : {}, { keepalive: true })).jubel; } catch { return []; }
}
let regung = Date.now();                     // sieht längere Zeit niemand hin, fragt die Seite nicht weiter, dann darf der Server schlafen
for (const art of ['pointerdown', 'pointermove', 'keydown', 'scroll']) addEventListener(art, () => { const lange = Date.now() - regung > 6e5; regung = Date.now(); if (lange) nachsehen(); }, { passive: true });
const hinsehen = () => { regung = Date.now(); nachsehen(); };
async function nachsehen() {
  if (!ich?.name || !ich.freunde.length || document.hidden || $('start').hidden) return;
  let liste = [];
  if (Date.now() - regung < 6e5) try { liste = (await ruf('live/freunde')).faehrt; } catch {}
  $('f-live').hidden = !liste.length;
  $('f-live').innerHTML = liste.map(f => `<div data-id="${sicher(f.id)}"><p><b>${sicher(f.name)} fährt gerade</b><span>${sicher(TRAININGS.find(t => t.id === f.training)?.name || '')}, noch ${Math.ceil(f.rest / 60)} min</span></p>
    <p class="rufe">${RUFE.map(([name, bild], i) => `<button type="button" data-was="${i}">${bild}<i>${name}</i></button>`).join('')}</p></div>`).join('');
}
function anfeuernEinrichten() {
  $('f-live').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const text = b.querySelector('i'); b.disabled = true;
    try { await ruf('live/jubel', { id: b.closest('[data-id]').dataset.id, was: +b.dataset.was }); text.textContent = 'Zugerufen'; } catch (e) { text.textContent = e.message; }
    setTimeout(() => { text.textContent = RUFE[b.dataset.was][0]; b.disabled = false; }, 3000);
  });
  document.addEventListener('visibilitychange', hinsehen);
  setInterval(nachsehen, 30000); nachsehen();
}

// ---------- Mitteilung, wenn ein Freund losfährt: je Gerät, angezeigt von konto/mitteilung.js ----------
// rk-mitteilung: hier eingeschaltet. Ausschalten nimmt das Gerät nur vom Server: nach einer Abmeldung im Browser lehnt Google eine neue erst einmal ab
const abo = async () => (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription();
async function aboHolen() {                  // ein neues, wenn es hier noch keins gibt
  await navigator.serviceWorker.register('/mitteilung.js');
  return (await navigator.serviceWorker.ready).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: ich.ausweis });
}
// Beim Öffnen: Kennt der Server dieses Gerät nicht mehr, hat der Mitteilungsdienst es abgemeldet, dann hilft nur ein neues Abo. Sonst bliebe es stumm, obwohl der Schalter an ist
async function mitteilungPruefen() {
  const a = await abo(); if (a && (await ruf('geraet/da', a)).da) return;
  await a?.unsubscribe(); const neu = await aboHolen();   // das kann dauern
  if (localStorage.getItem('rk-mitteilung')) await ruf('geraet', neu);   // sonst inzwischen ausgeschaltet
}
async function mitteilungAus() { const a = await abo(); if (a) await ruf('geraet/weg', a); localStorage.removeItem('rk-mitteilung'); }
async function mitteilungEinrichten() {
  const haken = $('f-mitteilung').querySelector('input'), text = t => { $('f-mitteilung').querySelector('small').textContent = t; };
  const immer = 'Auf diesem Gerät, höchstens eine je Fahrt. Antippen führt zum Anfeuern.', iPhone = /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  haken.disabled = !('Notification' in window && 'PushManager' in window);
  if (haken.disabled) return text(iPhone ? 'Auf iPhone und iPad geht das als App: diese Seite in Safari öffnen und anmelden, auf „Teilen“ und „Zum Home-Bildschirm“ tippen, dann Rollenkino von dort öffnen und hier einschalten.' : 'Dieser Browser kann keine Mitteilungen anzeigen.');
  text(immer);
  haken.checked = !!localStorage.getItem('rk-mitteilung') && Notification.permission === 'granted';
  if (haken.checked) mitteilungPruefen().catch(async () => { if (!await abo()) haken.checked = false; });   // ohne Netz bleibt er an, dann klappt es beim nächsten Öffnen
  haken.addEventListener('change', async () => {
    const an = haken.checked; haken.disabled = true; text('Einen Moment …');
    try {
      if (an) {
        const ja = await Notification.requestPermission();   // als Erstes, sonst gilt der Klick am iPhone nicht mehr
        if (ja !== 'granted') throw new Error(ja === 'default' ? 'Ohne deine Erlaubnis geht es nicht' : `Mitteilungen sind hier gesperrt. Erlaube sie ${iPhone ? 'in den Einstellungen unter „Mitteilungen“, „Rollenkino“' : 'links neben der Adresse'}`);
        await ruf('geraet', { ...(await aboHolen()).toJSON(), probe: true }); localStorage.setItem('rk-mitteilung', '1');
        text('Gleich kommt eine zur Probe, manchmal dauert es eine Viertelminute. Nichts gesehen? Dann erlaube sie deinem Browser in den Einstellungen des Systems.' + (iPhone ? '' : ' Am Rechner muss der Browser dafür laufen, nur bei Safari nicht.'));
      } else { await mitteilungAus(); text(immer); }
    } catch (e) {
      haken.checked = !an;
      text((e.name === 'AbortError' ? 'Der Browser erreicht seinen Mitteilungsdienst nicht. In Brave muss dafür unter „Datenschutz“ der Schalter „Google-Services für Push-Benachrichtigungen“ an sein' : e.message) + '.');
    }
    haken.disabled = false;
  });
  navigator.serviceWorker.addEventListener('message', e => {   // angetippt, und die Seite war schon offen
    if (e.data !== 'freunde') return;
    if (!$('start').hidden && !document.body.classList.contains('angehalten')) app.reiter('freunde');
    hinsehen();
  });
}

// ---------- Anzeige ----------
export function wann(zeit) {
  const d = new Date(zeit * 1000), tag = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()), n = Math.round((tag(new Date()) - tag(d)) / 864e5);
  return n === 0 ? 'heute' : n === 1 ? 'gestern' : n < 7 ? d.toLocaleDateString('de', { weekday: 'long' }) : d.toLocaleDateString('de', { day: 'numeric', month: 'long' });
}
function zeigen() {
  $('b-konto').hidden = KONTO ? !ich && !zeigen.google : !OFFEN;
  $('b-konto').textContent = ich ? ich.name || 'Konto' : KONTO ? 'Anmelden' : 'Mit Konto nutzen';
  $('b-konto').classList.toggle('haupt', !ich);
  $('k-rein').hidden = !!ich; $('k-form').hidden = !ich; $('k-mehr').hidden = !ich?.name; $('k-fertig').hidden = !!ich?.name;
  document.querySelector('[data-r=freunde]').hidden = !ich?.name; if (!ich?.name && !$('t-freunde').hidden) { history.replaceState(null, '', location.pathname); app.reiter('training', false); }
  if (!ich) return;
  $('k-titel').textContent = ich.name ? 'Dein Konto' : 'Willkommen';
  if (document.activeElement !== $('k-form').wer) $('k-form').wer.value = ich.name || $('k-form').wer.value;
  if (ich.name) $('k-form').werte.checked = !!ich.werte;
  $('k-form').live.checked = sichtbar(); $('f-mitteilung').hidden = !ich.freunde.length;
  const s = ich.strava;
  $('k-strava').hidden = !s.da; $('k-strava-an').hidden = s.verbunden; $('k-strava-aus').hidden = !s.verbunden;
  $('k-freunde').innerHTML = ich.freunde.map(f => `<li><b>${sicher(f.name)}</b><button type="button" class="klein" data-weg="${sicher(f.id)}" data-name="${sicher(f.name)}">Entfernen</button></li>`).join('') || '<li class="hinweis">Noch niemand. Schick den Link zum Beispiel per Nachricht.</li>';

  // Fahrten: die eigenen und die der Freunde, neueste zuerst
  // Wochenvergleich nach Belastung: alle ab Montag, der Strich zeigt die Vorwoche
  const montag = new Date(); montag.setHours(0, 0, 0, 0); montag.setDate(montag.getDate() - (montag.getDay() + 6) % 7);
  const vorher = new Date(montag); vorher.setDate(vorher.getDate() - 7);
  const leute = new Map([[ich.id, { name: 'Du', n: 0, s: 0, p: 0, vor: 0 }], ...ich.freunde.map(f => [f.id, { name: f.name, n: 0, s: 0, p: 0, vor: 0 }])]);
  for (const f of ich.woche) { const w = leute.get(f.nutzer); if (!w) continue; if (f.zeit * 1000 >= montag) { w.n++; w.s += f.dauer; w.p += f.belastung; } else if (f.zeit * 1000 >= vorher) w.vor += f.belastung; }
  const alle = [...leute.values()].sort((a, b) => b.p - a.p || b.vor - a.vor), oben = Math.max(50, ...alle.flatMap(w => [w.p, w.vor]));
  $('f-woche').innerHTML = alle.map(w => `<div class="w-zeile${w.name === 'Du' ? ' du' : ''}"><span class="w-name">${sicher(w.name)}</span>
    <span class="w-balken"><i style="width:${w.p / oben * 100}%"></i>${w.vor ? `<b style="left:${w.vor / oben * 100}%" title="Vorwoche"></b>` : ''}</span>
    <span class="w-zahl">${w.n ? `${w.p} Punkte <small>${minuten(w.s)}, ${w.n} ${w.n === 1 ? 'Fahrt' : 'Fahrten'}</small>` : '<small>noch nicht</small>'}</span>
    <span class="w-vor">${w.vor ? `Vorwoche ${w.vor}` : ''}</span></div>`).join('');
  $('f-liste').innerHTML = ich.fahrten.slice(0, 20).map(f => {
    const ws = f.trainings.map(id => TRAININGS.find(w => w.id === id)).filter(Boolean), w = ws[0], eigen = f.nutzer === ich.id;
    if (!w) return '';
    return `<div class="gefahren"><button type="button" data-blatt="${f.zeit}" data-nutzer="${sicher(f.nutzer)}" title="Fahrt ansehen">
      <svg viewBox="0 -15 ${w.D} 175" preserveAspectRatio="none">${profil(w)}</svg>
      <small>${eigen ? 'Du' : sicher(f.name)}, ${wann(f.zeit)}${f.strava ? '<i>✓ Strava</i>' : ''}</small><b>${ws.map(x => x.name).join(' + ')}</b>
      <span>${minuten(f.dauer)} bei ${f.intensitaet} %${f.sterne ? ` · <span class="note">★ ${f.sterne}</span>` : ''}</span>
      <span>${[`${f.belastung} Punkte`, f.watt !== null && `${f.watt} W`, f.hf !== null && `Puls ${f.hf}`].filter(Boolean).join(' · ')}</span></button>
      ${eigen ? `<button type="button" class="zu" data-fahrt="${f.zeit}" aria-label="Fahrt aus der Liste nehmen" title="Aus der Liste nehmen">×</button>` : ''}</div>`;
  }).join('') || '<p class="hinweis">Hier stehen deine Fahrten und die deiner Freunde, ab der nächsten Fahrt.</p>';
}
// Eine Fahrt ansehen, die eigene oder die eines Freundes
function blatt(nutzer, zeit) {
  const f = ich.fahrten.find(f => f.nutzer === nutzer && f.zeit === zeit), eigen = nutzer === ich.id, d = { ...f, ...(eigen && eigeneWerte()[zeit]) };
  // Darunter bei eigenen Fahrten, was Freunde davon sehen, und der Weg zu mehr
  const zeigt = !eigen || !ich.freunde.length ? '' : f.verlauf ? 'Deine Freunde sehen das auch.' : f.watt !== null ? 'Deine Freunde sehen davon die Mittelwerte, aber weder Verlauf noch Fitness.' : 'Deine Freunde sehen davon Training, Dauer, Intensität, Belastung und Sterne.';
  wegeZeigen(eigen && f);
  $('bl-sicht').textContent = zeigt; $('bl-fuss').hidden = !zeigt; $('bl-zeigen').hidden = ich.werte > 1;
  $('bl-zeigen').textContent = ich.werte ? 'Ab der nächsten Fahrt auch Verlauf und Fitness zeigen' : 'Ab der nächsten Fahrt auch Watt, Puls, Verlauf und Fitness zeigen';
  blattZeigen(d, { kopf: `${eigen ? 'Du' : f.name}, ${wann(zeit)} um ${new Date(zeit * 1000).toLocaleTimeString('de', { hour: 'numeric', minute: '2-digit' })}`, fitness: fitnessHtml(d.fitness, eigen), holen: async () => (await ruf('fahrt/zeigen', { nutzer, zeit })).kurve });
}
// Steht die eigene Fahrt schon in Strava? Wenn nicht, geht es hier noch, dazu die Datei für Garmin. Sie liegt nur in dem Browser, mit dem gefahren wurde
let wege = null;                             // die Fahrt, deren Wege gerade gezeigt werden
async function wegeZeigen(f, text = '') {
  wege = f;
  for (const x of ['strava', 'hoch', 'verbinden', 'garmin']) $('bl-' + x).hidden = true;
  $('bl-stand').textContent = text;
  if (!f) return;
  const datei = await dateiHolen(ich.id, f.zeit).catch(() => null);
  if (wege !== f) return;
  $('bl-strava').hidden = !f.strava; $('bl-strava').href = `https://www.strava.com/activities/${f.strava}`;
  $('bl-garmin').hidden = !datei;
  if (!f.strava && datei && ich.strava.da) $(ich.strava.verbunden ? 'bl-hoch' : 'bl-verbinden').hidden = false;
  if (!f.strava && !datei) $('bl-stand').textContent = 'Die Datei für Strava und Garmin liegt nur auf dem Gerät, mit dem du gefahren bist (Fahrten ab 20.\u00a0Dezember).';
  const sagen = html => { if (wege !== f) return; $('bl-stand').innerHTML = html; $('bl-stand').scrollIntoView({ block: 'nearest' }); };
  $('bl-hoch').onclick = async () => {
    $('bl-hoch').hidden = true; sagen('Wird zu Strava hochgeladen …');
    try {
      if (!await hochladen(f.zeit, datei)) return sagen('Strava hat die Datei und verarbeitet sie noch.');
      await laden(); if (wege === f) wegeZeigen(ich.fahrten.find(x => x.nutzer === f.nutzer && x.zeit === f.zeit), 'In Strava gespeichert.');
    } catch (e) { sagen(sicher(e.message) + '.'); if (wege === f) $('bl-hoch').hidden = false; }
  };
  $('bl-garmin').onclick = () => {
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [datei] })) navigator.share({ files: [datei] }).catch(() => {});
    else Object.assign(document.createElement('a'), { href: URL.createObjectURL(datei), download: datei.name }).click();
    sagen('In Garmin Connect über <a href="https://connect.garmin.com/modern/import-data" target="_blank" rel="noopener">Daten importieren</a> hochladen.');
  };
  if (datei) privat?.blatt(datei, sagen);
}
async function laden() {
  try { const r = await (await fetch('/api/konto')).json(); ich = r.ich; zeigen.google = r.google; app?.tipps?.(ich?.filmtipps || []); } catch {}
  zeigen();
}

// ---------- Mehrere Konten in einem Browser ----------
// Was nur hier liegt und zur Person gehört, wartet unter ihrer Kennung, bis sie sich wieder anmeldet
const PERSOENLICH = ['rk-form', 'rk-pulsverlauf', 'rk-fahrtwerte', 'rk-uhr'];
function tauschen(alt, neu) {
  for (const k of PERSOENLICH) {
    const hier = localStorage.getItem(k), dort = localStorage.getItem(`${k}-${neu}`);
    if (hier) localStorage.setItem(`${k}-${alt}`, hier);
    dort ? localStorage.setItem(k, dort) : localStorage.removeItem(k);
    localStorage.removeItem(`${k}-${neu}`);
  }
}

// ---------- Einrichten ----------
const MELDUNG = {
  'anmeldung-abgebrochen': 'Die Anmeldung wurde abgebrochen.', 'anmeldung-fehler': 'Das hat nicht geklappt, versuch es gleich noch einmal.', 'strava-abgebrochen': 'Strava wurde nicht verbunden.',
  'strava-ohne-recht': 'Ohne das Recht zum Hochladen geht es nicht. Lass den Haken bei Strava bitte gesetzt.', 'strava-verbunden': 'Strava ist verbunden. Hochladen kannst du am Ende einer Fahrt oder später unter „Freunde“ auf ihrer Karte.',
};
const sagen = text => { $('k-stand').textContent = text; };
const tun = (fkt, danach) => async (...a) => { sagen(''); try { await fkt(...a); await laden(); if (danach) sagen(danach); } catch (e) { sagen(e.message + '.'); } };

export async function kontoEinrichten(schnitt) {
  app = schnitt;
  const fenster = $('konto'), form = $('k-form');
  const oeffnen = () => { fenster.showModal(); fenster.focus(); };   // sonst bekäme das Schließen-Kreuz den Rahmen
  fenster.querySelector('.zu').addEventListener('click', () => fenster.close());

  if (!KONTO) {                              // Pages oder lokal: in die Fassung mit Konto wechseln und den Stand dorthin mitgeben
    zeigen();
    $('k-google').removeAttribute('href'); $('k-google').textContent = 'Fassung mit Konto öffnen';
    $('k-google').addEventListener('click', () => open(FLY));
    $('b-konto').addEventListener('click', () => { sagen(''); oeffnen(); });
    addEventListener('message', e => {
      if (e.origin === FLY && e.data === 'rk-umzug') e.source.postMessage({ rk: Object.fromEntries(['rk-einstellungen', 'rk-videos', 'rk-merker', 'rk-stellen', 'rk-vergessen', 'rk-bewertungen'].map(k => [k, localStorage.getItem(k)])) }, FLY);
    });
    return;
  }
  // Von der Fassung ohne Konto gekommen: gesehene Videos und Sterne dazunehmen, Einstellungen nur, wenn es hier noch keine gibt
  const neu = !localStorage.getItem('rk-einstellungen');
  const umziehen = rk => {
    const d = k => { try { return JSON.parse(rk['rk-' + k]) || {}; } catch { return {}; } }, m = d('merker');
    const stellen = { ...(m.quelle && { [m.quelle]: { id: '', zeit: m.zeit, titel: m.titel, am: 0 } }), ...d('stellen') };
    sessionStorage.setItem('rk-umzug', '1'); sessionStorage.removeItem('rk-umzug-daten');
    app.setzen(zusammen(saeubern({ videos: d('videos'), stellen, vergessen: +rk['rk-vergessen'] || 0, bewertungen: d('bewertungen') }), app.stand()));
    if (neu && typeof rk['rk-einstellungen'] === 'string') { localStorage.setItem('rk-einstellungen', rk['rk-einstellungen']); location.reload(); } else abgleichen();
  };
  const daten = sessionStorage.getItem('rk-umzug-daten');             // vor der Anmeldung angekommen, siehe konto/tor.js
  if (daten) umziehen(JSON.parse(daten));
  else if (window.opener && !sessionStorage.getItem('rk-umzug')) {    // war schon angemeldet
    addEventListener('message', e => { if (ANDERE.includes(e.origin) && e.source === window.opener && e.data?.rk) umziehen(e.data.rk); });
    for (const o of ANDERE) window.opener.postMessage('rk-umzug', o);
  }

  const marke = location.hash.slice(1); if (marke && !$('t-' + marke)) history.replaceState(null, '', location.pathname);
  if (marke.startsWith('freund=')) sessionStorage.setItem('rk-freund', marke.slice(7));
  await laden();
  const zuletzt = localStorage.getItem('rk-nutzer');
  if (ich && zuletzt !== ich.id) {           // ein anderes Konto als zuletzt in diesem Browser: nichts vermischen
    if (zuletzt) { tauschen(zuletzt, ich.id); app.leeren(); localStorage.removeItem('rk-mitteilung'); await (await abo())?.unsubscribe(); }
    localStorage.setItem('rk-nutzer', ich.id);
  }
  if (ich) import('./privat.js').then(p => { p.einrichten(); privat = p; }, () => {});

  const erlaubt = () => form.werte.checked ? ich.werte || 2 : 0;       // eine Erlaubnis von früher (1) bleibt, wie sie ist
  $('b-konto').addEventListener('click', () => { sagen(''); oeffnen(); });
  form.addEventListener('submit', e => { e.preventDefault(); tun(async () => { await ruf('ich', { name: form.wer.value, werte: erlaubt() }); await laden(); await abgleichen(); einladung(); if (!sessionStorage.getItem('rk-freund')) fenster.close(); })(); });
  form.addEventListener('change', e => {
    if (e.target === form.live) { localStorage.setItem('rk-live', form.live.checked ? '1' : '0'); return; }
    if (!ich?.name) return;                  // beim ersten Mal erst mit dem Knopf
    if (e.target === form.werte && !form.werte.checked && !confirm('Watt, Puls, Verlauf und Fitness aller Fahrten werden vom Server gelöscht. Freunde sehen sie dann nicht mehr.')) { form.werte.checked = true; return; }
    tun(() => ruf('ich', { name: form.wer.value, werte: erlaubt() }), e.target.type === 'text' ? 'Name gespeichert.' : '')();
  });
  $('k-strava-aus').addEventListener('click', tun(() => ruf('strava/trennen'), 'Strava ist getrennt.'));
  $('k-raus').addEventListener('click', tun(async () => { await abgleichen(); await mitteilungAus(); await ruf('abmelden'); location.reload(); }));
  $('k-loeschen').addEventListener('click', tun(async () => {
    if (!confirm('Konto löschen? Gespeicherte Stellen, Fahrten und Freunde verschwinden vom Server, die Messungen der Analyse auch aus diesem Browser. Das lässt sich nicht rückgängig machen. Was in Strava liegt, bleibt dort.')) return;
    await mitteilungAus(); await ruf('konto/loeschen'); await dateienLoeschen(ich.id).catch(() => {}); await fahrtVergessen(ich.id).catch(() => {}); for (const k of ['rk-fahrten', ...PERSOENLICH]) localStorage.removeItem(k); location.reload();   // rk-nutzer bleibt: so fängt das nächste Konto hier leer an
  }));
  $('k-freunde').addEventListener('click', e => { const b = e.target.closest('[data-weg]'); if (b && confirm(`${b.dataset.name} entfernen? Ihr seht dann gegenseitig keine Fahrten mehr.`)) tun(() => ruf('freund/weg', { id: b.dataset.weg }))(); });
  for (const b of document.querySelectorAll('.b-einladen')) b.addEventListener('click', tun(async () => {
    const { link } = await ruf('einladung');
    if (!fenster.open) oeffnen();
    $('k-link').hidden = false; $('k-link').value = link; $('k-link').select();
    if (matchMedia('(pointer: coarse)').matches && navigator.share) await navigator.share({ title: 'Rollenkino', text: 'Fahr mit mir in Rollenkino:', url: link }).catch(() => {});
    else await navigator.clipboard.writeText(link).then(() => setTimeout(() => sagen('Link kopiert, er gilt sieben Tage' + (ich.gastgeber ? '.' : ', für alle, die schon ein Konto haben.'))), () => {});
  }));
  $('f-liste').addEventListener('click', e => {
    const b = e.target.closest('[data-blatt]'), w = e.target.closest('[data-fahrt]');
    if (b) blatt(b.dataset.nutzer, +b.dataset.blatt);
    if (w && confirm('Diese Fahrt aus der Liste nehmen? In Strava bleibt sie.')) tun(async () => { await ruf('fahrt/weg', { zeit: +w.dataset.fahrt }); const { [w.dataset.fahrt]: _, ...rest } = eigeneWerte(); eigeneWerteSetzen(rest); await dateienLoeschen(ich.id, +w.dataset.fahrt).catch(() => {}); })();
  });
  blattEinrichten(app.waehlen);
  $('bl-zeigen').addEventListener('click', async () => {
    const knopf = $('bl-zeigen'); knopf.disabled = true;
    try { await ruf('ich', { name: ich.name, werte: 2 }); await laden(); $('bl-sicht').textContent = 'Gespeichert. Ab der nächsten Fahrt sehen deine Freunde alles auf diesem Blatt. Abschalten kannst du es im Konto.'; knopf.hidden = true; } catch (e) { $('bl-sicht').textContent = e.message + '.'; }
    knopf.disabled = false;
  });

  // Jemand kam über einen Einladungslink
  async function einladung() {
    const code = sessionStorage.getItem('rk-freund'); if (!code || !ich?.name) return;
    sessionStorage.removeItem('rk-freund');
    try {
      const { name } = await ruf('einladung/zeigen', { code });
      if (confirm(`${name} möchte Fahrten mit dir teilen. Ihr seht dann gegenseitig, was ihr gefahren seid. Einverstanden?`)) { await ruf('einladung/annehmen', { code }); await laden(); }
      if (fenster.open) fenster.close();
    } catch (e) { if (!fenster.open) oeffnen(); sagen(e.message + '.'); }
  }
  if (MELDUNG[marke]) { sagen(MELDUNG[marke]); oeffnen(); }
  else if (ich && !ich.name) oeffnen();
  await abgleichen(); await senden(); await einladung();
  anfeuernEinrichten(); mitteilungEinrichten();
  if (warteliste().length === 0 && ich) laden();
}
