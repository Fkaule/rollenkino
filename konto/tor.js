// Anmeldeseite vor der Fassung mit Konto. Ohne Anmeldung gibt konto/server.js nur sie heraus.
const MELDUNG = {
  'anmeldung-abgebrochen': 'Die Anmeldung wurde abgebrochen.', 'anmeldung-fehler': 'Das hat nicht geklappt, versuch es gleich noch einmal.',
  'nur-eingeladen': 'Für dieses Google-Konto gibt es hier noch kein Konto. Öffne den Einladungslink, den du bekommen hast, oder nimm die freie Fassung.',
};
const $ = id => document.getElementById(id), marke = location.hash.slice(1);
if (marke) history.replaceState(null, '', location.pathname);
if (marke.startsWith('freund=')) sessionStorage.setItem('rk-freund', marke.slice(7));
if (marke === 'nur-eingeladen') sessionStorage.removeItem('rk-freund');   // der Link gilt nicht (mehr)
const freund = sessionStorage.getItem('rk-freund');
if (freund) { $('k-google').href = '/anmelden?freund=' + encodeURIComponent(freund); $('k-titel').textContent = 'Du bist eingeladen'; $('k-stand').textContent = 'Melde dich an, dann seht ihr gegenseitig eure Fahrten.'; }
if (MELDUNG[marke]) $('k-stand').textContent = MELDUNG[marke];

// Von der freien Fassung gekommen: deren Stand bis nach der Anmeldung aufheben, dann übernimmt ihn js/konto.js
if (window.opener) {
  const ANDERE = ['https://fkaule.github.io', 'http://localhost:8925', 'http://127.0.0.1:8925'];
  addEventListener('message', e => { if (ANDERE.includes(e.origin) && e.source === window.opener && e.data?.rk) sessionStorage.setItem('rk-umzug-daten', JSON.stringify(e.data.rk)); });
  for (const o of ANDERE) window.opener.postMessage('rk-umzug', o);
}
