import { TRAININGS, STUFEN, KATEGORIEN, LAENGEN, MESS, segBei, profil, schilder, farbe, segFarbe } from './trainings.js';
import { werte, beiAenderung, trainerVerbinden, gurtVerbinden, schaltungVerbinden, beiSchalten, zielSetzen, simStarten, weg, funkVerlauf } from './geraete.js';
import { GAENGE, gangWatt, gangFuer, gangSteigung, ECHT } from './gaenge.js';
import { videoLaden, videoWechseln, video, musik, spektrum, piep, gemerkt, angefangen, videoStand, videoStandSetzen, videoStelle, istPlaylist, auswahl, quelleGueltig, quelleAuskunft, gesehenAnzahl, gesehenVergessen, spotifyGueltig, spotifyArt, spotifyAuskunft, liedStelle, LOKAL } from './medien.js';
import { titelZu } from './titel.js';
import { fitDatei, kennzahlen } from './fit.js';
import { fahrtBild } from './bild.js';
import { auswerten } from './test.js';
import { modell, zustand, schritt, messen, voraus, ohneVideo, lernen } from './puls.js';
import { formStand, formSetzen, fahrtMerken, fitness, jeWatt, messWatt, messung, auswertung } from './form.js';
import { analyseEinrichten, analyseZeigen, heuteZeigen } from './formansicht.js';
import { kurve as gefahreneKurve } from './fahrtblatt.js';
import { meldenEinrichten, fehlerMerken } from './melden.js';
import { auswahlEinrichten, uhr as filmUhr } from './auswahl.js';
import { filmeEinrichten, filmRest } from './filme.js';
import { zusammen } from './abgleich.js';
import { GEHT, kleinOeffnen, kleinZu, kleinZeigen, kleinMelden, kleinEnde } from './klein.js';
import { kontoEinrichten, abgleichen, abgleichenJetzt, baldAbgleichen, fahrtFertig, bewertet, kontoName, kontoId, liveMelden, RUFE, sicher, wann } from './konto.js';
import { fahrtSichern, offeneFahrten, fahrtVergessen } from './ablage.js';

const $ = id => document.getElementById(id);
const uhr = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const NAMEN = { w: 'Einfahren', p: 'Erholung', c: 'Ausfahren' };
const VORLAUF = 10, NACHLAUF = 20;           // Video aus: Sekunden vor dem Start eines Intervalls und, bei leichten Intervallen, danach
const TOUCH = matchMedia('(pointer: coarse)').matches;   // Handy und Tablet: Knöpfe statt Tasten
const QUER = matchMedia('(pointer: coarse) and (max-height: 500px) and (orientation: landscape)');   // Handy quer
const zielW = pct => Math.round(E.ftp * pct / 100 * S.bias);
// Vorgabe in Watt zu einem Stand aus segBei(). mess: Watt der Pulsmessung, dann folgt das gleiche Einfahren (fest) nicht der Intensität, sonst wäre der Puls nicht vergleichbar
const vorgabeW = (s, bias, mess) => s.seg.fest && mess ? mess * s.pct / MESS : E.ftp * s.pct / 100 * bias;
const vorgabe = l => l.frei ? 'mit voller Kraft' : `bei ${l.min === l.max ? zielW(l.min) : zielW(l.min) + ' bis ' + zielW(l.max)} W`;   // l: ein Lauf von Intervallen

// ---------- Einstellungen (bleiben im Browser, mit Konto kommen die aus APP zusätzlich auf den Server, nur ins eigene Konto) ----------
const APP = ['quelle', 'spotify', 'videoAus', 'pauseMin', 'erg', 'videoImmer', 'ftp', 'gewicht', 'grenze'];
const PERSON = { ftp: 200, grenze: 170, gewicht: 75, intensitaet: 100 };   // gehört zum Fahrer, ein anderes Konto im selben Browser beginnt wieder so
const E = { quelle: '', spotify: '', ...PERSON, erg: true, videoImmer: false, anderswo: false, bildVideo: false, skala: 100, gaenge: false, videoAus: 106, pauseMin: 90, film: null, training: 'sweetspot37', kategorie: 'Alle', laenge: '' };
try { Object.assign(E, JSON.parse(localStorage.getItem('rk-einstellungen'))); } catch {}
if (!TRAININGS.some(w => w.id === E.training)) E.training = 'sweetspot37';   // das gewählte Training gibt es nicht mehr
const sichern = () => localStorage.setItem('rk-einstellungen', JSON.stringify(E));
// Größe der Anzeige, je Gerät. Handy und Tablet: fester Viewport-Zoom, dann wächst alles mit und die Umschaltpunkte im CSS stimmen.
// Rechner (kennt keinen Viewport-Zoom): CSS-zoom über --skala für Startseite, Endseite und Fenster, in der Fahrt über --leiste für Meldungen und Knöpfe, über --zahlen für die Leiste.
const skala = () => Math.min(1.6, Math.max(0.7, (+E.skala || 100) / 100));
const VIEWPORT = document.querySelector('meta[name=viewport]').content;
function skalieren() {
  const z = skala();
  // Rechner: die Umschaltpunkte im CSS sehen die echte Fensterbreite, daher zweispaltig mindestens 740 px, einspaltig 360 px lassen
  const w = document.documentElement.clientWidth, zr = Math.min(z, Math.max(1, w / (w > 720 ? 740 : 360)));
  document.documentElement.style.setProperty('--skala', TOUCH ? 1 : zr);
  // Die Zahlen brauchen mit den längsten Texten 1460 px, und in einem flachen Fenster soll die Leiste nicht die halbe Höhe nehmen. Der Knopf „Neu verbinden“ (78) steht daneben.
  // Die Knöpfe (640) liegen rechts darüber: höchstens so hoch wie die Leiste und so breit, dass die Zeit (500) stehen bleibt, bis hinab zu 80 % auch die Watt (820)
  const neu = $('k-neu').hidden ? 0 : 78;
  S.leiste = TOUCH ? 1 : Math.min(z, w / 740);
  S.zahlen = TOUCH ? 1 : Math.min(S.leiste, innerHeight / 700, (w - neu * S.leiste) / 1460);
  const platz = px => (w - px * S.zahlen) / (640 + neu), knoepfe = TOUCH ? 1 : Math.min(S.leiste, 1.8 * S.zahlen, platz(500), Math.max(0.8 * S.leiste, platz(820)));
  for (const [name, wert] of [['--leiste', S.leiste], ['--zahlen', S.zahlen], ['--knoepfe', knoepfe / S.zahlen]]) document.documentElement.style.setProperty(name, wert);
  $('g-wert').textContent = $('z-skala').textContent = `${Math.round(z * 100)} %`;
  if (TOUCH) {                               // Layout-Breite selbst setzen: mit device-width bliebe sie gleich und man müsste seitlich wischen
    const quer = matchMedia('(orientation: landscape)').matches, lang = Math.max(screen.width, screen.height), kurz = Math.min(screen.width, screen.height);
    const breite = Math.min(quer ? lang : kurz, Math.round(visualViewport.width * visualViewport.scale));   // Bluefy und geteilte Bildschirme lassen der Seite weniger
    document.documentElement.classList.toggle('eingerueckt', quer && breite < lang - 40);
    const zz = Math.min(z, Math.max(1, breite / (!quer ? 360 : kurz < 500 ? 760 : 880)));   // so breit muss die Fahrt-Leiste mindestens bleiben: am Handy ist daher wenig Spielraum
    document.querySelector('meta[name=viewport]').content = zz === 1 ? VIEWPORT : `width=${Math.round(breite / zz)}, initial-scale=${zz}, minimum-scale=${zz}, maximum-scale=${zz}, viewport-fit=cover`;
  }
  if (S.W) { groessen(); zahlenWege(); }
}
function groesser(schritt) {
  E.skala = Math.max(70, Math.min(160, Math.round(skala() * 100) + schritt)); sichern(); skalieren();
}
$('groesse').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const y = b.getBoundingClientRect().top; groesser(+b.dataset.g);
  scrollBy(0, b.getBoundingClientRect().top - y);   // die Seite wächst: der Knopf bleibt unter dem Zeiger
});

for (const el of document.querySelectorAll('[data-e]')) {
  const k = el.dataset.e, haken = el.type === 'checkbox';
  if (haken) el.checked = E[k]; else el.value = E[k];
  el.addEventListener('input', () => {
    if (el.type === 'number' && !el.value) return;   // Feld geleert: bis zur nächsten Zahl gilt die alte, sonst führe man mit 0 W
    E[k] = haken ? el.checked : el.type === 'number' ? +el.value : el.value;
    if (APP.includes(k)) { E.am = Date.now(); baldAbgleichen(); }
    sichern(); startZeigen();
  });
}
function einstellen(neu, speichern = true) {  // Werte von außen übernehmen und in die Felder schreiben
  Object.assign(E, neu); if (speichern) sichern();
  for (const el of document.querySelectorAll('[data-e]')) if (el.dataset.e in neu && el !== document.activeElement) { if (el.type === 'checkbox') el.checked = E[el.dataset.e]; else el.value = E[el.dataset.e]; }
}
// Die App ist noch in einem anderen Fenster offen und hat dort gespeichert: hier übernehmen, sonst schreibt dieses Fenster
// bei der nächsten Aktion seinen alten Stand zurück (so gingen FTP und Gewicht verloren)
addEventListener('storage', e => {
  if (!e.newValue) return;
  try {
    if (e.key === 'rk-einstellungen') { einstellen(JSON.parse(e.newValue), false); startZeigen(); skalieren(); }
    if (e.key === 'rk-bewertungen') bewertungen = JSON.parse(e.newValue);
    if (e.key === 'rk-filmnoten') filmnoten = JSON.parse(e.newValue);
    if (e.key === 'rk-form') analyseZeigen();
  } catch {}
});

// ---------- Bewertungen: je Training eine Liste { datum, sterne, am } ----------
let filmnoten = (() => { try { return JSON.parse(localStorage.getItem('rk-filmnoten')) || {}; } catch { return {}; } })(), freundTipps = [];
let bewertungen = (() => { try { return JSON.parse(localStorage.getItem('rk-bewertungen')) || {}; } catch { return {}; } })();
const note = id => { const b = bewertungen[id] || []; return b.length ? b.reduce((s, x) => s + x.sterne, 0) / b.length : 0; };

// ---------- Stand der Fahrt ----------
const S = {
  jubel: [], jubelBis: 0, rufer: new Set(),   // Zurufe von Freunden
  W: null, t: 0, zeit: 0, zuletzt: 0, uhr: 0, sek: -1, segK: 0, s: null,
  bias: 1, ziel: 0, v: 0, dist: 0, punkte: [], grenzen: [],
  still: 0, pauseHand: false, pause: false, phasen: [], phase: null,
  puls: null, pulsSek: -1, M: null, z: null, plan: [],
  laut: false, halt: false, auf: 0, p: 0, laeuft: false, name: '', namen: [], wachBis: 0,
};

// ---------- Reiter: Training, Freunde (nur mit Konto), Analyse. Stehen in der Adresse, so führt „Zurück“ wieder zum Training ----------
function reiter(name, merken = true) {
  if (!$('t-' + name)) name = 'training';
  for (const b of $('reiter').children) {
    const an = b.dataset.r === name; $('t-' + b.dataset.r).hidden = !an;
    an ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  }
  analyseZeigen();
  if (merken) { history.pushState(null, '', name === 'training' ? location.pathname : '#' + name); scrollTo(0, 0); }
}
$('reiter').addEventListener('click', e => { const b = e.target.closest('button'); if (b) reiter(b.dataset.r); });
addEventListener('popstate', () => {
  if (S.W) history.pushState(null, '', location.pathname);   // unterwegs gibt es nur das Training, sonst fehlte „Weiterfahren“
  reiter(S.W ? 'training' : location.hash.slice(1), false);
});

// ---------- Startseite ----------
const FILTER = ['Alle', ...KATEGORIEN, 'Bewertet'];
$('kategorien').innerHTML = FILTER.map(k => `<button class="chip" data-k="${k}">${k}</button>`).join('');
for (const id of ['kategorien', 'trainings']) $(id).addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  E.kategorie = b.dataset.k; sichern(); startZeigen();
  if (id === 'trainings') $('programm').scrollIntoView();   // „alle 9“ über einer Reihe: die Liste ist jetzt kürzer
});
$('laengen').innerHTML = [['Jede Länge', ''], ...LAENGEN.map(l => [l[0], l[0]])].map(([name, l]) => `<button class="chip" data-l="${l}">${name}</button>`).join('');
$('laengen').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  E.laenge = b.dataset.l; sichern(); startZeigen();
});
$('trainings').addEventListener('click', e => {
  const b = e.target.closest('.training'); if (!b) return;
  E.training = b.dataset.id; sichern(); startZeigen();
});

