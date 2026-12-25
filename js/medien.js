// Video (YouTube-Playlist oder einzelnes Video), Musik aus dem Ordner musik/ und Signaltöne.

// Läuft die Seite vom eigenen Server (server.py)? Nur dann gibt es den Musikordner und das Speichern der Fahrten.
export const LOKAL = ['localhost', '127.0.0.1'].includes(location.hostname) && location.port === '8925';
// Läuft sie vom Server mit Konto (konto/server.js)?
export const KONTO = !LOKAL && !location.hostname.endsWith('github.io');

// ---------- Video ----------
let yt = null, selbstAngehalten = false, schluessel = null, ziel = null, danach = '';   // danach: was nach dem vorangestellten Film kommt

function zerlegen(text) {
  const t = text.trim();
  const liste = /[?&]list=([\w-]+)/.exec(t)?.[1] || (/^(PL|UU|FL|OL|RD)[\w-]{10,}$/.test(t) ? t : null);
  const film = /(?:[?&]v=|youtu\.be\/|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/.exec(t)?.[1] || (/^[\w-]{11}$/.test(t) ? t : null);
  return { liste, film };
}
export const quelleGueltig = text => { const q = zerlegen(text); return !!(q.liste || q.film); };

// Was schon gesehen ist, je Video: 'x' = zu Ende gesehen, Zahl = bis zu dieser Sekunde.
// stellen: je Playlist oder Einzelvideo, wo es zuletzt stand { id, zeit, titel, am }. Bleibt im Browser, mit Konto zusätzlich auf dem Server.
const lesen = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const stand = lesen('rk-videos'), stellen = lesen('rk-stellen');
const alt = lesen('rk-merker'); if (alt.quelle) stellen[alt.quelle] ||= { id: '', zeit: alt.zeit, titel: alt.titel || '', am: 0 };   // so hieß es bis Dezember 2026
let vergessen = +localStorage.getItem('rk-vergessen') || 0;
const standSichern = () => { localStorage.setItem('rk-videos', JSON.stringify(stand)); localStorage.setItem('rk-stellen', JSON.stringify(stellen)); localStorage.setItem('rk-vergessen', vergessen); localStorage.removeItem('rk-merker'); };
addEventListener('storage', e => {          // anderes Fenster der App: übernehmen statt später überschreiben
  if (!e.newValue) return;
  try {
    if (e.key === 'rk-videos' || e.key === 'rk-stellen') { const hier = e.key === 'rk-videos' ? stand : stellen; for (const k in hier) delete hier[k]; Object.assign(hier, JSON.parse(e.newValue)); }
    if (e.key === 'rk-vergessen') vergessen = +e.newValue || 0;
  } catch {}
});
export const gesehenAnzahl = () => Object.values(stand).filter(v => v === 'x').length;
export function gesehenVergessen() { videoStandSetzen({ videos: {}, stellen: {}, vergessen: Date.now() }); }
export const videoStand = () => ({ videos: { ...stand }, stellen: { ...stellen }, vergessen });
export function videoStandSetzen(neu) {
  for (const [hier, dort] of [[stand, neu.videos], [stellen, neu.stellen]]) { for (const k in hier) delete hier[k]; Object.assign(hier, dort); }
  vergessen = neu.vergessen; standSichern();
}

// Wo diese Quelle zuletzt stand, und was sonst noch angefangen ist (für die Startseite)
export function gemerkt(text) { const q = zerlegen(text); return stellen[q.liste || q.film] || null; }
export function angefangen(ausser) {
  const q = zerlegen(ausser);
  return Object.entries(stellen).filter(([k, s]) => k !== (q.liste || q.film) && s.titel && stand[k] !== 'x').sort((a, b) => b[1].am - a[1].am).slice(0, 3).map(([quelle, s]) => ({ quelle, ...s }));
}

// Ausgesuchte Videos einer Playlist, soweit noch nicht gesehen, in der gewünschten Reihenfolge. Stehen bei der Stelle der Playlist.
const wahl = k => (stellen[k]?.auswahl || []).filter(id => stand[id] !== 'x');
export const istPlaylist = text => !!zerlegen(text).liste;
export const auswahl = text => wahl(zerlegen(text).liste);
export function auswahlSetzen(text, ids) { const k = zerlegen(text).liste; stellen[k] = { id: '', zeit: 0, titel: '', ...stellen[k], auswahl: ids, am: Date.now() }; standSichern(); }
export const videoStelle = id => stand[id];
export const quelleAuskunft = text => { const { liste, film } = zerlegen(text); return liste || film ? 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/' + (liste ? 'playlist?list=' + liste : 'watch?v=' + film)) : ''; };   // dort steht, wie sie heißt (js/titel.js)
export function videosGesehen(ids) { for (const id of ids) stand[id] = 'x'; standSichern(); }

let istListe = false, gestartet = false, aktuell = '';
const kennung = () => yt.getVideoData()?.video_id;
const gesperrt = new Set();                  // in dieser Fahrt nicht abspielbar
// Platz des nächsten ausgesuchten Videos (-1: keins ausgesucht oder alle gesehen)
function ausgesucht(ausser) {
  const l = yt.getPlaylist() || [];
  return l.indexOf(wahl(schluessel).find(id => id !== ausser && !gesperrt.has(id) && l.includes(id)));
}
// Platz des ersten Videos ab `ab`, das noch nicht zu Ende gesehen ist (-1: keines mehr)
function offen(ab) {
  const l = yt.getPlaylist() || [];
  for (let i = ab; i < l.length; i++) if (stand[l[i]] !== 'x' && !gesperrt.has(l[i])) return i;
  return -1;
}
// Erst das Ausgesuchte. Sonst geht eine Playlist bei dem Video weiter, das zuletzt lief, sonst beim nächsten offenen danach, sonst beim ersten offenen überhaupt
function einstieg() {
  const a = ausgesucht(); if (a >= 0) return a;
  const i = (yt.getPlaylist() || []).indexOf(stellen[schluessel]?.id), danach = i < 0 ? -1 : offen(i);
  return Math.max(0, danach >= 0 ? danach : offen(0));
}
const weiterspringen = () => {
  let i = ausgesucht(kennung());
  if (i < 0) i = offen(yt.getPlaylistIndex() + 1);
  if (i < 0) i = offen(0);                   // am Ende der Liste: was davor noch offen ist
  if (i >= 0) yt.playVideoAt(i);
  return i >= 0;
};

function zustand(e) {
  const id = kennung();
  if (istListe && e.data === 5 && !gestartet) { gestartet = true; yt.playVideoAt(einstieg()); }   // Liste liegt bereit
  else if (e.data === 0 && id) { stand[id] = 'x'; standSichern(); if (istListe) weiterspringen(); else nachDemFilm(); }   // zu Ende gesehen
  else if (e.data === 1 && id && id !== aktuell) {                                                                // ein anderes Video läuft an
    aktuell = id;
    if (stand[id] === 'x' && istListe && weiterspringen()) return;                                                // schon gesehen: überspringen
    if (stand[id] > 15) yt.seekTo(stand[id] - 5, true);                                                           // angefangen: dort weiter
  }
}

// Bricht der Player mittendrin ab (Fehler 5), dasselbe Video an der Stelle neu laden, höchstens dreimal je Video. Gesperrte oder gelöschte überspringen.
let neuGeladen = { id: '', mal: 0 };
function fehler(e) {
  const id = kennung();
  if (e.data === 5 && id && id === aktuell) {
    if (neuGeladen.id !== id) neuGeladen = { id, mal: 0 };
    if (neuGeladen.mal++ < 3) {
      video.merken(); aktuell = '';          // beim Anlaufen springt zustand() an die gemerkte Stelle
      if (stand[id] === 'x' && (istListe ? weiterspringen() : nachDemFilm())) return;   // Abbruch im Abspann: gilt als zu Ende
      return istListe ? yt.playVideoAt(yt.getPlaylistIndex()) : yt.loadVideoById(id);
    }
  }
  if (id) gesperrt.add(id);
  if (!istListe) nachDemFilm(); else if (!weiterspringen()) yt.nextVideo();
}
function nachDemFilm() { if (!danach) return false; videoWechseln(danach); return true; }

let api = null, angelegt = false;
const ytApi = () => api ||= new Promise((ja, nein) => {
  window.onYouTubeIframeAPIReady = ja;
  document.head.append(Object.assign(document.createElement('script'), { src: 'https://www.youtube.com/iframe_api', onerror: () => { api = null; nein(new Error('YouTube lädt nicht')); } }));
});

// Ein unsichtbarer Player zum Nachsehen, der danach wieder verschwindet
async function nachsehen(tun) {
  let player = null; const feld = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'unsichtbar' }));
  try {
    await ytApi();
    await new Promise((ja, nein) => { setTimeout(() => nein(new Error('keine Antwort')), 20000); player = new YT.Player(feld.appendChild(document.createElement('div')), { width: 200, height: 200, events: { onReady: ja } }); });
    return await tun(player);
  } finally { try { player?.destroy(); } catch {} feld.remove(); }
}
const warten = ms => new Promise(r => setTimeout(r, ms));

