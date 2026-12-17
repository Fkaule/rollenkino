// Radfilme zur Inspiration: eine feste Auswahl, dazu das Neueste aus wenigen Kanälen, die fast nur Filme zeigen.
// Geladen wird erst nach „Filme zeigen“, vorher geht nichts an YouTube. Der gewählte Film läuft zuerst, danach die eigene Playlist.
import { listeHolen, laengenHolen, videoLaenge, videoStelle, videosGesehen } from './medien.js';
import { titelHolen, uhr, anfang } from './auswahl.js';

// [Kennung, Titel, von, Minuten]
const FILME = [
  ['T8Gogqu_fSk', 'Dead Ends And Dad', 'Stephan Wieser', 31],
  ['g_joucawmh0', 'Three Peaks & In Between', 'Stephan Wieser', 64],
  ['wsg_CHS4VVY', 'Zwei Prototypen: Bohemian Border Bash', 'Stephan Wieser', 50],
  ['gED-mZEBKus', 'About letting go: Jana Kesenheimer', 'Stephan Wieser', 26],
  ['5sRRL2g-uKM', 'Badlands 2025', 'Stephan Wieser', 22],
  ['Kzl-wZLC5bg', 'Japanese Odyssey', 'Stephan Wieser', 32],
  ['g4uxRYgCbyc', 'Transcontinental Race: Spain to Romania', 'Stephan Wieser', 41],
  ['_VJVs_ktZOg', 'Patagonia’s Wind Almost Broke Us', 'Stephan Wieser', 24],
  ['9gaAOZiYiEQ', 'Crossing America', 'Jonas Deichmann', 54],
  ['akEYDQkgKpk', 'Cape to Cape', 'Jonas Deichmann', 72],
  ['ChKSzzH7-Rk', 'Panamerica Solo', 'Jonas Deichmann', 50],
  ['Ceyj76CT6fA', 'Das Limit bin nur ich', 'Jonas Deichmann', 106],
  ['47O8fRDCphQ', 'The Last Stretch: Tour Divide Record', 'Justinas Leveika', 46],
  ['qqBvfKXChTY', 'Tour Divide 2024, Part 1', 'Justinas Leveika', 35],
  ['9qj0I9HFnUg', 'Tour Divide 2023, Part 1', 'Justinas Leveika', 36],
  ['D2Azzsxzdm8', 'Tour Divide 2023, Part 2', 'Justinas Leveika', 42],
  ['a0cq5QO30EI', 'King of Chaos: Justinas Leveika', 'Tailfin', 35],
  ['8xHsho-zBh8', 'Scratches: Silk Road Mountain Race', 'Tailfin', 25],
  ['ZYRKjKsDgyQ', 'The Divide: Lachlan Morton', 'EF Pro Cycling', 68],
  ['XW1F79sfftA', 'Great Southern Country: 14.200 km around Australia', 'EF Pro Cycling', 108],
  ['iUxdWVVp06E', 'An Unlikely Duo: Lachlan Morton & Keegan Swenson', 'EF Pro Cycling', 24],
  ['zEFEc2Uwy00', 'Paris-Roubaix: A Hell Unlike Any Other', 'EF Pro Cycling', 37],
  ['VrMx_JooERQ', 'The Alt Tour', 'Rapha Films', 38],
  ['e74xncSCoqw', 'GBDuro 2019', 'Rapha Films', 32],
  ['s9LviOF5aJM', 'Leadville Trail 100', 'Rapha Films', 23],
  ['h0hkoee6sI8', 'Gone Racing: Tour Divide', 'Rapha Films', 22],
  ['oHEN9WpVayc', 'Alaska Pipeline FKT', 'Rapha Films', 21],
  ['TG-app2HQR0', 'Cape Epic 2021', 'Rapha Films', 23],
  ['6JtVFGC0Zf0', 'No Plan B: From Cancer to Corsica', 'Rapha Films', 27],
  ['8J2gAY-WZhU', 'Scotland’s North Coast 500 In Three Days', 'GCN', 36],
  ['w1hZMMO2ujU', 'München bis Gardasee: unsere erste Alpenüberquerung', 'GCN auf Deutsch', 31],
  ['EKmUBNQzNng', 'Mallorca an einem Tag umrunden', 'GCN auf Deutsch', 26],
  ['hvpfIV9QG8Q', '270 km auf Teneriffa', 'GCN auf Deutsch', 29],
  ['Vdo7MNLpUvQ', 'Badlands: The Wildest Gravel Challenge In Europe', 'Bikepacking Adventures', 58],
  ['3yQpjE0Gf7E', 'Transcontinental Race 2022: 4.000 km across Europe', 'Bikepacking Adventures', 44],
  ['PH-kqdzTgqE', 'Great St Bernard Pass', 'SAFA Brian', 32],
].map(([id, titel, von, min]) => ({ id, titel, von, sek: min * 60 }));
// Kanalkennung ohne „UC“. Mit „UULF“ davor ist das die Playlist aller langen Videos, neueste zuerst.
const KANAELE = { 'Stephan Wieser': '1zNl0ZlUez6jfeH2ET2hEA', 'Jonas Deichmann': 'oImsSTLLONtfJiGUopJQbA', 'Justinas Leveika': 'KxDBlymlHT0UfGWiRDiWsQ' };
const TAG = 86400000, JE = 4;

const $ = id => document.getElementById(id);
export const filmRest = f => Math.max(0, (videoLaenge(f.id) || f.sek) - anfang(f.id));