const karte = w => `
  <button class="training" data-id="${w.id}">
    <b>${w.name}</b>
    <span>${Math.round(w.D / 60)} min${note(w.id) ? ` · <span class="note">★ ${note(w.id).toFixed(1).replace('.', ',')}</span>` : ''}</span>
    <span class="stufe" title="${STUFEN[w.stufe]}">${[1, 2, 3, 4, 5].map(k => `<i style="--k:${k}"${k > w.stufe ? ' class="leer"' : ''}></i>`).join('')}</span>
    <svg viewBox="0 -15 ${w.D} 175" preserveAspectRatio="none">${profil(w)}</svg>
  </button>`;
let karten = '';
function trainingsZeigen() {
  const [, von, bis] = LAENGEN.find(l => l[0] === E.laenge) || ['', 0, Infinity];
  const liste = (E.kategorie === 'Alle' ? TRAININGS
    : E.kategorie === 'Bewertet' ? TRAININGS.filter(w => note(w.id)).sort((a, b) => note(b.id) - note(a.id))
    : TRAININGS.filter(w => w.kat === E.kategorie)).filter(w => w.D > von * 60 && w.D <= bis * 60);
  for (const b of $('kategorien').children) b.classList.toggle('gewaehlt', b.dataset.k === E.kategorie);
  for (const b of $('laengen').children) b.classList.toggle('gewaehlt', b.dataset.l === E.laenge);
  const neu = !liste.length ? `<p class="hinweis">${E.kategorie === 'Bewertet' && !TRAININGS.some(w => note(w.id)) ? 'Noch kein Training bewertet. Die Sterne gibt es am Ende jeder Fahrt.' : 'In dieser Länge gibt es hier kein Training.'}</p>`
    : E.kategorie !== 'Alle' ? `<div class="raster">${liste.map(karte).join('')}</div>`
    : KATEGORIEN.map(k => [k, liste.filter(w => w.kat === k)]).filter(([, l]) => l.length).map(([k, l]) => `<h3>${k}<button class="chip" data-k="${k}">alle ${l.length}</button></h3><div class="regal">${l.map(karte).join('')}</div>`).join('');
  if (neu !== karten) $('trainings').innerHTML = karten = neu;   // nur bei einer Änderung, sonst sprängen die Reihen beim Auswählen an den Anfang
  for (const b of $('trainings').querySelectorAll('.training')) b.classList.toggle('gewaehlt', b.dataset.id === E.training);
  const w = TRAININGS.find(w => w.id === E.training), hoch = Math.max(110, 10 + Math.max(...w.seg.map(s => Math.max(s.a, s.b))));   // auf der Leinwand und unten in der Leiste: das gewählte Training
  for (const id of ['w-kurve', 'w-licht', 'l-kurve']) { $(id).setAttribute('viewBox', `0 ${160 - hoch} ${w.D} ${hoch}`); $(id).innerHTML = profil(w); }
  $('w-name').textContent = $('l-name').textContent = w.name; $('w-text').textContent = w.text;
  $('w-art').textContent = $('l-art').textContent = `${w.kat} · ${Math.round(w.D / 60)} min · ${STUFEN[w.stufe]}`;
  $('w-quelle').hidden = !w.quelle;
  if (w.quelle) { $('w-quelle').textContent = 'nach ' + w.quelle[0]; $('w-quelle').href = w.quelle[1]; }
  if (S.W) {                                 // die Fahrt ist nur angehalten
    $('los').textContent = $('l-los').textContent = w === S.W ? 'Weiterfahren' : 'Wechseln';
    $('w-lauf').textContent = w === S.W ? `Angehalten, noch ${uhr(S.W.D - S.t)}` : `Beginnt von vorn, die ${uhr(S.zeit)} bisher bleiben in der Aufzeichnung`;
  }
  schilderZeigen();
}

// Auf der Leinwand über den Intervallen Dauer und Watt, unten ein durchgestrichener Bildschirm, wo kein Video läuft, und in einer Zeile, wie lange es läuft
function schilderZeigen() {
  const w = TRAININGS.find(w => w.id === E.training), feld = $('w-schilder'), B = feld.clientWidth, H = feld.clientHeight; if (!B) return;   // ein anderer Reiter ist offen
  const { ab, aus, frei } = videoZeit(), mit = Math.round(frei / 60), ohne = Math.round((w.D - ab) / 60) - mit;
  $('w-zeit').innerHTML = E.videoImmer || !(film() || anderswo() || quelleGueltig(E.quelle)) ? '' :   // ohne Video gibt es nichts aufzuteilen
    `<span><svg viewBox="0 0 24 24"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M10 9l5 3-5 3Z"/></svg><b>${mit} min</b> mit Video</span>`
    + (ohne > 0 ? ` <span><svg viewBox="0 0 24 24"><path d="M4 10v4M8 6v12M12 9v6M16 4v16M20 10v4"/></svg><b>${ohne} min</b> ${spotifyGueltig(E.spotify) ? 'mit Musik' : 'ohne'}</span>` : '');
  const watt = pct => Math.round(E.ftp * pct / 100 * (w === S.W ? S.bias : E.intensitaet / 100)), liste = schilder(w);
  feld.innerHTML = liste.map(s => `<p${s.mal > 1 ? ' class="mehrere"' : ''}><span><b>${s.name}</b> ${s.frei ? 'volle Kraft' : `${s.min === s.max ? '' : watt(s.min) + ' bis '}${watt(s.max)} W`}</span></p>`).join('');
  const texte = [...feld.querySelectorAll('span')], kopf = texte[0].offsetHeight + 22, hoch = Math.max(100, ...w.seg.map(s => Math.max(s.a, s.b))) * H / (H - kopf);   // so bleibt über dem höchsten Intervall Platz
  $('w-kurve').setAttribute('viewBox', `0 ${160 - hoch} ${w.D} ${hoch}`);
  const belegt = [], x = t => t / w.D * B;
  for (const [s, text] of liste.map((s, k) => [s, texte[k]]).sort(([a], [b]) => b.ende - b.t - a.ende + a.t)) {   // die langen zuerst: ist über einem kürzeren kein Platz mehr, rückt sein Schild etwas zur Seite oder fällt weg
    const p = text.parentNode, breit = text.offsetWidth / 2, mitte = (x(s.t) + x(s.ende)) / 2, unten = s.max / hoch * H + (s.mal > 1 ? 10 : 0);
    const [m] = [0, 1, -1, 2, -2, 3, -3].map(d => [Math.min(B - breit - 12, Math.max(breit + 12, mitte + d * breit / 4)), d]).find(([m, d]) =>
      !belegt.some(b => Math.abs(b.m - m) < b.breit + breit + 10 && Math.abs(b.unten - unten) < kopf - 14)
      && !w.seg.some(q => x(q.t0) < m + breit + 3 && x(q.t0 + q.d) > m - breit - 3 && (Math.max(q.a, q.b) / hoch * H > unten + 1 || d && q.art === 'i' && (q.t0 < s.t || q.t0 >= s.ende)))) || [];   // nie vor ein höheres Intervall, verschoben auch nicht über ein anderes
    if (!m) { p.remove(); continue; }
    belegt.push({ m, breit, unten });
    p.style.cssText = `left:${x(s.t)}px;width:${x(s.ende) - x(s.t)}px;bottom:${unten}px`; text.style.transform = `translateX(${m - mitte}px)`;
  }
  const zeiten = [];
  for (let a = 0, t = 1; t <= w.D; t++) if (t === w.D || aus[t] !== aus[a]) { if (aus[a] && x(t - a) > 19) zeiten.push([a, t]); a = t; }
  feld.style.setProperty('--zeichen', Math.min(22, ...zeiten.map(([a, t]) => x(t - a) - 4)) + 'px');   // alle gleich groß, passend für die kürzeste Zeit ohne Video
  for (const [a, t] of zeiten) {
    const breit = x(t - a), darin = w.laeufe.filter(l => l.t < t && l.ende > a), lang = breit > 90 || breit > 50 && darin.length > 1;   // mit Strichen, wo es über mehr als ein Intervall geht
    const [von, bis] = darin.length === 1 && !lang && a <= darin[0].t && t >= darin[0].ende ? [darin[0].t, darin[0].ende] : [a, t];   // mitten auf dem Intervall, auch wenn das Video etwas später zurückkommt
    feld.insertAdjacentHTML('beforeend', `<i${lang ? ' class="lang"' : ''} style="left:${x(von)}px;width:${x(bis - von)}px"><svg viewBox="0 0 24 24"><path d="M3 6.5h18v11H3ZM2 20 22 4"/></svg></i>`);
  }
}
new ResizeObserver(schilderZeigen).observe($('w-schilder')); document.fonts.ready.then(schilderZeigen);   // Fenster, Reiter und Schrift ändern den Platz

// Die Leiste unten kommt erst, wenn „Start“ auf der Leinwand nicht mehr zu sehen ist
new IntersectionObserver(([e]) => $('wahl').classList.toggle('da', !e.isIntersecting)).observe($('los'));
$('l-los').addEventListener('click', () => $('los').click());
for (const [knopf, ziel] of [['b-anderes', 'programm'], ['b-filme', 'filme']]) $(knopf).addEventListener('click', () => $(ziel).scrollIntoView({ behavior: 'smooth' }));
$('einstellungen').open = !E.am;             // offen, bis die eigene FTP eingetragen ist

// Der Film läuft in einem anderen Tab, zum Beispiel bei Netflix: dann kein YouTube, dafür das kleine Fenster (js/klein.js)
const anderswo = () => GEHT && E.anderswo, quelle = () => anderswo() ? '' : E.quelle;
$('woher').hidden = !GEHT;
$('woher').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { einstellen({ anderswo: b.dataset.w === '1' }); startZeigen(); } });

// Der gewählte Radfilm { id, titel, sek } läuft vor der eigenen Playlist, bis er zu Ende gesehen ist
const film = () => !anderswo() && E.film && videoStelle(E.film.id) !== 'x' ? E.film : null;
const filmWaehlen = f => { E.film = f; sichern(); startZeigen(); };
// Gesehene und bewertete Radfilme; Freunde mit Konto sehen sie als Tipp. sterne 0 = nur gesehen, eine Bewertung bleibt dann stehen
function filmNotieren(f, sterne) {
  filmnoten[f.id] = { sterne: sterne || filmnoten[f.id]?.sterne || 0, am: Date.now(), titel: f.titel, von: f.von || '', sek: f.sek || 0 };
  localStorage.setItem('rk-filmnoten', JSON.stringify(filmnoten)); baldAbgleichen();
}
const filmeZeigen = filmeEinrichten({ zeit: videoZeit, gewaehlt: film, waehlen: filmWaehlen, geaendert: () => { startZeigen(); baldAbgleichen(); }, tipps: () => freundTipps, notieren: filmNotieren });

// Statt der eingetragenen Adresse stehen Bild und Titel da. Das Feld liegt dahinter und kommt nach vorn, solange man darin schreibt (CSS .eingabe)
function titelZeigen(feld, auskunft, zeile) {
  if (feld === document.activeElement) return;
  const karte = feld.previousElementSibling, t = titelZu(auskunft, startZeigen), [bild, name, klein] = karte.querySelectorAll('img, b, small');
  karte.hidden = !t; if (!t) return;
  bild.hidden = !t.bild; if (bild.src !== t.bild) bild.src = t.bild;
  name.textContent = t.titel; klein.textContent = zeile(t);
}
for (const id of ['quelle', 'spotify-adresse']) {
  $(id).addEventListener('focus', e => e.target.select());
  $(id).addEventListener('blur', () => startZeigen());
  $(id).addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
  $(id).addEventListener('paste', e => setTimeout(() => { if (quelleGueltig(e.target.value) || spotifyGueltig(e.target.value)) e.target.blur(); }));
}
// Wo das Video weiterläuft (js/medien.js einstieg), sonst von wem es ist
function videoZeile({ von }) {
  const liste = istPlaylist(E.quelle), m = gemerkt(E.quelle), [erstes = m?.id] = liste ? auswahl(E.quelle) : [], s = m?.titel && erstes === m.id ? videoStelle(m.id) : 0;
  return s > 15 ? `weiter bei ${filmUhr(s)}${liste ? ' · ' + m.titel : ''}` : s === 'x' && liste ? `weiter nach „${m.titel}“` : (liste ? 'Playlist' : 'Video') + (von && ' von ' + von);
}