// Die Kennungen aller Videos einer Playlist (YouTube nennt höchstens 200)
export async function listeHolen(text) {
  const { liste } = zerlegen(text);
  if (schluessel === liste && bereit() && yt.getPlaylist()?.length) return yt.getPlaylist();
  return nachsehen(async player => {
    for (let mal = 0; mal < 120; mal++) {
      if (mal % 40 === 0) player.cuePlaylist({ listType: 'playlist', list: liste });   // manchmal kommt nichts: noch einmal
      await warten(250);
      const l = player.getPlaylist(); if (l?.length) return l;
    }
    throw new Error('keine Antwort');
  });
}

// Die Länge der Videos in Sekunden. Der Player nennt sie, sobald ein Video bereitliegt, also eins nach dem anderen. Einmal geholte bleiben im Browser.
const laengen = lesen('rk-laengen');
export const videoLaenge = id => laengen[id];
export async function laengenHolen(ids, weiter, melden) {
  const fehlt = ids.filter(id => !laengen[id]); if (!fehlt.length) return;
  await nachsehen(async player => {
    for (const id of fehlt) {
      if (!weiter()) break;
      player.cueVideoById(id);
      for (let i = 0; i < 40 && !laengen[id]; i++) { await warten(50); if (player.getVideoData()?.video_id === id) { const d = Math.round(player.getDuration()); if (d) laengen[id] = d; } }
      melden();
    }
  }).finally(() => localStorage.setItem('rk-laengen', JSON.stringify(laengen)));
}

