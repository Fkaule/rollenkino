// Fehler und Wünsche ohne Anmeldung melden. Empfänger: meldungen/server.js auf Fly.io
const EMPFAENGER = 'https://rollenkino-meldungen.fly.dev/melden';
const $ = id => document.getElementById(id);

let fehler = '';                             // die letzte technische Meldung geht mit, sie erklärt oft schon die Ursache
export const fehlerMerken = text => { fehler = String(text).slice(0, 500); };
addEventListener('error', e => { if (e.message) fehlerMerken(e.message); });
addEventListener('unhandledrejection', e => fehlerMerken(e.reason?.message || e.reason));

// wer(): Name aus dem Konto, sonst leer; angemeldet entfällt das Namensfeld. funk(): wann welches Gerät verbunden und weg war
export function meldenEinrichten(training, wer, funk) {
  const fenster = $('melden'), form = $('m-form'), stand = $('m-stand'), senden = $('m-senden');
  const art = () => {
    const wunsch = form.art.value === 'wunsch';
    form.text.placeholder = wunsch ? 'Was wünschst du dir, und wobei würde es helfen?' : 'Was hast du gemacht, und was ist passiert?';
  };
  form.addEventListener('change', art);
  for (const b of document.querySelectorAll('.b-melden')) b.addEventListener('click', () => {
    stand.textContent = ''; form.hidden = false; $('m-danke').hidden = true; art();
    const name = wer(); form.wer.closest('label').hidden = !!name; $('m-als').hidden = !name; $('m-ohne').hidden = !!name; $('m-als').textContent = `Du meldest als ${name}.`;
    fenster.showModal(); form.text.focus();
  });
  for (const b of fenster.querySelectorAll('.zu')) b.addEventListener('click', () => fenster.close());

  form.addEventListener('submit', async e => {
    e.preventDefault();
    senden.disabled = true; stand.textContent = 'Wird gesendet …';
    try {
      // als einfacher Text geschickt: dann braucht der Browser keine Vorabfrage beim Empfänger
      const r = await fetch(EMPFAENGER, {
        method: 'POST', signal: AbortSignal.timeout(20000),
        body: JSON.stringify({ art: form.art.value, text: form.text.value, name: wer() || form.wer.value, kontakt: form.kontakt.value, webseite: form.webseite.value, training: training(), bluetooth: !!navigator.bluetooth, fehler: [fehler.slice(0, 120), funk()].filter(Boolean).join(' | ') }),
      });
      if (r.status === 429) { stand.textContent = 'Das waren viele Meldungen kurz hintereinander. Bitte in zehn Minuten noch einmal.'; return; }
      if (!r.ok) throw new Error(r.status);
      form.text.value = ''; form.hidden = true; $('m-danke').hidden = false;
    } catch { stand.textContent = 'Das Senden hat nicht geklappt. Dein Text bleibt stehen, versuch es gleich noch einmal.'; }
    finally { senden.disabled = false; }
  });
}