function startZeigen() {
  trainingsZeigen(); filmeZeigen();
  titelZeigen($('quelle'), quelleAuskunft(E.quelle), videoZeile);
  titelZeigen($('spotify-adresse'), spotifyAuskunft(E.spotify), () => spotifyArt(E.spotify) + (liedStelle(E.spotify) ? `, weiter mit Lied ${liedStelle(E.spotify) + 1}` : ''));
  for (const b of $('woher').children) b.setAttribute('aria-pressed', (b.dataset.w === '1') === anderswo());
  $('v-youtube').hidden = $('filme').hidden = anderswo(); $('v-anderswo').hidden = !anderswo();
  $('v-aus').hidden = E.videoImmer;
  const m = gemerkt(E.quelle), titel = id => !$(id).previousElementSibling.hidden;
  $('merker').textContent = (film() ? `Zuerst läuft „${film().titel}“. ` : '') + (!E.quelle.trim() ? film() ? '' : (E.videoImmer ? '' : 'Vor harten Intervallen geht das Video von selbst aus. ') + 'Ohne Adresse läuft nur das Training.'
    : !quelleGueltig(E.quelle) ? 'Das ist keine YouTube-Adresse.' : titel('quelle') ? ''
    : m?.titel ? `Zuletzt: ${m.titel}, Minute ${Math.floor(m.zeit / 60)}.` : E.videoImmer ? '' : 'Vor harten Intervallen geht es von selbst aus.');
  $('kurz').innerHTML = [['FTP', E.ftp + ' W'], ['Pulsgrenze', E.grenze], ['Gewicht', E.gewicht + ' kg'], ['Intensität', E.intensitaet + ' %']].map(([name, wert]) => `<span>${name} <b>${sicher(wert)}</b></span>`).join('');
  const wahl = istPlaylist(E.quelle) ? auswahl(E.quelle).length : 0;
  $('b-auswahl').hidden = !istPlaylist(E.quelle);
  $('b-auswahl').textContent = wahl ? `${wahl} ${wahl === 1 ? 'Video' : 'Videos'} ausgewählt, ändern` : 'Videos auswählen';
  const auch = angefangen(E.quelle).filter(a => a.quelle !== film()?.id);
  $('weiter').hidden = !auch.length;
  $('weiter').replaceChildren('Auch angefangen: ', ...auch.map(a => Object.assign(document.createElement('button'), { type: 'button', className: 'klein', textContent: `${a.titel}, Minute ${Math.floor(a.zeit / 60)}`, onclick: () => { if (!istPlaylist(a.quelle)) return filmWaehlen({ id: a.quelle, titel: a.titel, sek: a.zeit + 1200 }); einstellen({ quelle: a.quelle, am: Date.now() }); baldAbgleichen(); startZeigen(); } })));
  $('s-hinweis').textContent = !E.spotify.trim() ? (LOKAL ? 'Sonst spielt der Ordner musik/ oder ein einfacher Takt.' : 'Sonst spielt ein einfacher Takt.')
    : spotifyGueltig(E.spotify) ? (!titel('spotify-adresse') && liedStelle(E.spotify) ? `Geht mit Lied ${liedStelle(E.spotify) + 1} weiter. ` : '') + 'Ganze Lieder nur mit Anmeldung bei Spotify.' : 'Das ist keine Spotify-Adresse.';
  $('b-vergessen').hidden = !gesehenAnzahl();
  $('b-vergessen').textContent = `Gesehene vergessen (${gesehenAnzahl()})`;
  $('merker').parentNode.hidden = !$('merker').textContent && !gesehenAnzahl();
  geraeteZeigen();
}

// Kacheln für Trainer und Pulsgurt: verbunden zeigen sie den laufenden Messwert. Eine Schaltung hat kaum jemand: ohne sie steht dort nur eine kleine Zeile
const OHNE = 'Ohne Trainer startet ein Simulator zum Ausprobieren.';
let hinweisVor = OHNE;
function geraeteZeigen() {
  const kachel = (id, name, art, wert) => {
    const b = $(id); b.classList.toggle('an', !!name);
    b.querySelector('small').textContent = name ? name + art : 'Nicht verbunden';
    b.querySelector('em').textContent = name ? wert : navigator.bluetooth ? 'Verbinden' : 'Nicht möglich';
  };
  kachel('b-trainer', werte.trainer, werte.erg ? ', steuert die Leistung' : ', nur Leistung', `${werte.watt ?? '·'} W`);
  kachel('b-gurt', werte.gurt, '', werte.hf ? Math.round(werte.hf) : '·');
  kachel('b-schaltung', werte.schaltung, werte.taste ? '' : ', drücke + oder − zum Testen', werte.taste || '·');
  const klein = !werte.schaltung && !E.gaenge, b = $('b-schaltung'); b.classList.toggle('knapp', klein); b.hidden = klein && !navigator.bluetooth;
  if (!werte.schaltung) b.querySelector('small').textContent = klein ? 'Schaltung verbinden (Zwift Click oder Play)' : 'Zwift Click oder Play';
  if (klein) b.querySelector('em').textContent = '';
  const s = /Teile/.test(werte.schaltung) ? '' : werte.schaltung, hinweis = werte.gesperrt ? 'Zwift hat die Tasten am linken Teil des Click gesperrt. Schalte rechts: + hoch, B herunter. Lass den linken trotzdem verbunden, er hält den rechten wach.'
    : /Click/.test(s) ? 'Hat dein Click zwei Teile, verbinde beide, auch wenn du nur rechts schaltest: Allein schläft der rechte nach gut einer Minute ohne Tastendruck ein. Drück links eine Taste, tippe noch einmal auf „Schaltung“ und wähle den anderen Click.'
    : /Play/.test(s) ? 'Hat dein Controller zwei Teile, tippe noch einmal auf „Schaltung“ und verbinde den zweiten.' : werte.trainer || $('fehlt').open && navigator.bluetooth ? '' : OHNE;   // im Fenster vor dem Start steht es schon
  if (hinweis !== hinweisVor) $('g-hinweis').textContent = hinweisVor = hinweis;   // nur bei einer Änderung, sonst wäre „Verbinden hat nicht geklappt“ sofort wieder weg
  const ohne = [!werte.trainer && 'Trainer', !werte.gurt && 'Pulsgurt'].filter(Boolean);
  $('f-titel').textContent = ohne.length ? `${ohne.join(' und ')} ${ohne.length > 1 ? 'fehlen' : 'fehlt'}` : 'Alles verbunden';
  $('f-text').textContent = !werte.trainer ? 'Ohne Trainer sind die Werte erfunden, und die Fahrt zählt nicht.' : !werte.gurt ? 'Ohne Pulsgurt fehlen der Puls in der Datei und die Messung für die Analyse.' : '';
  $('f-los').textContent = !werte.trainer ? 'Nur ausprobieren' : !werte.gurt ? 'Ohne Puls starten' : 'Start'; $('f-los').classList.toggle('haupt', !ohne.length);
}
// Vor dem Start fehlt Trainer oder Pulsgurt: nachfragen, sonst fährt man im Simulator, ohne es zu merken. Die Kacheln wandern solange ins Fenster
function fehltFragen() {
  const block = $('g-block'), platz = document.createElement('div'); platz.style.height = block.offsetHeight + 'px';
  block.replaceWith(platz); $('f-geraete').append(block);
  $('fehlt').addEventListener('close', () => { platz.replaceWith(block); geraeteZeigen(); }, { once: true });
  $('fehlt').showModal(); $('fehlt').focus(); geraeteZeigen();   // Fokus aufs Fenster, damit die Eingabetaste nichts auslöst
}
$('fehlt').querySelector('.zu').addEventListener('click', () => $('fehlt').close());
$('f-los').addEventListener('click', () => { $('fehlt').close(); losfahren(); });
setInterval(() => { if (!$('start').hidden && (werte.trainer || werte.gurt || werte.schaltung)) geraeteZeigen(); }, 500);
beiAenderung(startZeigen);
$('b-vergessen').addEventListener('click', () => { if (confirm('Alle Videos wieder als ungesehen behandeln?')) { gesehenVergessen(); abgleichen(); startZeigen(); } });
analyseEinrichten({
  ftp: () => E.ftp, name: kontoName, abgleichen: abgleichenJetzt,
  testWaehlen(name) { E.training = TRAININGS.find(w => w.name === name).id; E.kategorie = 'Test'; E.laenge = ''; sichern(); startZeigen(); reiter('training'); },
});
startZeigen(); skalieren(); reiter(location.hash.slice(1), false);
if (TOUCH) matchMedia('(orientation: landscape)').addEventListener('change', skalieren);   // gedreht: Layout-Breite neu

$('g-hinweis').textContent = hinweisVor;
if (!navigator.bluetooth) {                  // z. B. DuckDuckGo, Safari, Firefox und alle Browser auf iPhone und iPad
  $('g-hinweis').innerHTML = '<b>Dieser Browser kann Trainer und Pulsgurt nicht verbinden.</b> '
    + (/iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && TOUCH)   // das iPad gibt sich als Mac aus
      ? 'Auf iPhone und iPad geht das nur in einem Browser mit Bluetooth, zum Beispiel <a href="https://apps.apple.com/de/app/id1492822055" target="_blank" rel="noopener">Bluefy</a>. Sonst nimm Chrome am Rechner oder auf einem Android-Handy.'
      : 'Öffne die Seite in Chrome oder Edge, am Rechner oder auf einem Android-Handy.') + ' Hier geht nur der Simulator.';
  $('g-hinweis').classList.add('wichtig');
  $('b-trainer').disabled = $('b-gurt').disabled = $('b-schaltung').disabled = $('b-sim').disabled = true;
}
async function geraetWaehlen(verbinden) {
  $('g-hinweis').textContent = hinweisVor;   // die Meldung vom letzten Versuch
  try { await verbinden(); }
  catch (err) {
    if (err?.name === 'NotFoundError') return;   // Auswahl abgebrochen
    const text = err?.message || String(err); fehlerMerken('Verbinden: ' + text);
    $('g-hinweis').textContent = 'Verbinden hat nicht geklappt: ' + text; if (S.W) melden('Verbinden hat nicht geklappt', 4000);
  }
}
const GERAETE = { trainer: ['Trainer', trainerVerbinden], gurt: ['Puls', gurtVerbinden], schaltung: ['Schaltung', schaltungVerbinden] };
const geraet = (id, verbinden) => $(id).addEventListener('click', async () => {
  $(id).querySelector('em').textContent = 'Suche …';
  await geraetWaehlen(verbinden); geraeteZeigen();
});
geraet('b-trainer', trainerVerbinden); geraet('b-gurt', gurtVerbinden);
geraet('b-schaltung', async () => { await schaltungVerbinden(); einstellen({ gaenge: true }); });   // wer Zwift-Controller verbindet, hat keine eigene Schaltung
beiSchalten(r => { if (S.W && !$('fahrt').hidden && !$('schluss').open) regeln(r); });
meldenEinrichten(() => E.training, kontoName, funkVerlauf);
auswahlEinrichten(() => E.quelle, () => { const z = videoZeit(), f = film(); return { ...z, film: f, frei: f ? Math.max(0, z.frei - filmRest(f)) : z.frei }; }, () => { startZeigen(); baldAbgleichen(); });
kontoEinrichten({
  stand: () => ({ ...videoStand(), bewertungen, filme: filmnoten, app: { am: E.am || 0, ...Object.fromEntries(APP.map(k => [k, E[k]])) }, form: formStand() }),
  reiter,
  setzen(s) {
    videoStandSetzen(s);
    bewertungen = s.bewertungen; localStorage.setItem('rk-bewertungen', JSON.stringify(bewertungen));
    filmnoten = s.filme || {}; localStorage.setItem('rk-filmnoten', JSON.stringify(filmnoten));
    if (s.app && !S.W && !document.activeElement?.dataset.e) einstellen(s.app);   // nicht mitten in der Fahrt oder beim Tippen
    if (s.form) formSetzen(s.form);
    startZeigen(); analyseZeigen();
  },
  leeren() { videoStandSetzen({ videos: {}, stellen: {}, vergessen: 0 }); bewertungen = {}; filmnoten = {}; E.film = null; einstellen({ quelle: '', spotify: '', ...PERSON, am: 0 }); startZeigen(); analyseZeigen(); },
  tipps(t) { freundTipps = t; filmeZeigen(); offenZeigen(); },   // das Konto ist geladen
  waehlen(id) { E.training = id; E.kategorie = 'Alle'; E.laenge = ''; sichern(); startZeigen(); reiter('training'); },
});