// Lädt den Player. Ohne gültige Adresse passiert nichts. Mit film (Kennung) läuft der zuerst.
export function videoLaden(text, film) {
  danach = film ? text : '';
  const q = ziel = zerlegen(film || text);
  schluessel = q.liste || q.film;
  if (!schluessel) return;
  istListe = !!q.liste; angelegt = true;
  ytApi().then(() => {     // fs: am Handy kein Vollbild von YouTube, es würde die Intervalle verdecken
    yt = new YT.Player('video', {
      width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0, fs: matchMedia('(pointer: coarse)').matches ? 0 : 1 }, ...(q.liste ? {} : { videoId: q.film }),
      events: {
        onReady: () => { if (ziel === q && q.film && !q.liste) yt.playVideo(); else anspielen(); },
        onStateChange: zustand,
        onError: fehler,
      },
    });
  }, () => { angelegt = false; });
}

const bereit = () => yt && yt.getPlayerState;
function anspielen(versuch = 0) {
  if (ziel.liste) {
    const q = ziel; yt.cuePlaylist({ listType: 'playlist', list: q.liste });
    if (versuch < 5) setTimeout(() => { if (ziel === q && !gestartet) anspielen(versuch + 1); }, 12000);   // manchmal liefert YouTube die Liste nicht: noch einmal
  } else if (ziel.film) yt.loadVideoById(ziel.film); else yt.stopVideo();
}