// zeit() liefert { frei }: Sekunden mit Video im gewählten Training. gewaehlt(): der gewählte Film oder null. Gibt die Funktion zum Zeichnen zurück.
// tipps(): [{ id, wer, sterne, titel, von, sek }] von Freunden; notieren(film, sterne) merkt einen Film als gesehen
export function filmeEinrichten({ zeit, gewaehlt, waehlen, geaendert, tipps, notieren }) {
  let merk = null, ab = 0, bild = '', holt = false;           // merk: { am, neu: [Film] }, null = noch nie „Filme zeigen“ gedrückt
  try { merk = JSON.parse(localStorage.getItem('rk-filme')); } catch {}
  const sichern = () => localStorage.setItem('rk-filme', JSON.stringify(merk));

  async function neueHolen() {
    if (!merk || holt || Date.now() - merk.am < TAG) return;
    holt = true; const neu = [];
    for (const [von, k] of Object.entries(KANAELE)) try {
      const ids = (await listeHolen('https://www.youtube.com/playlist?list=UULF' + k)).slice(0, 8);
      await laengenHolen(ids, () => true, () => {});
      for (const id of ids.filter(id => videoLaenge(id) >= 900).slice(0, 4)) { const titel = await titelHolen(id); if (titel) neu.push({ id, titel, von, sek: videoLaenge(id) }); }
    } catch {}                                               // dann bleibt es bei der festen Auswahl und dem, was schon da war
    if (neu.length) { merk = { am: Date.now(), neu }; sichern(); zeichnen(); }
    holt = false;
  }

  function zeichnen() {
    $('r-zeigen').hidden = !!merk; $('r-liste').hidden = $('r-andere').hidden = !merk;
    if (!merk) return;
    const { frei } = zeit(), wahl = gewaehlt(), tag = Math.floor(Date.now() / TAG);
    const los = f => { let h = tag; for (const z of f.id) h = Math.imul(h ^ z.charCodeAt(0), 16777619) >>> 0; return h; };   // jeden Tag eine andere Reihenfolge
    const passt = f => filmRest(f) <= frei + 20, t = tipps(), von = id => t.filter(x => x.id === id).sort((a, b) => b.sterne - a.sterne);
    const gut = f => von(f.id).some(x => x.sterne >= 4);   // von Freunden gut bewertet: nach vorn, auch wenn der Film sonst nicht dabei wäre
    const getippt = t.filter(x => x.titel).map(x => ({ id: x.id, titel: x.titel, von: x.von, sek: x.sek }));
    const alle = [...new Map([...getippt, ...merk.neu, ...FILME].map(f => [f.id, f])).values()].filter(f => videoStelle(f.id) !== 'x' && f.id !== wahl?.id)
      .sort((a, b) => gut(b) - gut(a) || passt(b) - passt(a) || los(a) - los(b));
    if (ab >= alle.length) ab = 0;
    const zeigen = [...(wahl ? [wahl] : []), ...alle.slice(ab, ab + JE)].slice(0, JE);
    const neu = JSON.stringify([zeigen.map(f => [f.id, videoStelle(f.id), von(f.id)]), Math.round(frei), wahl?.id]); if (neu === bild) return; bild = neu;
    $('r-andere').hidden = alle.length <= JE;
    $('r-leer').hidden = !!zeigen.length;
    $('r-liste').replaceChildren(...zeigen.map(f => {
      const k = document.createElement('div'), an = f.id === wahl?.id, rest = filmRest(f), s = anfang(f.id);
      k.className = 'kachel' + (an ? ' an' : '') + (passt(f) ? ' ganz' : ''); k.dataset.id = f.id;
      k.innerHTML = `<button type="button" class="wahl" aria-pressed="${an}"><span class="bild"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/${encodeURIComponent(f.id)}/mqdefault.jpg"><i>1</i><em>${uhr(videoLaenge(f.id) || f.sek)}</em></span><b></b><span class="von"></span><small></small></button><button type="button" class="haken" title="Schon gesehen" aria-label="Schon gesehen">✓</button>`;
      k.querySelector('b').textContent = f.titel; k.querySelector('.von').textContent = f.von || '';
      k.querySelector('small').textContent = [an ? 'läuft zuerst' : '', s ? `weiter ab ${uhr(s)}` : '', passt(f) ? 'passt ganz' : frei >= 60 ? `passt bis ${uhr(s + frei)}` : 'passt nicht mehr'].filter(Boolean).join(' · ');
      const tipp = k.querySelector('.wahl').appendChild(document.createElement('span')); tipp.className = 'tipp';   // Namen stammen von anderen, daher nur als Text
      for (const x of von(f.id)) { if (tipp.childNodes.length) tipp.append(' · '); tipp.append(x.wer + ' '); tipp.appendChild(document.createElement('span')).textContent = x.sterne ? '★'.repeat(x.sterne) : 'hat ihn gesehen'; }
      k.querySelector('.wahl').onclick = () => waehlen(an ? null : { id: f.id, titel: f.titel, von: f.von, sek: f.sek });
      k.querySelector('.haken').onclick = () => { if (confirm(`„${f.titel}“ schon gesehen? Dann wird der Film nicht mehr vorgeschlagen.`)) { videosGesehen([f.id]); notieren(f, 0); geaendert(); } };
      return k;
    }));
  }
  $('r-zeigen').addEventListener('click', () => { merk = { am: 0, neu: [] }; sichern(); zeichnen(); neueHolen(); });
  $('r-andere').addEventListener('click', () => { ab += gewaehlt() ? JE - 1 : JE; zeichnen(); });
  neueHolen();
  return zeichnen;
}