// ---------- Fahrt ----------
window.rk = { S, E, werte };                 // zum Nachsehen in der Konsole

// Phasen ohne Video: ab 10 s vor jedem Intervall. Ein starkes Intervall (ab "Video aus ab") bleibt bis zu seinem Ende ohne Video,
// ein leichteres nur die ersten 20 s. Liegt bis zur nächsten Phase weniger als "Video erst ab", wachsen beide zusammen.
function phasen(W) {
  const liste = [];
  if (E.videoImmer) return liste;
  for (const l of W.laeufe) {
    if (anderswo() && l.max < E.videoAus) continue;   // für 30 s lohnt es nicht, den Film selbst anzuhalten: hier kommt nur der Hinweis
    const t = Math.max(0, l.t - VORLAUF), ende = l.max >= E.videoAus ? l.ende : Math.min(l.ende, l.t + NACHLAUF), vor = liste[liste.length - 1];
    if (vor && t - vor.ende < E.pauseMin) vor.ende = Math.max(vor.ende, ende); else liste.push({ t, ende });
  }
  return liste;
}

// Wie lange das gewählte Training Video zeigt, unterwegs nur der Rest. aus: je Sekunde 1 = ohne Video
function videoZeit() {
  const w = TRAININGS.find(w => w.id === E.training), ab = Math.floor(w === S.W ? S.t : 0), aus = new Uint8Array(w.D);
  for (const f of [...phasen(w), ...pulsVorher(w, ab)]) aus.fill(1, Math.max(0, Math.floor(f.t)), Math.min(w.D, Math.ceil(f.ende)));
  return { name: w.name, ab, aus, frei: aus.subarray(ab).filter(x => !x).length };
}
// Vorhergesagte Pulsphasen: unterwegs ab dem jetzigen Zustand, sonst ab Ruhe
function pulsVorher(w, ab) {
  if (E.videoImmer) return [];
  const [m, z, bias, mess] = w === S.W && S.z ? [S.M, S.z, S.bias, S.mess] : [modell(E.ftp), zustand(), E.intensitaet / 100, 0];
  return ohneVideo(voraus(m, z, t => vorgabeW(segBei(w, t), bias, mess), ab, w.D), ab, E.grenze, VORLAUF);
}

// Training einsetzen: zum Start der Fahrt oder wenn unterwegs ein anderes gewählt wird
function trainingSetzen() {
  S.W = TRAININGS.find(w => w.id === E.training);
  S.t = 0; S.sek = -1; S.s = S.phase = S.puls = null; S.pulsSek = -1;
  S.hf = []; S.war = [];                     // gemessener Puls je Sekunde des Trainings und wann das Video seinetwegen schon aus war
  S.plan = Array.from({ length: S.W.D }, (_, t) => segBei(S.W, t));   // je Sekunde, für das Pulsmodell
  if (S.punkte.length < 80) S.messZ = S.W.seg[0].fest ? messWatt(E.ftp) : 0;   // bleibt, auch wenn unterwegs die FTP geändert wird; 0 bei den FTP-Tests
  S.mess = werte.gurt && S.punkte.length < 80 ? S.messZ : 0;   // Pulsmessung im Einfahren, nur zu Beginn der Fahrt (js/form.js)
  S.hoehe = Math.max(...S.W.seg.map(s => Math.max(s.a, s.b))) + 8;   // die Kurve nutzt ihre ganze Höhe bis zur stärksten Vorgabe
  S.von = S.vonZiel = 0; S.bis = S.bisZiel = S.W.D;
  if (S.punkte.length < 30) S.namen = [];    // gleich zu Beginn umentschieden: das erste zählt nicht
  S.namen.push(S.W.name);
}
const dateiname = () => 'Rollenkino - ' + S.namen.join(' + ').replace(/ *\/ */g, '-');   // aus 30 / 15 wird 30-15

$('los').addEventListener('click', () => S.W ? weiterfahren() : werte.trainer && werte.gurt ? losfahren() : fehltFragen());
function losfahren() {
  trainingSetzen();
  S.phasen = phasen(S.W);
  S.bias = E.intensitaet / 100 || 1;
  S.M = modell(E.ftp); S.z = zustand();      // Pulsmodell: gelernt aus den bisherigen Fahrten, der Zustand läuft über die ganze Fahrt
  vorausschau();
  const d = new Date(), zwei = n => String(n).padStart(2, '0');
  // Der Download heißt wie das Training. Im Ordner fahrten/ kommt der Zeitpunkt dazu, sonst überschriebe dieselbe Fahrt die vom letzten Mal.
  S.name = `${dateiname()} ${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())} ${zwei(d.getHours())}${zwei(d.getMinutes())}.fit`;
  if (!werte.trainer) simStarten(() => S.pause ? 0 : S.gang ? gangWatt(S.gang, 85, E.gewicht + 9) : S.ziel, E.ftp);
  $('b-sim').hidden = !werte.sim;
  $('start').hidden = true; $('fahrt').hidden = false; $('fern').hidden = !anderswo();
  if (TOUCH) document.documentElement.requestFullscreen?.().catch(() => {});   // am Handy zählt jeder Pixel; das iPhone kann das nicht
  groessen();
  piep(1, 0.01);                             // weckt den Ton, solange der Klick noch gilt
  if (anderswo()) kleinAuf();
  musik.laden(E.spotify);
  S.film = film();
  videoLaden(quelle(), film()?.id);                      // die Fahrt wartet nicht auf das Video
  wach(); wecken(8000);                      // am Anfang länger, damit man sieht, was es gibt
  S.zuletzt = performance.now();
  S.uhr = setInterval(takt, 250);
  new Worker('js/takt.js').onmessage = () => { if (S.W && document.hidden) takt(); };
}
const kleinAuf = () => kleinOeffnen(t => TUN[t](), () => { $('b-klein').hidden = false; }).then(() => { $('b-klein').hidden = true; }, e => fehlerMerken('Kleines Fenster: ' + e.message));
$('b-klein').addEventListener('click', kleinAuf);

// Unterwegs zurück zur Startseite: die Fahrt hält an, Trainer, Pulsgurt und Aufzeichnung bleiben
function einstellungen() {
  S.pauseHand = true; takt(); zurueck.length = 0; zurueckZeigen();
  $('fahrt').hidden = true; $('start').hidden = false;
  document.querySelector('[data-e=intensitaet]').value = Math.round(S.bias * 100);   // so wie gerade gefahren
  document.body.classList.add('angehalten'); startZeigen(); reiter('training', false);
  $('einstellungen').open = true; $('einstellungen').scrollIntoView();
}
function weiterfahren() {
  if (E.training !== S.W.id) { trainingSetzen(); S.segK = 0; S.grenzen.push(S.punkte.length); }
  S.phasen = phasen(S.W);                    // „Video aus ab“ und „Video erst ab“ können sich geändert haben
  intensitaet(document.querySelector('[data-e=intensitaet]').value / 100 || S.bias); vorausschau();
  if (!E.erg && !E.gaenge) zielSetzen(null);
  $('start').hidden = true; $('fahrt').hidden = false; $('fern').hidden = !anderswo();
  groessen(); zahlenWege();
  S.film = film() || S.film;
  musik.wechseln(E.spotify); videoWechseln(quelle(), film()?.id);
  if (anderswo()) kleinAuf(); else kleinZu();
  S.pauseHand = false; S.zuletzt = performance.now();
  anstossen();
}

// Bildschirm bleibt an. Nach einem Wechsel in eine andere App ist das vergessen, also neu anfordern.
function wach() { navigator.wakeLock?.request('screen').catch(() => {}); }
document.addEventListener('visibilitychange', () => { if (!S.W) return; if (document.hidden) { video.merken(); abgleichen(); zwischenlagern(); } else wach(); });

function takt() {
  const jetzt = performance.now(), dt = Math.min(5, (jetzt - S.zuletzt) / 1000);
  S.zuletzt = jetzt;

  // Rampentest: bleibt die Leistung 3 s deutlich unter der Vorgabe (oder hört das Treten auf), ist er geschafft. Vor der Pause prüfen.
  const rampe = S.s?.seg.mess === 'rampe' && !S.pauseHand && !werte.sim && S.t - S.s.seg.t0 > 60;
  S.schwach = rampe && (werte.watt ?? 0) < 0.8 * S.ziel ? (S.schwach || 0) + dt : 0;
  if (S.schwach > 3) { S.t = S.s.seg.t0 + S.s.seg.d; S.schwach = S.still = 0; melden('Rampe geschafft, jetzt locker ausfahren', 5000); }

  // Pause von Hand oder von selbst, wenn niemand tritt
  S.still = werte.sim || werte.watt > 5 ? 0 : S.still + dt;
  S.pause = S.pauseHand || S.still > 4;
  if (!S.pause) fahren(dt);
  if (!S.W) return;                          // die Fahrt ist gerade zu Ende gegangen
  anfeuern(jetzt);

  // Video aus bei Pause, in den Phasen rund um die Intervalle und solange der Puls länger über der Grenze bleibt; Musik läuft bei den letzten beiden
  const laut = !S.pause && !!S.phase, halt = S.pause || laut;
  if (laut !== S.laut) { S.laut = laut; laut ? musik.an() : musik.aus(); S.rufBis = jetzt + (laut ? 1000 * VORLAUF : 6000); }
  if (halt !== S.halt) {                     // das Video läuft weiter, bis es verdeckt ist; zurück startet es sofort
    S.halt = halt; clearTimeout(S.auf);
    if (!halt) video.weiter(); else if (S.pause) video.halt(); else S.auf = setTimeout(() => video.halt(), UEBERGANG * 1000);
    zahlenWege(); anstossen();
  } else if (halt && S.p === 1) video.halt();   // ein Video, das erst jetzt fertig geladen hat, bleibt auch stehen
  if (!$('fahrt').hidden) zeichnen();
  kleinZeigen({ W: S.W, t: S.t, gross: S.halt, pause: S.pauseHand, ton: S.ton, ruf: S.pause || !(jetzt < S.rufBis) ? '' : laut ? 'anhalten' : 'weiter', grund: S.phase === S.puls && `Dein Puls steigt über ${E.grenze}` });
}

// Freunden zeigen, dass gerade jemand fährt, und ihre Zurufe nacheinander einblenden. Nach 10 min Pause gilt die Fahrt als verlassen.
function anfeuern(jetzt) {
  if (!S.pause) S.getreten = jetzt;
  if (!werte.sim && S.getreten && jetzt - S.getreten < 6e5 && !(jetzt - S.live < 15000)) {
    S.live = jetzt; const fahrt = S.W;
    liveMelden(S.W.id, Math.round(S.W.D - S.t)).then(l => { if (S.W === fahrt) S.jubel.push(...l); });
  }
  if (!S.jubel.length || jetzt < S.jubelBis) return;
  const { von, was } = S.jubel.shift(); S.jubelBis = jetzt + 1200; S.rufer.add(von);
  kleinMelden(`${RUFE[was][1]} ${sicher(von)}`, 4000);
  steigen(was, von, 0);
  for (let i = 1; i <= 5; i++) steigen(was, '', i * 160 + Math.random() * 120);
}
// Ein Symbol steigt am rechten Rand auf und verblasst, das große mit dem Namen, die kleinen daneben. Ohne Ton, der Film läuft weiter.
function steigen(was, name, warten) {
  const f = document.createElement('div'), h = $('rufe').clientHeight, quer = (name ? 10 : 40) * (Math.random() - 0.5);
  f.className = name ? 'ruf' : 'ruf klein'; f.innerHTML = RUFE[was][1] + (name && `<b>${sicher(name)}</b>`);
  if (!name) f.style.setProperty('--x', (5 * Math.random() - 2).toFixed(1));
  $('rufe').append(f);
  const weg = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : h * (name ? 0.6 : 0.45 + 0.3 * Math.random()), x = p => `${(quer * p).toFixed(1)}px`;
  f.animate([
    { transform: `translate(0, 0) scale(.5)`, opacity: 0 },
    { transform: `translate(${x(1)}, ${-0.14 * weg}px) scale(1)`, opacity: name ? 1 : 0.8, offset: 0.12 },
    { transform: `translate(${x(-1.500)}, ${-0.6 * weg}px) scale(1)`, opacity: name ? 1 : 0.6, offset: 0.6 },
    { transform: `translate(${x(1)}, ${-weg}px) scale(.9)`, opacity: 0 },
  ], { duration: name ? 4200 : 3200, delay: warten, easing: 'linear', fill: 'both' }).onfinish = () => f.remove();
}

