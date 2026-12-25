// Name und Bild zu den eingetragenen Adressen, damit auf der Startseite ein Titel steht und keine Adresse.
// Einmal bei YouTube oder Spotify geholt, bleiben beide im Browser, höchstens die letzten sechs.
const bekannt = (() => { try { return JSON.parse(localStorage.getItem('rk-titel')) || {}; } catch { return {}; } })();
const gefragt = new Set();                   // jede Adresse nur einmal, auch wenn nichts zurückkommt

// Verkleinert und als Text, so passt das Bild in den Speicher des Browsers
async function bildKlein(adresse) {
  const b = Object.assign(new Image(), { crossOrigin: 'anonymous', src: adresse }); await b.decode();
  const c = document.createElement('canvas'); c.height = 104; c.width = Math.round(104 * b.naturalWidth / b.naturalHeight);
  c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .8);
}
async function holen(auskunft) {
  const r = await fetch(auskunft); if (!r.ok) return;   // privat, gelöscht oder verschrieben: dann bleibt die Adresse stehen
  const a = await r.json();
  bekannt[auskunft] = { titel: a.title, von: a.author_name || '', bild: await bildKlein(a.thumbnail_url.replace('hqdefault', 'mqdefault')).catch(() => '') };   // mqdefault: ohne schwarze Balken
  for (const alt of Object.keys(bekannt).slice(0, -6)) delete bekannt[alt];
  localStorage.setItem('rk-titel', JSON.stringify(bekannt));
}

// { titel, von, bild } oder nichts. Was fehlt, kommt im Hintergrund, danach läuft fertig()
export function titelZu(auskunft, fertig) {
  if (auskunft && !bekannt[auskunft] && !gefragt.has(auskunft)) { gefragt.add(auskunft); holen(auskunft).catch(() => {}).then(fertig); }
  return bekannt[auskunft];
}
