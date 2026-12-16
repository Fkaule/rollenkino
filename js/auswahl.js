// Videos einer Playlist aussuchen: nur die, die noch nicht zu Ende gesehen sind. Die Reihenfolge des Antippens ist die Reihenfolge beim Fahren.
import { listeHolen, laengenHolen, videoLaenge, videoStelle, auswahl, auswahlSetzen, videosGesehen } from './medien.js';

const $ = id => document.getElementById(id);
const titel = new Map();                     // je Video der Titel, null = gelöscht, privat oder nicht zum Einbetten freigegeben
export async function titelHolen(id) {
  if (!titel.has(id)) {
    const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id));
    titel.set(id, r.ok ? (await r.json()).title : r.status < 500 && r.status !== 429 ? null : '');
  }
  return titel.get(id);
}

export const uhr = s => (s >= 3600 ? Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
export const anfang = id => videoStelle(id) > 15 ? videoStelle(id) - 5 : 0;   // wo es weitergeht
const rest = id => videoLaenge(id) ? Math.max(0, videoLaenge(id) - anfang(id)) : 0;

// zeit() liefert { name, frei, film }: so viele Sekunden zeigt das gewählte Training Video, ein gewählter Radfilm ist schon abgezogen
export function auswahlEinrichten(quelle, zeit, geaendert) {
  const fenster = $('auswahl'), feld = $('a-liste');
  let gewaehlt = [], lauf = 0;
  const gesehen = new Set();                 // abgehakt, gilt erst beim Schließen, bis dahin lässt es sich zurücknehmen

  function nummern() {
    for (const b of feld.children) { const n = gewaehlt.indexOf(b.dataset.id); b.classList.toggle('an', n >= 0); b.querySelector('.wahl').setAttribute('aria-pressed', n >= 0); b.querySelector('i').textContent = n >= 0 ? n + 1 : ''; }
    $('a-stand').textContent = gewaehlt.length ? `${gewaehlt.length} ausgewählt, ${Math.round(gewaehlt.reduce((s, id) => s + rest(id), 0) / 60)} von etwa ${Math.round(zeit().frei / 60)} min` : 'Nichts ausgewählt, die Playlist läuft der Reihe nach';
    passend();
    $('a-leeren').hidden = !gewaehlt.length;
  }
  // Was neben den Intervallen noch Platz hat: je Video nach allem, was vorher ausgewählt ist
  function passend() {
    const { frei } = zeit(); let summe = 0; const platz = {};
    for (const id of gewaehlt) { platz[id] = frei - summe; summe += rest(id); }
    for (const b of feld.children) {
      const id = b.dataset.id, d = videoLaenge(id), p = platz[id] ?? frei - summe, s = anfang(id);
      const ganz = p >= rest(id) - 20, teil = p >= 60;          // die letzten 20 s zählen nicht
      b.querySelector('em').textContent = d ? uhr(d) : '';
      b.classList.toggle('ganz', !!d && ganz); b.classList.toggle('kaum', !!d && !ganz && !teil);
      b.querySelector('small').textContent = [s ? `weiter ab ${uhr(s)}` : '', !d ? '' : ganz ? 'passt ganz' : teil ? `passt bis ${uhr(s + p)}` : 'passt nicht mehr'].filter(Boolean).join(' · ');
      b.classList.toggle('gesehen', gesehen.has(id)); b.querySelector('.haken').setAttribute('aria-pressed', gesehen.has(id));
      if (gesehen.has(id)) b.querySelector('small').textContent = 'schon gesehen';
    }
    const breite = Math.max(frei, summe) || 1;
    $('a-balken').replaceChildren(...gewaehlt.filter(rest).map(id => Object.assign(document.createElement('i'), { style: `width:${rest(id) / breite * 100}%` })));
    $('a-balken').style.setProperty('--frei', frei / breite * 100 + '%');
    $('a-balken').classList.toggle('voll', summe > frei + 20);
  }
  const setzen = neu => { gewaehlt = neu; auswahlSetzen(quelle(), gewaehlt); nummern(); geaendert(); };

  $('b-auswahl').addEventListener('click', async () => {
    const dieser = ++lauf, text = quelle();
    feld.replaceChildren(); gesehen.clear(); $('a-fuss').hidden = true; $('a-text').textContent = 'Die Playlist wird gelesen …';
    fenster.showModal(); fenster.focus();
    let ids; try { ids = await listeHolen(text); } catch {}
    if (dieser !== lauf || !fenster.open) return;
    if (!ids) { $('a-text').textContent = 'Die Playlist lässt sich gerade nicht lesen. Sie muss öffentlich oder nicht gelistet sein, sonst versuch es gleich noch einmal.'; return; }
    const offen = [...new Set(ids)].filter(id => videoStelle(id) !== 'x');
    gewaehlt = auswahl(text).filter(id => offen.includes(id));
    $('a-text').textContent = offen.length ? `Tippe die Videos in der Reihenfolge an, in der du sie sehen willst. ${zeit().name} lässt neben den Intervallen etwa ${Math.round(zeit().frei / 60)} min Zeit für Videos${zeit().film ? ' nach deinem Radfilm' : ''}, bei hohem Puls weniger. Mit dem Häkchen oben rechts sagst du, dass du ein Video schon kennst.` + (ids.length > offen.length ? ` Gesehene sind ausgeblendet (${ids.length - offen.length}).` : '')
      : 'Alle Videos dieser Playlist sind gesehen.';
    $('a-fuss').hidden = !offen.length;
    const sichtbar = new IntersectionObserver(liste => {     // Titel erst holen, wenn das Video ins Bild kommt
      for (const e of liste) if (e.isIntersecting) {
        sichtbar.unobserve(e.target);
        titelHolen(e.target.dataset.id).then(t => { if (t === null) e.target.remove(); else if (t) e.target.querySelector('b').textContent = t; }).catch(() => {});
      }
    }, { root: fenster, rootMargin: '300px' });
    for (const id of offen) {
      const b = document.createElement('div');
      b.className = 'kachel'; b.dataset.id = id;
      b.innerHTML = `<button type="button" class="wahl"><span class="bild"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/${encodeURIComponent(id)}/mqdefault.jpg"><i></i><em></em></span><b>${titel.get(id) ? '' : `Video ${ids.indexOf(id) + 1}`}</b><small></small></button><button type="button" class="haken" title="Schon gesehen" aria-label="Schon gesehen">✓</button>`;
      if (titel.get(id)) b.querySelector('b').textContent = titel.get(id);
      feld.append(b); sichtbar.observe(b);
    }
    nummern();
    laengenHolen(offen, () => dieser === lauf && fenster.open, nummern).catch(() => {});   // ohne Längen fehlt nur die Angabe, was passt
  });
  feld.addEventListener('click', e => {
    const knopf = e.target.closest('button'), id = knopf?.parentElement.dataset.id; if (!id) return;
    if (knopf.classList.contains('haken')) { if (!gesehen.delete(id)) gesehen.add(id); return setzen(gewaehlt.filter(x => !gesehen.has(x))); }
    gesehen.delete(id);
    setzen(gewaehlt.includes(id) ? gewaehlt.filter(x => x !== id) : [...gewaehlt, id]);
  });
  $('a-leeren').addEventListener('click', () => setzen([]));
  for (const b of fenster.querySelectorAll('.zu, #a-fertig')) b.addEventListener('click', () => fenster.close());
  fenster.addEventListener('close', () => { if (gesehen.size) { videosGesehen(gesehen); gesehen.clear(); geaendert(); } });
}