// Steigung zum Gang. Sie hängt von der Trittfrequenz ab, kleine Änderungen lohnen keinen neuen Befehl
function widerstand() {
  const g = gangSteigung(S.gang, Math.max(50, werte.kad || 85), E.gewicht + 9, werte.echt || ECHT);
  if (S.steigung === null || Math.abs(g - S.steigung) >= 0.3) { S.steigung = g; zielSetzen('g' + g.toFixed(1)); }
}

function fahren(dt) {
  S.t += dt; S.zeit += dt;
  if (S.simuliert && !werte.sim) {           // unterwegs doch verbunden: die erfundenen Werte fallen weg, ab hier zählt die Fahrt
    S.punkte.length = S.grenzen.length = zurueck.length = S.zeit = S.dist = 0; zurueckZeigen();
    melden('Trainer verbunden, ab jetzt zählt die Fahrt', 5000);
  }
  S.simuliert = werte.sim;
  if (S.t >= S.W.D) return beenden();
  const s = S.s = segBei(S.W, S.t);
  S.ziel = Math.round(vorgabeW(s, S.bias, S.mess));
  if (E.gaenge && (s.seg.frei || !E.erg)) {  // virtuelle Gänge: zu Beginn der Gang, der zur Vorgabe passt, danach schaltet der Fahrer
    if (!S.gang || (s.seg.frei && S.gangK !== s.k)) { S.gang = gangFuer(S.ziel, Math.min(100, Math.max(70, werte.kad || 85)), E.gewicht + 9); S.steigung = null; }
    S.gangK = s.k; widerstand();
  } else {
    S.gang = 0;
    if (E.erg) zielSetzen(s.seg.frei ? 'frei' : S.ziel);   // mit voller Kraft: der Trainer fährt wie eine flache Straße, S.ziel ist dann nur Richtwert (Simulator)
  }

  // Tempo wie auf flacher Straße, nur für Strecke und Geschwindigkeit in der Datei
  const m = E.gewicht + 9, watt = werte.watt || 0;
  S.v = Math.max(0, S.v + (watt / Math.max(S.v, 1.5) - 0.5 * 1.2 * 0.32 * S.v * S.v - 0.004 * m * 9.81) / m * dt);
  S.dist += S.v * dt;

  // Aufzeichnung: ein Punkt je gefahrene Sekunde, eine Runde je Abschnitt
  if (s.k !== S.segK) { S.segK = s.k; S.grenzen.push(S.punkte.length); }
  while (S.punkte.length < Math.floor(S.zeit)) {
    const vor = S.punkte[S.punkte.length - 1];
    schritt(S.M, S.z, watt); messen(S.M, S.z, werte.hf);
    S.punkte.push({ t: Math.max(vor ? vor.t + 1 : 0, Math.round(Date.now() / 1000)), w: watt, hf: werte.hf, kad: werte.kad, v: S.v, dist: S.dist, soll: S.ziel, ...(s.seg.mess && { m: s.seg.mess, mk: s.k }) });
    if (S.punkte.length % 10 === 0) zwischenlagern();
    if (S.punkte.length % 60 === 0) { S.sichert = speichern(); video.merken(); if (!zurueck.length) abgleichen(); }   // auf dem Server bliebe ein Video gesehen, auch wenn man es gleich zurücknimmt
  }

  // Signaltöne: 3, 2, 1 vor jedem Intervall, ein langer Ton zum Start, ein tiefer zum Ende
  const sek = Math.floor(S.t);
  if (sek !== S.sek) {
    S.sek = sek;
    for (const l of S.W.laeufe) {
      if (l.t - sek >= 1 && l.t - sek <= 3) piep(660, 0.12);
      if ((E.videoImmer || anderswo() && l.max < E.videoAus) && l.t - sek === VORLAUF) melden(`Gleich Intervall ${l.nr}: ${uhr(l.ende - l.t)} ${vorgabe(l)}`, 6000);
      if (l.t === sek) piep(990, 0.5);
      if (l.ende === sek && l.ende - l.t >= 60) piep(440, 0.4);
    }
    if (S.mess && s.seg.mess === 'puls' && sek === s.seg.t0) {   // je gleichmäßiger, desto genauer
      const { kad } = auswertung(E.ftp); melden(`Pulsmessung: 5 min gleichmäßig treten${kad ? `, am besten mit ${Math.round(kad)} U/min` : ''}`, 8000);
    }
    if (s.seg.tipp && sek === s.seg.t0) melden(s.seg.tipp, 5000);
  }

  // Manche Handys starten das Video erst nach einem Tipp darauf, danach läuft es von selbst
  if (TOUCH && !S.tipp && !S.halt && S.zeit > 6 && video.wartet()) { S.tipp = true; melden('Tippe einmal auf das Video', 8000); }

  if (sek !== S.pulsSek) { S.pulsSek = sek; S.hf[sek] = werte.hf; vorausschau(); }
  S.phase = S.phasen.find(f => S.t >= f.t && S.t < f.ende) || S.puls;
}

// Das Modell rechnet den Puls ab jetzt mit der Vorgabe bis zum Ende voraus. Danach geht das Video aus, und so steht es auch im Bild (pulsfeld)
const planW = t => S.plan[t] ? vorgabeW(S.plan[t], S.bias, S.mess) : 0;
function vorausschau() {
  const sek = Math.floor(S.t), p = voraus(S.M, S.z, planW, sek, S.W.D), liste = E.videoImmer ? [] : ohneVideo(p, sek, E.grenze, VORLAUF, S.puls), war = S.puls;
  S.puls = liste.find(f => f.t <= sek) || null;
  if (war && !S.puls) S.war.push({ t: war.t, ende: sek });
  S.erwartet = { ab: sek, p };
  S.aus = [...S.phasen, ...S.war, ...liste].sort((a, b) => a.t - b.t).reduce((l, f) => {   // zusammengefasst
    const v = l[l.length - 1]; if (v && f.t <= v.ende) v.ende = Math.max(v.ende, f.ende); else l.push({ ...f }); return l;
  }, []);
  S.oben = 5 * Math.ceil((Math.max(E.grenze + 8, ...p, ...S.hf.filter(Boolean)) + 2) / 5);   // obere Kante des Pulsfelds, Schläge
}

// Ein Abschnitt in Worten: „2:00 bei 283 W“ oder „2:00 Erholung“. d: Sekunden, watt: mit Watt statt Namen
const benannt = s => S.mess && s.mess ? 'Pulsmessung' : NAMEN[s.art];
const inWorten = (s, d, watt = s.art === 'i') => `${uhr(d)} ${watt ? vorgabe({ min: Math.min(s.a, s.b), max: Math.max(s.a, s.b), frei: s.frei }) : benannt(s)}`;
// Was ab der Stelle t kommt, dazu seine Farbe. Folgt auf Einfahren wieder Einfahren, sagen nur die Watt etwas
function folgt(t) {
  const k = S.W.seg.findIndex(s => s.t0 >= t), s = S.W.seg[k], l = S.W.laeufe.find(l => l.t === s?.t0);
  return !s ? ['geschafft', 'transparent'] : l ? [`${uhr(l.ende - l.t)} ${vorgabe(l)}`, farbe(l.max)] : [inWorten(s, s.d, benannt(s) === benannt(S.W.seg[k - 1])), segFarbe(s)];
}

// Rechner: Die Knöpfe liegen rechts über den Zahlen. Sie kommen, wenn sich die Maus bewegt, und gehen wieder; was sie verdecken, blendet solange aus.
// Über dem Video bekommt die Seite von der Maus nichts mit, dort kommen sie erst, wenn sie die Leiste erreicht
function wecken(ms) { S.wachBis = performance.now() + ms; $('leiste').classList.add('wach'); }
for (const art of ['mousemove', 'mousedown']) addEventListener(art, () => wecken(4000));
function verdecken() {
  const x = $('bedienung').getBoundingClientRect().left;
  for (const z of $('zahlen').querySelectorAll('.links, .mitte > *, #z-gesamt, #z-danach')) z.classList.toggle('verdeckt', z.getBoundingClientRect().right > x);
}

function zeichnen() {
  const s = S.s || segBei(S.W, S.t), W = S.W;
  $('z-seg').textContent = s.seg.art === 'i' ? `Intervall ${s.seg.nr}/${W.laeufe.length}` : benannt(s.seg);
  $('z-rest').textContent = uhr(s.rest);
  $('z-watt').textContent = werte.watt ?? '·';
  $('z-ziel').innerHTML = s.seg.frei ? 'volle Kraft' : `Ziel ${S.ziel}<u> W</u>`;   // das W steht am Rechner schon darüber
  if ($('m-ziel')) $('m-ziel').textContent = `Ziel ${S.ziel} W`;
  $('z-regelt').textContent = S.gang ? 'Gang' : 'Intensität';
  $('z-intens').textContent = S.gang || `${Math.round(S.bias * 100)} %`; $('z-intens').classList.toggle('anders', !S.gang && Math.round(S.bias * 100) !== 100);
  $('z-hf').textContent = werte.hf ? Math.round(werte.hf) : '·';
  $('z-hf').classList.toggle('warn', werte.hf >= E.grenze);
  $('z-kad').textContent = werte.kad ?? '·';
  $('z-watt').classList.toggle('warn', s.seg.art === 'i' && !s.seg.frei && werte.watt !== null && Math.abs(werte.watt - S.ziel) > 0.15 * S.ziel);
  $('z-status').textContent = werte.sim ? 'Simulator' : ''; $('z-att').textContent = werte.sim ? ' simuliert' : 'att';
  const fehlt = weg(), steht = fehlt === 'trainer' && !werte.sim;   // ein Gerät kam nicht von selbst wieder. Ohne Trainer steht die Fahrt: dafür der große Knopf
  const klein = !!fehlt && !steht && !TOUCH;   // am Handy verbindet sich ein Gerät von selbst neu
  $('b-neu').hidden = !steht;
  if ($('b-sim').hidden === werte.sim) { $('b-sim').hidden = !werte.sim; groessen(); zahlenWege(); }   // der Streifen oben nimmt der Bühne Platz
  if (klein) $('k-neu').lastElementChild.textContent = GERAETE[fehlt][0];
  if ($('k-neu').hidden === klein) { $('k-neu').hidden = !klein; skalieren(); }
  $('knoepfe').classList.toggle('pause', S.pauseHand); $('k-pause').textContent = S.pauseHand ? 'Weiter' : 'Pause';
  const noch = 'noch ' + uhr(W.D - S.t);
  $('z-gesamt').lastElementChild.textContent = uhr(W.D - S.t); $('z-danach').lastElementChild.textContent = noch;
  $('z-farbe').style.background = segFarbe(s.seg);
  $('z-dann').textContent = QUER.matches ? noch : 'dann ' + folgt(s.seg.t0 + s.seg.d)[0];
  if (!TOUCH) { $('leiste').classList.toggle('wach', performance.now() < S.wachBis || S.pauseHand || $('bedienung').matches(':focus-within')); verdecken(); }
  if (!S.laeuft) kurve(0);

  if (!S.halt) return;                       // beim Ausblenden bleibt der letzte Stand stehen

  // Ansicht ohne Video: Ring mit der Zeit, links Leistung, rechts Puls, darunter der Ausschnitt des Trainings
  const f = S.phase;
  let kopf, gross, unten, ton, anteil, bis; S.vonZiel = 0; S.bisZiel = W.D;
  if (S.pause) {
    kopf = 'Pause'; gross = uhr(W.D - S.t); ton = '#8a98b3'; anteil = S.t / W.D;
    unten = S.pauseHand ? TOUCH ? 'weiter mit dem Knopf' : 'weiter mit der Leertaste' : werte.trainer ? 'lostreten, dann geht es weiter' : 'Trainer nicht verbunden';
  } else if (f === S.puls && !W.laeufe.some(l => S.t < l.ende && l.t < f.ende && l.t - S.t <= 180)) {   // Puls über der Grenze, kein Intervall in den nächsten 3 min: der laufende Abschnitt
    S.vonZiel = Math.max(0, f.t - 20); S.bisZiel = Math.min(W.D, f.ende + 40);
    kopf = NAMEN[s.seg.art] || `Intervall ${s.seg.nr}`; gross = uhr(s.rest); unten = `bei ${S.ziel} W`; ton = farbe(s.pct); anteil = s.rest / s.seg.d; bis = s.seg.t0 + s.seg.d;
  } else {
    S.vonZiel = Math.max(0, f.t - 20); S.bisZiel = Math.min(W.D, f.ende + 40);
    const l = W.laeufe.find(l => S.t < l.ende && l.ende > f.t) || W.laeufe[W.laeufe.length - 1];   // das laufende oder das nächste Intervall
    kopf = `Intervall ${l.nr} von ${W.laeufe.length}`; ton = farbe(l.max); bis = l.ende;
    if (S.t < l.t) {                         // davor: herunterzählen, bei einer kurzen Erholung zwischen zwei Intervallen genauso
      const lang = s.seg.art === 'p' ? Math.min(s.seg.d, l.t - f.t) : VORLAUF;
      gross = l.t - S.t > 60 ? uhr(l.t - S.t) : Math.ceil(l.t - S.t); anteil = 1 - (l.t - S.t) / lang;
      unten = `dann ${uhr(l.ende - l.t)} ${vorgabe(l)}`;
      if (s.seg.art === 'p' && S.t > f.t + VORLAUF) kopf = `Erholung, gleich ${kopf}`;
    } else { gross = uhr(l.ende - S.t); anteil = (l.ende - S.t) / (l.ende - l.t); unten = S.t < l.t + 4 ? 'Los' : s.seg.frei ? `im Schnitt ${schnitt(s.k)} W` : `bei ${S.ziel} W`; }
  }
  const [was, danach] = S.pause ? [inWorten(s.seg, s.rest), segFarbe(s.seg)] : folgt(bis);   // die Zeit steht im Ring, in der Leiste, was danach kommt
  $('z-danach').querySelector('i').textContent = S.pause ? 'Weiter mit' : 'Danach'; $('z-danach').querySelector('u').textContent = was; $('z-danach').style.setProperty('--ton', danach);
  $('schau').style.setProperty('--ton', ton); S.ton = ton;
  $('s-kopf').textContent = kopf; $('s-gross').textContent = gross; $('s-unten').textContent = unten;
  $('s-bogen').style.strokeDashoffset = 578.05 * (1 - Math.max(0, Math.min(1, anteil)));
  $('s-watt').textContent = werte.watt ?? '·'; $('s-watt').className = $('z-watt').className; $('s-ziel').textContent = $('z-ziel').textContent;
  $('s-hf').textContent = werte.hf ? Math.round(werte.hf) : '·'; $('s-hf').classList.toggle('warn', werte.hf >= E.grenze);
  $('s-herz').style.animationDuration = (60 / Math.max(40, werte.hf || 60)) + 's';
  $('s-kad').textContent = werte.kad ? `${werte.kad} U/min` : '';
}

