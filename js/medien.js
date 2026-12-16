// Video (YouTube-Playlist oder einzelnes Video), Musik aus dem Ordner musik/ und Signaltöne.

// Läuft die Seite vom eigenen Server (server.py)? Nur dann gibt es den Musikordner und das Speichern der Fahrten.
export const LOKAL = ['localhost', '127.0.0.1'].includes(location.hostname) && location.port === '8925';
// Läuft sie vom Server mit Konto (konto/server.js)?
export const KONTO = !LOKAL && !location.hostname.endsWith('github.io');

// ---------- Video ----------
let yt = null, selbstAngehalten = false, schluessel = null, ziel = null;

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

let istListe = false, gestartet = false, aktuell = '';
const kennung = () => yt.getVideoData()?.video_id;
// Platz des ersten Videos ab `ab`, das noch nicht zu Ende gesehen ist (-1: keines mehr)
function offen(ab) {
  const l = yt.getPlaylist() || [];
  for (let i = ab; i < l.length; i++) if (stand[l[i]] !== 'x') return i;
  return -1;
}
// Eine Playlist geht bei dem Video weiter, das zuletzt lief, sonst beim nächsten offenen danach, sonst beim ersten offenen überhaupt
function einstieg() {
  const i = (yt.getPlaylist() || []).indexOf(stellen[schluessel]?.id), danach = i < 0 ? -1 : offen(i);
  return Math.max(0, danach >= 0 ? danach : offen(0));
}
const weiterspringen = () => { const i = offen(yt.getPlaylistIndex() + 1); if (i >= 0) yt.playVideoAt(i); return i >= 0; };

function zustand(e) {
  const id = kennung();
  if (istListe && e.data === 5 && !gestartet) { gestartet = true; yt.playVideoAt(einstieg()); }   // Liste liegt bereit
  else if (e.data === 0 && id) { stand[id] = 'x'; standSichern(); if (istListe) weiterspringen(); }              // zu Ende gesehen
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
      return istListe ? yt.playVideoAt(yt.getPlaylistIndex()) : yt.loadVideoById(id);
    }
  }
  if (istListe) yt.nextVideo();
}

// Lädt den Player. Ohne gültige Adresse passiert nichts.
export function videoLaden(text) {
  const q = ziel = zerlegen(text);
  schluessel = q.liste || q.film;
  if (!schluessel) return;
  istListe = !!q.liste;
  window.onYouTubeIframeAPIReady = () => {     // fs: am Handy kein Vollbild von YouTube, es würde die Intervalle verdecken
    yt = new YT.Player('video', {
      width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0, fs: matchMedia('(pointer: coarse)').matches ? 0 : 1 }, ...(q.liste ? {} : { videoId: q.film }),
      events: {
        onReady: () => { if (ziel === q && q.film && !q.liste) yt.playVideo(); else anspielen(); },
        onStateChange: zustand,
        onError: fehler,
      },
    });
  };
  document.head.append(Object.assign(document.createElement('script'), { src: 'https://www.youtube.com/iframe_api' }));
}

const bereit = () => yt && yt.getPlayerState;
function anspielen(versuch = 0) {
  if (ziel.liste) {
    const q = ziel; yt.cuePlaylist({ listType: 'playlist', list: q.liste });
    if (versuch < 5) setTimeout(() => { if (ziel === q && !gestartet) anspielen(versuch + 1); }, 12000);   // manchmal liefert YouTube die Liste nicht: noch einmal
  } else if (ziel.film) yt.loadVideoById(ziel.film); else yt.stopVideo();
}

// Während der Fahrt eine andere Adresse eingetragen
export function videoWechseln(text) {
  const q = zerlegen(text);
  if ((q.liste || q.film) === schluessel) return;
  if (!yt && !document.querySelector('script[src*="youtube.com/iframe_api"]')) return videoLaden(text);   // bisher lief die Fahrt ohne Video
  video.merken();
  ziel = q; schluessel = q.liste || q.film; istListe = !!q.liste; gestartet = selbstAngehalten = false; aktuell = '';
  if (bereit()) anspielen();                 // sonst übernimmt es onReady
}
export const video = {
  // hält nur an, was gerade läuft, und setzt nur fort, was es selbst angehalten hat
  halt() { if (bereit() && [1, 3].includes(yt.getPlayerState())) { yt.pauseVideo(); selbstAngehalten = true; } },
  weiter() { if (bereit() && selbstAngehalten) yt.playVideo(); selbstAngehalten = false; },
  // geladen, aber noch nie gelaufen: der Browser verlangt einen Tipp auf das Video
  wartet: () => !!bereit() && !aktuell && ![1, 3].includes(yt.getPlayerState()),
  // hakt das laufende Video als gesehen ab und geht zum nächsten offenen
  naechstes() {
    if (!bereit()) return;
    const id = kennung();
    if (id) { stand[id] = 'x'; standSichern(); }
    if (!weiterspringen()) yt.nextVideo();
  },
  // merkt die Stelle des laufenden Videos; kurz vor Schluss gilt es als gesehen
  merken() {
    if (!bereit()) return;
    const id = kennung(), t = yt.getCurrentTime(), d = yt.getDuration();
    if (!id || !t) return;
    if (stand[id] !== 'x') stand[id] = d && d - t < 20 ? 'x' : Math.floor(t);
    stellen[schluessel] = { id, zeit: Math.floor(t), titel: yt.getVideoData().title || '', am: Date.now() };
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
let spotify = null, spotifyLief = false, spotifyJetzt = null, spotifyApi = null, laeuft = '';
function spotifyLaden(uri) {
  spotifyJetzt = uri; spotify = null; spotifyLief = false;
  const feld = document.getElementById('spotify'); feld.textContent = '';
  if (!uri) return;
  const bauen = api => {
    spotifyApi = api;                        // Spotify ersetzt das innere Feld durch seinen Player
    api.createController(feld.appendChild(document.createElement('div')), { uri, width: '100%', height: 80 }, c => c.addListener('ready', () => { if (spotifyJetzt === uri) spotify = c; }));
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
    if (spotify) { laeuft = 'spotify'; spotifyLief ? spotify.resume() : spotify.play(); spotifyLief = true; }   // play() finge die Liste von vorn an
    else if (titel.length) { laeuft = 'datei'; audio.volume = 0; audio.play(); blenden(1); }
    else { laeuft = 'takt'; taktAn(); }
  },
  aus() {
    if (laeuft === 'spotify') spotify.pause(); else if (laeuft === 'datei') blenden(0); else if (laeuft === 'takt') taktAus();
    laeuft = '';
  },
};