// Während der Fahrt eine andere Adresse eingetragen
export function videoWechseln(text, film) {
  danach = film ? text : '';
  const q = zerlegen(film || text);
  if ((q.liste || q.film) === schluessel) {  // dieselbe Playlist, aber vielleicht anders ausgesucht
    const i = istListe && gestartet && bereit() ? ausgesucht() : -1;
    if (i >= 0 && yt.getPlaylist()[i] !== kennung()) { video.merken(); yt.playVideoAt(i); }
    else if (i < 0 && istListe && gestartet && bereit() && stand[kennung()] === 'x') weiterspringen();   // gerade als gesehen abgehakt
    return;
  }
  if (!yt && !angelegt) return videoLaden(text, film);   // bisher lief die Fahrt ohne Video
  video.merken();
  ziel = q; schluessel = q.liste || q.film; istListe = !!q.liste; gestartet = selbstAngehalten = false; aktuell = '';
  if (bereit()) anspielen();                 // sonst übernimmt es onReady
}
export const video = {
  // hält nur an, was gerade läuft, und setzt nur fort, was es selbst angehalten hat
  id: () => bereit() ? kennung() : null,    // das Video, das gerade geladen ist
  halt() { if (bereit() && [1, 3].includes(yt.getPlayerState())) { yt.pauseVideo(); selbstAngehalten = true; } },
  weiter() { if (bereit() && selbstAngehalten) yt.playVideo(); selbstAngehalten = false; },
  // geladen, aber noch nie gelaufen: der Browser verlangt einen Tipp auf das Video
  wartet: () => !!bereit() && !aktuell && ![1, 3].includes(yt.getPlayerState()),
  // hakt das laufende Video als gesehen ab und geht zum nächsten offenen. Zurück kommen die Stelle und der Weg dorthin, falls es ein Versehen war
  naechstes() {
    if (!bereit()) return null;
    video.merken();
    const id = kennung(), zeit = yt.getCurrentTime(), platz = istListe ? yt.getPlaylistIndex() : -1, nach = danach, war = videoStand();
    if (id) { stand[id] = 'x'; standSichern(); }
    if (!istListe) nachDemFilm(); else if (!weiterspringen()) yt.nextVideo();
    return id ? [zeit, () => {
      if (platz < 0) videoWechseln(nach, id); else { aktuell = ''; yt.playVideoAt(platz); }
      war.videos[id] = Math.floor(zeit) + 5; videoStandSetzen(war);   // zustand() springt beim Anlaufen 5 s vor die gemerkte Stelle, hier soll es genau die alte sein
    }] : null;
  },
  // merkt die Stelle des laufenden Videos; kurz vor Schluss gilt es als gesehen
  merken() {
    if (!bereit()) return;
    const id = kennung(), t = yt.getCurrentTime(), d = yt.getDuration();
    if (!id || !t) return;
    if (stand[id] !== 'x') stand[id] = d && d - t < 20 ? 'x' : Math.floor(t);
    const a = wahl(schluessel);
    stellen[schluessel] = { id, zeit: Math.floor(t), titel: yt.getVideoData().title || '', am: Date.now(), ...(a.length && { auswahl: a }) };
    standSichern();
  },
};

// ---------- Töne ----------
let ctx = null;
const klang = () => { ctx ||= new AudioContext(); if (ctx.state !== 'running') ctx.resume(); return ctx; };   // nach einem Anruf oder App-Wechsel steht er sonst