// Mittlere Leistung im laufenden Abschnitt mit voller Kraft
function schnitt(k) {
  const l = S.punkte.filter(p => p.mk === k);
  return l.length ? Math.round(l.reduce((s, p) => s + (p.w || 0), 0) / l.length) : werte.watt ?? 0;
}

// ---------- Übergang zwischen Video und Intervall-Ansicht ----------
// S.p läuft von 0 (Video) bis 1 (Intervall) und zurück, auch mitten im Übergang umkehrbar. Alles hängt an diesem einen Wert.
const UEBERGANG = 1.3;                       // Sekunden
const weich = x => { x = Math.max(0, Math.min(1, x)); return x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2; };
const misch = (a, b, e) => a + (b - a) * e;
const WEGE = [['z-watt', 's-watt'], ['z-hf', 's-hf']];
let wege = [], davor = 0;

function groessen() {                        // Zeichenflächen vorab anlegen, sonst stockt das erste Bild
  const k = $('kurve'), w = $('wellen'), d = Math.min(2, devicePixelRatio);
  const z = d * (TOUCH ? visualViewport?.scale || 1 : 1);   // am Handy vergrößert der Viewport-Zoom auch die Zeichenfläche
  k.width = Math.round(k.clientWidth * z); k.height = Math.round(k.clientHeight * z);
  w.width = w.height = Math.round(w.clientWidth * Math.min(1.5, d));
  S.schrift = getComputedStyle(k).fontFamily;
}
addEventListener('resize', skalieren);

// Watt und Puls: Weg von der Stelle in der Leiste zur großen Zahl
function zahlenWege() {
  wege = WEGE.map(([klein, gross]) => {
    const b = $(gross), vorher = b.style.transform; b.style.transform = 'none';
    const a = $(klein).getBoundingClientRect(), z = b.getBoundingClientRect(); b.style.transform = vorher;
    if (!a.width) return { b, dx: 0, dy: innerHeight - z.y, s: 0.4 };   // Leiste ausgeblendet: von unten
    return { b, dx: a.x + a.width / 2 - z.x - z.width / 2, dy: a.y + a.height / 2 - z.y - z.height / 2, s: S.zahlen * parseFloat(getComputedStyle($(klein)).fontSize) / parseFloat(getComputedStyle(b).fontSize) };
  });
}

function anstossen() { if (!S.laeuft) { S.laeuft = true; davor = performance.now(); requestAnimationFrame(bild); } }
function bild(jetzt) {
  if (!S.W || $('fahrt').hidden) { S.laeuft = false; return; }
  const dt = Math.min(0.034, Math.max(0, (jetzt - davor) / 1000)); davor = jetzt;   // nach einem Aussetzer weiter statt springen
  const p = S.p; S.p = Math.max(0, Math.min(1, S.p + (S.halt ? dt : -dt) / UEBERGANG));
  const e = weich(S.p), f = p ? Math.min(1, dt * 5) : 1;
  S.von = misch(S.von, S.vonZiel, f); S.bis = misch(S.bis, S.bisZiel, f);
  if (p !== S.p) {
    $('dunkel').style.opacity = 0.97 * e;
    document.querySelector('#buehne > iframe, #video').style.transform = `scale(${1 + 0.08 * e})`;
    $('schau').style.setProperty('--r', weich((S.p - 0.35) / 0.65));
    $('schau').style.setProperty('--s', weich((S.p - 0.75) / 0.25));   // Beschriftung erst, wenn die Zahlen da sind
    $('zahlen').style.setProperty('--da', 1 - weich(S.p * 2.5)); $('zahlen').style.setProperty('--danach', weich((S.p - 0.6) / 0.4));
    for (const [klein] of WEGE) $(klein).style.visibility = S.p ? 'hidden' : '';
    for (const w of wege) { w.b.style.opacity = S.p ? 1 : 0; w.b.style.transform = `translate(${w.dx * (1 - e)}px, ${w.dy * (1 - e)}px) scale(${misch(w.s, 1, e)})`; }
  }
  if (S.p) wellen(jetzt, dt);
  kurve(e);
  if (S.p || S.halt) requestAnimationFrame(bild); else S.laeuft = false;
}

// Die Kurve: e = 0 als schmale Leiste mit dem ganzen Training, e = 1 groß und auf die Phase gezoomt. Unten die Vorgabe, darüber der Puls
function kurve(e) {
  const cv = $('kurve'), c = cv.getContext('2d'), B = cv.width, H = cv.height, d = B / cv.clientWidth, D = S.W.D, leiste = $('profil').clientHeight * d;
  const h = misch(leiste, H - 8 * d, e), hp = misch(leiste > 40 * d ? 0.55 * leiste : 0, 0.42 * (H - 8 * d), e);   // hp: Pulsfeld; am quer gehaltenen Handy ist die Leiste zu flach dafür
  const breite = D ** (1 - e) * (S.bis - S.von) ** e;
  const marke = misch(S.t / D, (S.t - S.von) / (S.bis - S.von), e);               // der Strich gleitet, um ihn herum wird gezoomt
  const von = Math.max(0, Math.min(D - breite, S.t - marke * breite)), x = t => (t - von) / breite * B, y = pct => H - pct / S.hoehe * (h - hp);
  c.clearRect(0, 0, B, H);
  c.globalAlpha = e; c.fillStyle = '#0b1120'; c.fillRect(0, H - h, B, h);          // groß: derselbe Grund wie in der Leiste
  c.globalAlpha = 0.1; c.fillStyle = '#fff';
  for (const f of S.aus) c.fillRect(x(f.t), H - h, x(f.ende) - x(f.t), h);         // hell hinterlegt: hier ist das Video aus
  for (const s of S.W.seg) {
    const x0 = x(s.t0), x1 = x(s.t0 + s.d);
    if (x1 < 0 || x0 > B) continue;
    c.globalAlpha = 0.85 + 0.15 * e; c.fillStyle = segFarbe(s);
    c.beginPath(); c.moveTo(x0, H); c.lineTo(x0, y(s.a)); c.lineTo(x1, y(s.b)); c.lineTo(x1, H); c.fill();
    if (e && S.t >= s.t0 && S.t < s.t0 + s.d) { c.globalAlpha = 0.28 * bass * e; c.fillStyle = '#fff'; c.fill(); }   // der laufende Abschnitt leuchtet im Takt
  }
  c.globalCompositeOperation = 'source-atop';
  c.globalAlpha = 0.72; c.fillStyle = '#0b1120'; c.fillRect(0, 0, x(S.t), H);      // gefahren
  if (e) {                                                                         // groß: nach unten ins Dunkle auslaufend
    const g = c.createLinearGradient(0, H - h + hp, 0, H); g.addColorStop(0, 'rgba(11,17,32,0)'); g.addColorStop(1, 'rgba(11,17,32,.8)');
    c.globalAlpha = e; c.fillStyle = g; c.fillRect(0, 0, B, H);
  }
  c.globalCompositeOperation = 'source-over';
  if (hp) pulsfeld(c, x, Math.floor(von), Math.ceil(von + breite), H - h, hp, d, e);
  c.globalAlpha = 1; c.fillStyle = '#fff';
  c.fillRect(x(S.t) - d, H - h, 2 * d, h);
}

// Puls: gemessen als Linie, ab jetzt gestrichelt der erwartete, dazu die Grenze und ein durchgestrichener Bildschirm, wo das Video ausgeht
function pulsfeld(c, x, von, bis, y0, hp, d, e) {
  const { ab, p } = S.erwartet, B = c.canvas.width;
  let tief = 0.8 * E.grenze; if (e) for (let t = von; t < bis; t++) tief = Math.min(tief, (t < ab ? S.hf[t] : p[t - ab]) || tief);   // groß: nur der Bereich, den der Ausschnitt braucht
  const unten = misch(0.6 * E.grenze, tief - 6, e), y = q => y0 + hp * Math.min(0.97, (S.oben - q) / (S.oben - unten));
  const linie = (a, b, s, wert) => {         // Schritt s = 1 von a nach b, −1 rückwärts; wo 15 s lang nichts gemessen ist, bleibt eine Lücke
    let vor = -99, xv = 0;
    c.beginPath();
    for (let t = s > 0 ? a : b; t >= a && t <= b; t += s) {
      if (!wert(t)) continue;
      const neu = Math.abs(t - vor) > 15; vor = t;
      if (neu) c.moveTo(x(t), y(wert(t))); else if (Math.abs(x(t) - xv) >= d) c.lineTo(x(t), y(wert(t))); else continue;
      xv = x(t);
    }
  };
  const deck = Math.max(0, Math.min(1, hp / d / 12 - 1.5)), yg = y(E.grenze), text = B / d < 700 ? `${E.grenze}` : `Pulsgrenze ${E.grenze}`;
  c.font = `${misch(12, 15, e) * S.leiste ** 0.5 * d}px ${S.schrift}`; c.textBaseline = 'middle'; c.lineJoin = c.lineCap = 'round';
  c.globalAlpha = 0.6; c.fillStyle = '#8a98b3'; c.fillRect(deck && c.measureText(text).width + 18 * d, yg - d / 2, B, d);

  c.strokeStyle = '#fff'; c.lineWidth = misch(1.5, 2, e) * d;
  const bi = Math.min(22 * d, 0.32 * hp), hi = 0.7 * bi, yi = y0 + hp - hi - 5 * d;
  for (const f of S.aus) {
    const a = Math.max(0, x(f.t)), b = Math.min(B, x(f.ende)), xi = (a + b - bi) / 2;
    if (b - a < bi + 6 * d) continue;
    c.globalAlpha = deck * (1 - e) * (f.ende < S.t ? 0.25 : 0.6);
    c.beginPath(); c.rect(xi, yi, bi, hi); c.moveTo(xi - 2 * d, yi + hi + 2 * d); c.lineTo(xi + bi + 2 * d, yi - 2 * d); c.stroke();
  }

  c.globalAlpha = 1; c.lineWidth = misch(2, 3, e) * d;
  linie(Math.max(von, Math.ceil(S.t)), Math.min(bis, ab + p.length - 1), -1, t => p[t - ab]);   // von hinten: so bleiben die Striche stehen, während der Strich für jetzt wandert
  c.setLineDash([misch(4, 9, e) * d, misch(5, 10, e) * d]); c.stroke(); c.setLineDash([]);
  linie(von, Math.min(bis, S.hf.length - 1), 1, t => S.hf[t]); c.stroke();
  c.globalAlpha = deck; c.lineWidth = 5 * d; c.strokeStyle = '#0b1120'; c.strokeText(text, 10 * d, yg); c.fillText(text, 10 * d, yg);   // mit Rand, falls der Puls hier durchläuft
}

