// Kleines Fenster, das immer vorn bleibt: für Filme in einem anderen Tab. Netflix und die meisten anderen lassen sich nicht einbetten.
// Document Picture-in-Picture, gibt es nur in Chrome und Edge am Rechner. Es zeigt dieselben Texte wie die Leiste und die Intervall-Ansicht.
import { profil } from './trainings.js';

export const GEHT = 'documentPictureInPicture' in window;
let f = null, bild = null, meldung = 0, groesse;   // f: das Fenster, bild: das Training, dessen Profil darin steht
const $ = id => f.document.getElementById(id), text = id => document.getElementById(id).textContent;

// Geht nur direkt nach einem Klick. tun(taste) wie auf der Tastatur, zu(): das Fenster ist geschlossen
export async function kleinOeffnen(tun, zu) {
  if (f) return;
  // Beim ersten Mal ein flacher Streifen für den oberen oder unteren Rand, breiter als 80 % des Bildschirms lässt Chrome nicht zu. Danach so groß wie zuletzt.
  // In diesem Tab bleibt der Wunsch gleich, dann stellt Chrome auch den Ort wieder her
  groesse ||= JSON.parse(localStorage.getItem('rk-klein')) || { width: Math.round(screen.width * 0.8), height: Math.round(screen.width * 0.08) };
  f = await documentPictureInPicture.requestWindow(groesse);
  const d = f.document;
  d.documentElement.lang = 'de'; d.body.id = 'klein';
  d.head.append(Object.assign(d.createElement('link'), { rel: 'stylesheet', href: new URL('css/style.css', location) }));
  d.body.innerHTML = `
    <div id="p-oben">
      <div id="p-zahlen">
        <span><b id="p-rest"></b><small id="p-seg"></small></span>
        <span><b id="p-watt"></b><small id="p-ziel"></small></span>
        <span><b id="p-hf"></b><small>Puls</small></span>
        <span><b id="p-kad"></b><small>U/min</small></span>
      </div>
      <div id="p-ruf"><b></b><span></span></div>
    </div>
    <div id="p-unten">
      <svg id="p-profil" preserveAspectRatio="none"></svg><span id="p-gesamt"></span>
      <button data-t=" "></button>
      <button data-t="ArrowDown" title="leichter">↓</button><b id="p-intens"></b><button data-t="ArrowUp" title="härter">↑</button>
      <p id="p-meldung"></p>
    </div>`;
  d.body.addEventListener('mousedown', e => e.preventDefault());   // kein Fokus, sonst löst die Leertaste den Knopf aus
  d.body.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) tun(b.dataset.t); });
  f.addEventListener('keydown', e => { if ([' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); tun(e.key); } });
  setTimeout(() => f?.addEventListener('resize', () => localStorage.setItem('rk-klein', JSON.stringify({ width: f.innerWidth, height: f.innerHeight }))), 1000);   // erst dann, denn auch das Öffnen selbst löst resize aus
  f.addEventListener('pagehide', () => { f = bild = null; zu(); });
  f.navigator.wakeLock?.request('screen').catch(() => {});   // die Seite selbst darf das verdeckt nicht
}
export const kleinZu = () => f?.close();

// gross: es gilt die Intervall-Ansicht. ruf: 'anhalten' oder 'weiter', solange das Fenster dazu auffordert, sonst ''. grund: warum, wenn kein Intervall bevorsteht
export function kleinZeigen({ W, t, gross, pause, ruf, grund, ton }) {
  if (!f) return;
  if (bild !== W) {
    bild = W; $('p-profil').setAttribute('viewBox', `0 -15 ${W.D} 175`);
    $('p-profil').innerHTML = `${profil(W)}<rect id="p-weg" y="-15" height="175"/><path id="p-jetzt" vector-effect="non-scaling-stroke"/>`;
  }
  $('p-weg').setAttribute('width', t); $('p-jetzt').setAttribute('d', `M${t} -15V160`);
  for (const [hier, dort] of [['p-rest', gross ? 's-gross' : 'z-rest'], ['p-watt', 'z-watt'], ['p-ziel', 'z-ziel'], ['p-hf', 'z-hf'], ['p-kad', 'z-kad'], ['p-intens', 'z-intens'], ['p-gesamt', 'z-gesamt']]) $(hier).textContent = text(dort);
  $('p-seg').textContent = !gross ? text('z-seg') : text('s-unten').startsWith('dann') ? 'bis ' + /Intervall \d+/.exec(text('s-kopf'))[0] : text('s-kopf').replace(' von ', '/');
  for (const z of ['watt', 'hf']) $('p-' + z).className = document.getElementById('z-' + z).className;
  f.document.querySelector('[data-t=" "]').textContent = pause ? 'Weiter' : 'Pause';
  f.document.body.style.setProperty('--ton', gross && !pause ? ton : '');
  f.document.body.className = ruf;
  if (!ruf) return;
  $('p-ruf').firstElementChild.textContent = 'Film ' + ruf;
  $('p-ruf').lastElementChild.textContent = ruf === 'weiter' ? `${text('z-seg')}, ${text('z-rest')}`
    : /^\d+$/.test(text('s-gross')) ? `${text('s-kopf')} in\xa0${text('s-gross')}\xa0s, ${text('s-unten').replace('dann ', '').replace(' W', '\xa0W')}` : grund || `${text('s-kopf')}, ${text('s-gross')}`;
}
export function kleinMelden(html, ms) {
  if (!f) return;
  $('p-meldung').innerHTML = html; $('p-meldung').classList.add('da');
  clearTimeout(meldung); meldung = setTimeout(() => f && $('p-meldung').classList.remove('da'), ms);
}
// Die Fahrt ist zu Ende: zurück zur Seite führt nur ein Klick im kleinen Fenster
export function kleinEnde() {
  if (!f) return;
  f.document.body.className = 'fertig';
  f.document.body.innerHTML = '<b>Geschafft</b><button class="haupt">Fahrt ansehen</button>';
  f.document.querySelector('button').onclick = () => { window.focus(); f.close(); };
}