export function piep(hz, dauer) {
  const c = klang(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
  o.frequency.value = hz; o.connect(g); g.connect(c.destination);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
  o.start(t); o.stop(t + dauer + 0.05);
}

// ---------- Musik ----------
// Takt und Dateien laufen durch einen Analysator, damit die Animation der Musik folgen kann. Bei Spotify gibt es diese Daten nicht.
let analyse = null, daten = null;
function analysator() {
  if (!analyse) {
    const c = klang();
    analyse = c.createAnalyser(); analyse.fftSize = 1024; analyse.smoothingTimeConstant = 0.7; analyse.connect(c.destination);
    daten = new Uint8Array(analyse.frequencyBinCount);
  }
  return analyse;
}
// Lautstärke je Frequenz (0 bis 255), oder null, wenn gerade nichts Messbares spielt
export function spektrum() {
  if (laeuft !== 'datei' && laeuft !== 'takt') return null;
  analyse.getByteFrequencyData(daten);
  return daten;
}

// Liegen Dateien in musik/, laufen sie der Reihe nach (zufällig gemischt) und machen dort weiter, wo sie aufgehört haben.
// Sonst spielt ein einfacher Takt aus dem Rechner.
const audio = new Audio();
let titel = [], nr = 0, blende = 0, takt = null;
const setzen = () => { audio.src = '/musik/' + encodeURIComponent(titel[nr % titel.length]); };

function blenden(ziel) {
  clearInterval(blende);
  blende = setInterval(() => {
    audio.volume = Math.max(0, Math.min(1, audio.volume + (ziel > audio.volume ? 0.1 : -0.1)));
    if (Math.abs(audio.volume - ziel) < 0.05) { clearInterval(blende); if (!ziel) audio.pause(); }
  }, 80);
}

function taktAn() {
  const c = klang(), aus = c.createGain(), achtel = 60 / 128 / 2, bass = [55, 55, 65.4, 49];
  aus.gain.value = 0.0001; aus.gain.exponentialRampToValueAtTime(0.6, c.currentTime + 0.8); aus.connect(analysator());
  const ton = (art, hz, t, laut, dauer, hzEnde) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = art; o.frequency.setValueAtTime(hz, t); if (hzEnde) o.frequency.exponentialRampToValueAtTime(hzEnde, t + dauer);
    g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    o.connect(g); g.connect(aus); o.start(t); o.stop(t + dauer + 0.02);
  };
  let dran = c.currentTime + 0.05, schritt = 0;
  const uhr = setInterval(() => {
    for (; dran < c.currentTime + 0.3; dran += achtel, schritt++) {
      const grund = bass[Math.floor(schritt / 8) % 4];
      if (schritt % 2 === 0) ton('sine', 150, dran, 1, 0.22, 45);          // Bassdrum auf jeden Schlag
      else ton('square', 6200, dran, 0.04, 0.04);                          // Hi-Hat dazwischen
      ton('triangle', grund * (schritt % 2 ? 2 : 1), dran, 0.35, 0.2);     // Bass in Oktaven
      if (schritt % 8 === 6) ton('triangle', grund * 6, dran, 0.12, 0.3);  // ein heller Ton je Takt
    }
  }, 60);
  takt = { aus, uhr };
}

function taktAus() {
  const c = klang(), { aus, uhr } = takt; takt = null;
  aus.gain.setValueAtTime(aus.gain.value, c.currentTime); aus.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.6);
  setTimeout(() => { clearInterval(uhr); aus.disconnect(); }, 700);
}