// ---------- Animation um den Ring ----------
// Strahlen im Takt der Musik (Dateien und eingebauter Takt). Spotify gibt keine Klangdaten heraus: dort schlagen sie im Takt der Trittfrequenz.
const BALKEN = 120, stand = new Float32Array(BALKEN), ringe = [];
let bass = 0, schlag = 0, tritt = 0;
function wellen(jetzt, dt) {
  const cv = $('wellen'), px = cv.width, c = cv.getContext('2d'), m = px / 2, R = px / 2.6 * 0.46, sp = S.pause ? null : spektrum();
  let tief = 0;
  if (sp) { for (let k = 1; k < 7; k++) tief += sp[k] / 6 / 255; }
  else {                                     // ohne Klangdaten: ein Schlag je Kurbelumdrehung, in der Pause ruhiges Atmen
    tritt += dt * (S.pause ? 0.25 : (werte.kad || 80) / 60);
    tief = S.pause ? 0.25 + 0.1 * Math.sin(tritt * 6.283) : Math.exp(-5 * (tritt % 1));
  }
  if (tief > bass * 1.25 && tief > 0.45 && jetzt - schlag > 260) { schlag = jetzt; ringe.push(0); }
  bass += (tief - bass) * Math.min(1, dt * 6);
  c.clearRect(0, 0, px, px);
  c.strokeStyle = c.fillStyle = S.ton; c.lineCap = 'round';
  for (let k = ringe.length - 1; k >= 0; k--) {            // Ringe, die mit jedem Schlag nach außen laufen
    const a = ringe[k] += dt * 1.1;
    if (a >= 1) { ringe.splice(k, 1); continue; }
    c.globalAlpha = 0.45 * (1 - a) ** 2; c.lineWidth = px / 300;
    c.beginPath(); c.arc(m, m, R * (1 + 1.1 * a), 0, 6.283); c.stroke();
  }
  c.lineWidth = px / 230;
  for (let k = 0; k < BALKEN; k++) {                       // Strahlen, links und rechts gespiegelt, tiefe Töne unten
    const j = k < BALKEN / 2 ? k : BALKEN - 1 - k;
    const soll = sp ? sp[2 + Math.floor(j * 2.2)] / 255 : tief * (0.45 + 0.55 * Math.abs(Math.sin(j * 1.7 + jetzt / 900))) * (0.5 + 0.5 * Math.sin(j * 0.37 - jetzt / 500) ** 2);
    stand[k] += (soll - stand[k]) * Math.min(1, dt * (soll > stand[k] ? 30 : 7));
    const w = Math.PI / 2 + (k + 0.5) / BALKEN * 6.283, r0 = R * 1.07, r1 = r0 + R * (0.02 + 0.5 * stand[k] ** 1.5);
    c.globalAlpha = 0.25 + 0.75 * stand[k];
    c.beginPath(); c.moveTo(m + Math.cos(w) * r0, m + Math.sin(w) * r0); c.lineTo(m + Math.cos(w) * r1, m + Math.sin(w) * r1); c.stroke();
  }
  c.globalAlpha = 0.1 + 0.25 * bass;                       // Schein hinter dem Ring
  const g = c.createRadialGradient(m, m, R * 0.9, m, m, R * 1.9); g.addColorStop(0, S.ton); g.addColorStop(1, 'transparent');
  c.fillStyle = g; c.beginPath(); c.arc(m, m, R * 1.9, 0, 6.283); c.fill();
}

// ---------- Intensität ----------
// Das gleiche Einfahren ändert sich um denselben Anteil. Es liegt nicht auf der eingestellten Intensität, sonst würde „leichter“ dort oft schwerer
function intensitaet(neu) { S.mess *= neu / S.bias; S.bias = neu; }
function staerker(schritt) {                 // in Prozentpunkten, wirkt auf alle Vorgaben ab jetzt
  intensitaet(Math.max(50, Math.min(150, Math.round(S.bias * 100) + schritt)) / 100);
  S.ziel = Math.round(vorgabeW(segBei(S.W, S.t), S.bias, S.mess));
  melden(`Intensität <b>${Math.round(S.bias * 100)} %</b> <span id="m-ziel"></span>`, 1800);
  zeichnen();
}
// Regler, Pfeiltasten und Zwift-Controller tun dasselbe: schalten, wenn es Gänge gibt, sonst die Intensität ändern
function regeln(r) {
  if (!S.gang) return staerker(5 * r);
  S.gang = Math.max(1, Math.min(GAENGE.length, S.gang + r)); S.steigung = null; widerstand();
  melden(`Gang <b>${S.gang}</b> von ${GAENGE.length}`, 1200);
  zeichnen();
}
function melden(html, ms) {
  if (ms > 3000) kleinMelden(html, ms);      // kurze bestätigen nur einen Knopfdruck, das zeigt das kleine Fenster selbst
  $('meldung').innerHTML = html; $('meldung').classList.add('da');
  clearTimeout(S.meldung); S.meldung = setTimeout(() => $('meldung').classList.remove('da'), ms);
}
// Verklickt? Überspringen lässt sich 10 s lang zurücknehmen, auch mehrere Schritte nacheinander
const zurueck = []; let frist = null;        // je Schritt [Stelle, Weg dorthin]
function zurueckZeigen() {
  frist?.cancel(); $('zurueck').hidden = !zurueck.length;
  if (!zurueck.length) return;
  $('zurueck').querySelector('small').textContent = zurueck.at(-1)[0];
  frist = $('zurueck').querySelector('i').animate([{}, { transform: 'scaleX(0)' }], 10000);
  frist.onfinish = () => { zurueck.length = 0; zurueckZeigen(); };
}
function abschnittWeiter() {
  const { t, s, ziel, puls, segK, gang, gangK } = S, [punkte, grenzen, war] = [S.punkte, S.grenzen, S.war].map(l => l.length);
  if (!s || t >= s.seg.t0 + s.seg.d) return;   // zweiter Tipp, bevor der erste übernommen ist
  if (s.k === S.W.seg.length - 1) return schlussFragen();   // der letzte: danach wäre die Fahrt zu Ende
  S.t = s.seg.t0 + s.seg.d;
  zurueck.push([`${$('z-seg').textContent}, noch ${$('z-rest').textContent}`, () => {
    Object.assign(S, { t, s, ziel, puls, segK, gang, gangK, steigung: null });
    S.grenzen.length = grenzen; S.war.length = war; S.hf.length = Math.floor(t) + 1;
    for (const p of S.punkte.slice(punkte)) { delete p.m; delete p.mk; }   // zählen weder zur Pulsmessung noch zum FTP-Test
    vorausschau();
  }]);
  zurueckZeigen();
}
for (const id of ['regler', 'z-groesse', 'knoepfe', 'zurueck', 'b-neu', 'b-sim']) $(id).addEventListener('mousedown', e => e.preventDefault());   // kein Fokus, sonst löst die Leertaste den Knopf aus
$('regler').addEventListener('click', e => { const b = e.target.closest('button'); if (b && S.W) regeln(Math.sign(b.dataset.s)); });
$('z-groesse').addEventListener('click', e => { const b = e.target.closest('button'); if (b && S.W) groesser(+b.dataset.g); });