// Spotify: eingebetteter Player (Playlist, Album oder Lied), gesteuert über Spotifys iFrame-API. Lautstärke lässt sich dort nicht regeln.
function spotifyUri(text) {
  const m = /spotify\.com\/(?:intl-[\w-]+\/)?(playlist|album|track|artist)\/(\w+)/.exec(text) || /^\s*spotify:(playlist|album|track|artist):(\w+)\s*$/.exec(text);
  return m ? `spotify:${m[1]}:${m[2]}` : null;
}
export const spotifyGueltig = text => !!spotifyUri(text);
export const spotifyArt = text => ({ playlist: 'Playlist', album: 'Album', track: 'Lied', artist: 'Künstler' })[spotifyUri(text)?.split(':')[1]];
export const spotifyAuskunft = text => { const [, art, id] = spotifyUri(text)?.split(':') || []; return id ? 'https://open.spotify.com/oembed?url=' + encodeURIComponent(`https://open.spotify.com/${art}/${id}`) : ''; };
// Der Player lässt sich nicht bei einem bestimmten Lied starten, aber wer ans Ende eines Liedes spult, landet beim nächsten.
// So geht eine Playlist beim nächsten Training nach dem zuletzt gehörten Lied weiter. Je Musikstart höchstens 12 Lieder oder 10 s, den Rest beim nächsten Mal.
const liedSchluessel = uri => uri.replaceAll(':', '-');
export const liedStelle = text => { const uri = spotifyUri(text); return uri && stellen[liedSchluessel(uri)]?.zeit || 0; };
const liedMerken = nr => { stellen[liedSchluessel(spotifyJetzt)] = { id: '', zeit: nr, titel: '', am: Date.now() }; standSichern(); };
let lied = null;                             // nr: das wievielte Lied läuft (ab 0), ziel: bis dahin vorspulen
function spotifyMeldung({ data: d }) {
  if (laeuft !== 'spotify' || !d.duration) return;
  if (d.playingURI !== lied.uri) { lied.uri = d.playingURI; lied.nr++; lied.neu = true; lied.gehoert = false; clearTimeout(lied.schluss); lied.schluss = 0; }
  if (lied.nr < lied.ziel && lied.neu && lied.spruenge > 0 && Date.now() < lied.frist) { lied.neu = false; lied.spruenge--; spotify.seek(Math.floor(d.duration / 1000)); }
  if (lied.nr >= lied.ziel && !lied.gehoert && d.position > Math.min(30000, d.duration / 2)) { lied.gehoert = true; liedMerken(lied.nr + 1); }
  // Nach dem letzten Lied bleibt der Player am Ende stehen: wieder von vorn
  if (d.position < d.duration - 300) { clearTimeout(lied.schluss); lied.schluss = 0; }
  else lied.schluss ||= setTimeout(() => { if (laeuft !== 'spotify') return; Object.assign(lied, { uri: '', nr: -1, ziel: 0, schluss: 0 }); liedMerken(0); spotify.resume(); }, 4000);
}
let spotify = null, spotifyLief = false, spotifyJetzt = null, spotifyApi = null, laeuft = '';
function spotifyLaden(uri) {
  spotifyJetzt = uri; spotify = null; spotifyLief = false; clearTimeout(lied?.schluss);
  const feld = document.getElementById('spotify'); feld.textContent = '';
  if (!uri) return;
  const bauen = api => {
    spotifyApi = api;                        // Spotify ersetzt das innere Feld durch seinen Player
    api.createController(feld.appendChild(document.createElement('div')), { uri, width: '100%', height: 80 }, c => {
      c.addListener('ready', () => { if (spotifyJetzt === uri && spotify !== c) { spotify = c; lied = { uri: '', nr: -1, ziel: stellen[liedSchluessel(uri)]?.zeit || 0, schluss: 0 }; } });
      c.addListener('playback_update', e => { if (spotify === c) spotifyMeldung(e); });
    });
  };
  if (spotifyApi) return bauen(spotifyApi);
  window.onSpotifyIframeApiReady = bauen;
  document.head.append(Object.assign(document.createElement('script'), { src: 'https://open.spotify.com/embed/iframe-api/v1' }));
}

export const musik = {
  // Reihenfolge: Spotify, wenn eine Adresse eingetragen ist und der Player lädt, sonst der Ordner musik/, sonst der Takt
  async laden(spotifyText) {
    spotifyLaden(spotifyUri(spotifyText || ''));
    if (!LOKAL) return;
    try { titel = (await (await fetch('/api/musik')).json()).sort(() => Math.random() - 0.5); } catch { titel = []; }
    if (!titel.length) return;
    setzen();
    klang().createMediaElementSource(audio).connect(analysator());
    audio.addEventListener('ended', () => { nr++; setzen(); audio.play(); });
  },
  wechseln(spotifyText) {
    const uri = spotifyUri(spotifyText || '');
    if (uri !== spotifyJetzt) spotifyLaden(uri);
  },
  an() {
    if (laeuft) return;
    if (spotify) { laeuft = 'spotify'; Object.assign(lied, { neu: true, spruenge: 12, frist: Date.now() + 10000 }); spotifyLief ? spotify.resume() : spotify.play(); spotifyLief = true; }   // play() finge die Liste von vorn an
    else if (titel.length) { laeuft = 'datei'; audio.volume = 0; audio.play(); blenden(1); }
    else { laeuft = 'takt'; taktAn(); }
  },
  aus() {
    if (laeuft === 'spotify') spotify.pause(); else if (laeuft === 'datei') blenden(0); else if (laeuft === 'takt') taktAus();
    laeuft = '';
  },
};