// ---------- Tasten, am Handy dieselben Dinge als Knöpfe ----------
const groesseMelden = s => { groesser(s); melden(`Größe der Anzeige <b>${E.skala} %</b>`, 1200); };
const TUN = {
  ' ': () => { S.pauseHand = !S.pauseHand; },
  ArrowUp: () => regeln(1),
  ArrowDown: () => regeln(-1),
  '+': () => groesseMelden(10),
  '-': () => groesseMelden(-10),
  ArrowRight: abschnittWeiter,
  n: () => { const war = video.naechstes(); if (war) { zurueck.push([`Video bei ${filmUhr(war[0])}`, war[1]]); zurueckZeigen(); } },
  z: () => { zurueck.pop()?.[1](); zurueckZeigen(); },
  p: () => { if (werte.sim) werte.hf = E.grenze + 25; },   // nur im Simulator: Puls über die Grenze, zum Ausprobieren des Pulsmodells
  e: einstellungen,
  v: () => {
    const f = weg(); if (!f) return;
    if (f === 'schaltung') melden('Drück eine Taste am Controller, dann steht er im Fenster', 8000);   // er schläft und meldet sich sonst nicht
    geraetWaehlen(GERAETE[f][1]);
  },
  h: () => { $('leiste').classList.toggle('aus'); zahlenWege(); },
  f: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(),
  Escape: schlussFragen,
};
addEventListener('keydown', e => {
  if (!S.W || $('fahrt').hidden || $('schluss').open || e.metaKey || e.ctrlKey) return;   // im Fenster schließt Esc das Fenster selbst; Strg und Cmd gehören dem Browser
  const tun = TUN[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (tun) { e.preventDefault(); tun(); }
});
$('b-leiste').addEventListener('click', () => TUN.h());
$('zurueck').addEventListener('click', () => TUN.z());
$('b-neu').addEventListener('click', () => TUN.v());
$('b-sim').addEventListener('click', () => geraetWaehlen(trainerVerbinden));
$('knoepfe').addEventListener('click', e => {
  const b = e.target.closest('button'), k = $('knoepfe').classList;
  k.toggle('offen', b?.id === 'b-mehr' && !k.contains('offen'));   // Handy quer: die seltenen Knöpfe hinter den drei Punkten. Jede Wahl und jeder Tipp daneben schließt sie wieder
  if (b?.dataset.t && S.W) TUN[b.dataset.t]();
});
// Nach einem Klick ins Video landen die Tasten bei YouTube: den Fokus zurückholen
addEventListener('blur', () => setTimeout(() => { if (S.W && document.activeElement?.tagName === 'IFRAME') { document.activeElement.blur(); window.focus(); } }, 1500));

// ---------- Beenden: speichern, verwerfen oder doch weiterfahren ----------
function schlussFragen() {
  if ($('schluss').open) return;
  S.vorher = S.pauseHand; S.pauseHand = true; takt();   // die Fahrt hält an, solange das Fenster offen ist
  $('b-wie').textContent = `Bisher ${uhr(S.zeit)}. Verwerfen löscht die Aufzeichnung: die Fahrt taucht nirgends auf, auch nicht bei Freunden.`;
  $('schluss').showModal();
}
$('schluss').addEventListener('close', () => { if (S.W && !S.schluss) { S.pauseHand = S.vorher; S.zuletzt = performance.now(); } });
$('b-weiter').addEventListener('click', () => $('schluss').close());
$('b-speichern').addEventListener('click', () => { S.schluss = true; $('schluss').close(); beenden(); });
$('b-verwerfen').addEventListener('click', async () => {
  S.schluss = true; $('schluss').close(); clearInterval(S.uhr); S.W = null;
  if (E.erg) zielSetzen(null);
  if (S.live) liveMelden();
  musik.aus(); video.merken(); video.halt();
  if (document.fullscreenElement) document.exitFullscreen();
  await vergessen();
  if (LOKAL) { await S.sichert; await fetch('/api/verwerfen?name=' + encodeURIComponent(S.name), { method: 'POST' }).catch(() => {}); }   // die zwischengespeicherte Datei
  await abgleichen();                        // nur die Stellen im Video, keine Fahrt
  location.reload();
});

// ---------- Speichern und Ende ----------
const datei = () => fitDatei(S.punkte, S.grenzen, E.ftp);
async function speichern() {
  if (!LOKAL || S.punkte.length < 30) return null;   // ohne eigenen Server geht die Fahrt nirgendwohin, nur in den Download am Ende
  try { return (await (await fetch('/api/fahrt?name=' + encodeURIComponent(S.name), { method: 'POST', body: datei() })).json()).pfad; } catch { return null; }
}

// ---------- Keine Fahrt geht verloren ----------
// Alle 10 s liegt der Stand der Fahrt im Browser. Er fällt erst weg, wenn die Datei irgendwo gesichert ist oder jemand die Fahrt verwirft. Der Tab hält dazu ein Schloss,
// das mit ihm verschwindet: sonst böte ein zweiter Tab die laufende Fahrt an
function zwischenlagern() {
  if (S.simuliert || S.punkte.length < 30) return;
  const zeit = S.punkte[0].t, { id, kat } = S.W, { namen, bias, messZ, punkte, grenzen } = S;
  if (S.lager !== zeit) { S.lager = zeit; navigator.locks?.request('rk-fahrt-' + zeit, () => new Promise(() => {})); }
  fahrtSichern({ nutzer: kontoId(), zeit, id, kat, namen, bias, messZ, punkte, grenzen }).catch(e => fehlerMerken('Sichern: ' + e.message));
}
const vergessen = () => S.lager && fahrtVergessen(kontoId(), S.lager).catch(() => {});
const wartet = new Set();                    // auf diese Schlösser: der Tab mit der Fahrt ist noch offen oder nach dem Neuladen noch nicht ganz weg
async function offenZeigen() {
  const nutzer = kontoId(), tabs = (await navigator.locks?.query())?.held.map(l => l.name) || [];
  const alle = await offeneFahrten(nutzer).catch(() => []), da = alle.filter(f => !tabs.includes('rk-fahrt-' + f.zeit));
  if (nutzer !== kontoId()) return;          // inzwischen ist das Konto geladen
  for (const { zeit } of alle) if (!wartet.has(zeit) && tabs.includes('rk-fahrt-' + zeit)) {
    wartet.add(zeit); navigator.locks.request('rk-fahrt-' + zeit, () => {}).then(() => { wartet.delete(zeit); offenZeigen(); });
  }
  $('w-offen').hidden = !da.length;
  $('w-offen').innerHTML = da.map(f => `<div><p><b>Diese Fahrt ist noch nicht gespeichert</b><span>${sicher(f.namen.join(' + '))}, ${wann(f.zeit)} um ${new Date(f.zeit * 1000).toLocaleTimeString('de', { hour: 'numeric', minute: '2-digit' })}, ${uhr(f.punkte.length)} gefahren</span></p>
    <div class="rufe"><button type="button" class="haupt">Speichern</button><button type="button">Verwerfen</button></div></div>`).join('');
  da.forEach((f, k) => {
    const [ja, nein] = $('w-offen').children[k].querySelectorAll('button');
    ja.onclick = () => { Object.assign(S, { W: f, namen: f.namen, bias: f.bias, messZ: f.messZ, punkte: f.punkte, grenzen: f.grenzen, simuliert: false }); $('start').hidden = true; beenden(); };
    nein.onclick = async () => { if (confirm('Diese Fahrt endgültig löschen?')) { await fahrtVergessen(nutzer, f.zeit); offenZeigen(); } };
  });
}
offenZeigen();
$('e-laden').addEventListener('click', () => { if ($('e-laden').href) vergessen(); });
async function beenden() {
  zwischenlagern();
  try { await abschliessen(); } catch (e) {
    fehlerMerken('Ende der Fahrt: ' + e.message); $('e-sichern').hidden = true; $('e-datei').classList.add('wichtig');
    $('e-datei').textContent = 'Beim Speichern ist ein Fehler aufgetreten. Die Fahrt ist nicht verloren: Sie liegt in diesem Browser und steht nach „Neue Fahrt“ auf der Startseite. Bitte melde den Fehler.';
  }
}
async function abschliessen() {
  clearInterval(S.uhr);
  const W = S.W; S.W = null; S.id = W.id;
  if (E.erg) zielSetzen(null);
  S.videoId = S.film?.id || video.id();       // für das Bild der Fahrt
  musik.aus(); video.merken(); video.halt(); kleinEnde();
  if (document.fullscreenElement) document.exitFullscreen();
  $('fahrt').hidden = true; $('ende').hidden = false;
  if (S.live) liveMelden();
  $('e-jubel').textContent = S.rufer.size ? `Angefeuert von ${new Intl.ListFormat('de').format(S.rufer)}` : '';
  $('e-titel').textContent = `${S.namen.join(' + ')} · ${Math.round(S.bias * 100)} %${S.simuliert ? ' · Simulator, zählt nicht' : ''}`;
  if (S.punkte.length < 30) { $('e-zahlen').textContent = 'Zu kurz zum Speichern (unter 30 Sekunden).'; $('e-sichern').hidden = true; return; }
  const k = kennzahlen(S.punkte, E.ftp), zahl = (wert, name) => `<div><b>${wert}</b><span>${name}</span></div>`;
  $('e-zahlen').innerHTML = zahl(uhr(k.sekunden), 'Fahrzeit') + zahl(Math.round(k.watt) + ' W', 'Leistung im Mittel') + zahl(Math.round(k.np) + ' W', 'Normalized Power')
    + zahl(k.hf ? Math.round(k.hf) : '·', 'Puls im Mittel') + zahl(k.hfMax ? Math.round(k.hfMax) : '·', 'Puls höchstens') + zahl(Math.round(k.kj) + ' kJ', 'Arbeit') + zahl((k.strecke / 1000).toFixed(1).replace('.', ',') + ' km', 'Strecke');
  const pfad = await speichern(); if (pfad) vergessen();
  $('e-datei').textContent = pfad ? 'Gespeichert: ' + pfad : LOKAL ? 'Der Server hat die Datei nicht gespeichert, bitte herunterladen.' : '';
  $('e-zeigen').hidden = !pfad;
  const fit = new File([datei()], dateiname() + '.fit', { type: 'application/octet-stream' });
  $('e-laden').href = URL.createObjectURL(fit);
  $('e-laden').download = dateiname() + '.fit';
  if (TOUCH && navigator.canShare?.({ files: [fit] })) {   // iPhone: in Dateien sichern oder an eine andere App geben
    $('e-teilen').hidden = false; $('e-teilen').onclick = () => navigator.share({ files: [fit] }).then(vergessen, () => {});
  }
  const test = auswerten(S.punkte); testZeigen(test);
  if (!S.simuliert) {
    const gelernt = lernen(S.punkte, S.punkte[0].t * 1000);   // das Pulsmodell lernt aus dieser Fahrt
    if (S.punkte.length >= 300) {            // für die Analyse: Messung, Dauer und Testergebnis dieser Fahrt
      const m = messung(S.punkte, S.messZ), e = { t: S.punkte[0].t, d: Math.round(k.sekunden), ...(!m?.grund && m), ...(gelernt && { st: jeWatt(gelernt) }), ...(test && { test: [test.name, test.ftp] }) };
      fahrtMerken(e); heuteZeigen(E.ftp, m?.grund ? m : m && e);
    }
  }
  // Radfilm dieser Fahrt: ab einer Minute gesehen fragen, wie er war; ganz gesehen zählt auch ohne Sterne
  const fs = S.film && videoStelle(S.film.id);
  if (fs === 'x' || fs >= 60) { $('e-film').hidden = false; $('e-filmtitel').textContent = `Wie war „${S.film.titel}“?`; if (fs === 'x') filmNotieren(S.film, 0); }
  // Bild zum Teilen, schon jetzt gezeichnet: das Teilen-Menü öffnet sich nur direkt nach dem Antippen
  const d = new Date(S.punkte[0].t * 1000), art = `${W.kat} · ${Math.round(S.bias * 100)} %`;
  const bildMachen = () => fahrtBild({ titel: S.namen.join(' + '), art, datum: d.toLocaleDateString('de', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }), punkte: S.punkte, ftp: E.ftp, k, video: E.bildVideo && S.videoId }).then(blob => {
    const bild = S.bild = new File([blob], dateiname() + '.png', { type: 'image/png' }), teilen = TOUCH && navigator.canShare?.({ files: [bild] });
    $('e-bildvorschau').src = URL.createObjectURL(bild); $('e-bildvorschau').hidden = false;
    $('e-bild').textContent = teilen ? 'Bild teilen' : 'Bild herunterladen'; $('e-bild').hidden = false;
    $('e-bild').onclick = () => teilen ? navigator.share({ files: [bild] }).catch(() => {}) : Object.assign(document.createElement('a'), { href: URL.createObjectURL(bild), download: bild.name }).click();
  }).catch(e => fehlerMerken('Bild: ' + e.message));
  $('e-bildvideo-zeile').hidden = !S.videoId; $('e-bildvideo').checked = !!E.bildVideo;
  $('e-bildvideo').onchange = () => { einstellen({ bildVideo: $('e-bildvideo').checked }); bildMachen(); };   // die Wahl bleibt für die nächste Fahrt
  bildMachen();
  const rund = x => x ? Math.round(x) : null;
  fahrtFertig({ zeit: S.punkte[0].t, trainings: S.namen.map(n => TRAININGS.find(w => w.name === n).id), dauer: rund(k.sekunden), intensitaet: Math.round(S.bias * 100), belastung: Math.round(k.belastung) },
    { watt: rund(k.watt), np: rund(k.np), hf: rund(k.hf), hfmax: rund(k.hfMax), kurve: gefahreneKurve(S.punkte, E.ftp), fitness: fitness(E.ftp, S.punkte[0].t) }, !S.simuliert && S.punkte.length >= 300, fit);
}

// FTP-Test: Werte in Watt und Watt je kg, die FTP übernimmt erst ein Klick
function testZeigen(t) {
  if (!t || S.simuliert) return;
  const kg = x => (x / E.gewicht).toFixed(1).replace('.', ',');
  $('e-test').hidden = false; $('e-testname').textContent = t.name;
  $('e-testwerte').innerHTML = t.werte.map(([name, w, dauer]) => `<div><b>${w} W</b><span>${name} · ${dauer} · ${kg(w)} W/kg</span></div>`).join('');
  $('e-ftp').textContent = t.ftp === E.ftp ? `Neue FTP ${t.ftp} W, wie bisher` : `FTP ${t.ftp} W übernehmen (bisher ${E.ftp} W)`;
  $('e-ftp').disabled = t.ftp === E.ftp;
  $('e-ftp').onclick = () => { einstellen({ ftp: t.ftp, am: Date.now() }); baldAbgleichen(); $('e-ftp').textContent = `FTP ist jetzt ${t.ftp} W`; $('e-ftp').disabled = true; };
}

// Sterne: ein Klick bewertet diese Fahrt, ein weiterer ändert die Bewertung
$('e-sterne').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !S.id) return;
  const liste = bewertungen[S.id] ||= [];
  if (S.bewertet) liste.splice(liste.findIndex(x => x.am === S.bewertet), 1);
  S.bewertet ||= Date.now();
  liste.push({ datum: new Date().toISOString().slice(0, 10), sterne: +b.dataset.n, am: S.bewertet });
  localStorage.setItem('rk-bewertungen', JSON.stringify(bewertungen)); baldAbgleichen(); bewertet(+b.dataset.n);
  for (const x of $('e-sterne').children) x.classList.toggle('an', +x.dataset.n <= +b.dataset.n);
});
$('e-filmsterne').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !S.film) return;
  filmNotieren(S.film, +b.dataset.n);
  for (const x of $('e-filmsterne').children) x.classList.toggle('an', +x.dataset.n <= +b.dataset.n);
});
$('e-zeigen').addEventListener('click', () => fetch('/api/zeigen?name=' + encodeURIComponent(S.name), { method: 'POST' }));
$('e-neu').addEventListener('click', () => location.reload());
