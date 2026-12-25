// Reiter „Analyse“ und der Kasten „Heute im Vergleich“ am Ende der Fahrt. Gerechnet wird in form.js, hier steht nur, wie es aussieht.
// Heißt nicht analyse.js: diesen Namen sperrt EasyPrivacy, und fehlt eine Datei, startet die ganze App nicht (tests/namen_test.mjs).
import { form, formSichern, auswertung, vergleich, messWatt, FTP_FEHLER } from './form.js';

const $ = id => document.getElementById(id), TAG = 86400;
const tag = t => new Date(t * 1000).toLocaleDateString('de', { day: 'numeric', month: 'long' });
const schlaege = x => { const n = Math.round(Math.abs(x)); return `${n} ${n === 1 ? 'Schlag' : 'Schläge'}`; };
const vz = x => (Math.round(x) > 0 ? '+' : Math.round(x) < 0 ? '−' : '±') + Math.abs(Math.round(x));
const fest = t => t.replace(/(\d\.?) (?=\D)/g, '$1\u00a0');   // Zahl und Einheit, Tag und Monat nicht auf zwei Zeilen
const stunden = s => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h`; };

// Zeichen zum Urteil: gefüllt = sicher, nur umrandet = Tendenz, gestrichelt = offen
const zeichen = (art, weg) => `<svg class="${art}" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29"/><path d="${weg}"/></svg>`;
const AUF = 'M32 46V19M20 31l12-12 12 12', AB = 'M32 18v27M20 33l12 12 12-12', QUER = 'M20 32h24';

const URTEIL = { besser: [zeichen('gut voll', AUF), 'Es wird besser'], schlechter: [zeichen('ab voll', AB), 'Es wird schlechter'], 'eher besser': [zeichen('gut', AUF), 'Eher besser'], 'eher schlechter': [zeichen('ab', AB), 'Eher schlechter'], gleich: [zeichen('', QUER), 'Etwa gleich'] }, OFFEN = [zeichen('offen', QUER), 'Noch offen'];

function urteil(a) { return [...(URTEIL[a.urteil] || OFFEN), urteilText(a)]; }
function urteilText(a) {
  const n = a.neu.length, wochen = Math.round(a.tage / 7), z = a.z, spanne = `${Math.round(Math.min(Math.abs(a.von), Math.abs(a.bis)))} bis ${schlaege(Math.max(Math.abs(a.von), Math.abs(a.bis)))}`, watt = Math.round(Math.abs(a.d) / a.st);
  switch (a.urteil) {
    case 'besser': return `Dein Puls bei ${z} W ist in ${wochen} Wochen um etwa ${schlaege(a.d)} gesunken, sehr wahrscheinlich um ${spanne}. Das sind etwa ${watt} W mehr bei gleichem Puls.`;
    case 'schlechter': return `Dein Puls bei ${z} W ist in ${wochen} Wochen um etwa ${schlaege(a.d)} gestiegen, sehr wahrscheinlich um ${spanne}. Oft steckt eine Pause, Müdigkeit, ein Infekt oder Hitze dahinter.`;
    case 'eher besser': return `Dein Puls bei ${z} W ist in ${wochen} Wochen um etwa ${schlaege(a.d)} gesunken. Das kann noch Zufall sein, mit jeder Fahrt wird es klarer.`;
    case 'eher schlechter': return `Dein Puls bei ${z} W ist in ${wochen} Wochen um etwa ${schlaege(a.d)} gestiegen. Das kann noch Zufall sein, mit jeder Fahrt wird es klarer.`;
    case 'gleich': return `Dein Puls bei ${z} W hat sich in ${wochen} Wochen kaum verändert (${vz(a.d)[0]}${schlaege(a.d)}). Du hältst deine Form.`;
    case 'offen': return `Dein Puls bei ${z} W hat sich in ${wochen} Wochen irgendwo zwischen ${vz(a.von)} und ${vz(a.bis)} Schlägen verändert. Für ein Urteil ist das noch zu ungenau.`;
    case 'alt': return `Die letzte Messung ist vom ${tag(a.neu.at(-1).t)}. Nach der nächsten Fahrt geht es hier weiter.`;
  }
  return !n ? 'Verbinde beim Fahren den Pulsgurt. Jedes Training außer den FTP-Tests beginnt mit denselben 7 Minuten, der Puls an ihrem Ende ist die Messung.'
    : a.fehlen ? `${n} von 8 Fahrten ${n === 1 ? 'ist' : 'sind'} gemessen. ${a.fehlen === 1 ? 'Nach der nächsten' : `Nach ${a.fehlen} weiteren`} gibt es das erste Urteil${a.tage < 28 ? ', frühestens vier Wochen nach der ersten' : ''}.`
    : `Das erste Urteil gibt es vier Wochen nach der ersten Messung, also ab dem ${tag(a.neu[0].t + 28 * TAG)}.`;
}

// Fitness auf dem Blatt einer Fahrt (fitness() in form.js), für den Fahrer und für Freunde gleich
export function fitnessHtml(r, eigen) {
  if (!r?.n && !eigen) return '';
  const [bildchen, titel] = URTEIL[r?.urteil] || OFFEN;
  const verlauf = !r?.n ? 'In dieser Fahrt wurde nicht gemessen. Das geht mit Pulsgurt in den ersten 7 min jedes Trainings, außer bei FTP-Tests.'
    : r.urteil === 'warten' ? `Gemessen ${r.n === 1 ? 'ist 1 Fahrt' : `sind ${r.n} Fahrten`}. Ein Urteil gibt es ab 8 Fahrten und 4 Wochen.`
    : r.urteil === 'alt' ? 'Die letzte Messung davor war zu lange her.'
    : `Puls bei gleicher Leistung: ${r.d ? `${schlaege(r.d)} ${r.d < 0 ? 'weniger' : 'mehr'}` : 'unverändert'} in ${r.wochen} Wochen.`;
  const heute = { tief: `In dieser Fahrt lag der Puls ${schlaege(r?.heute)} unter dem Üblichen, ein guter Tag.`, hoch: `In dieser Fahrt lag der Puls ${schlaege(r?.heute)} über dem Üblichen, oft Müdigkeit oder Wärme.`, normal: 'In dieser Fahrt war der Puls wie üblich.' }[r?.lage] || '';
  return `<span class="zeichen">${bildchen}</span><div><h3>Fitness: ${titel}</h3><p>${fest(`${verlauf} ${heute}`)}</p></div>`;
}

// Verlauf: je Fahrt ein Punkt, dazu die Gerade der letzten 12 Wochen mit dem Bereich, in dem sie zu 90 % liegt
function bild(a, B) {
  const H = 250, L = 40, R = 10, O = 14, U = 30, ende = a.punkte.at(-1).x, p = a.punkte.filter(q => q.x > ende - 182), von = Math.min(p[0].x, ende - 14), rand = (ende - von) * 0.02, ab = a.neu[0].x;
  const band = p.length > 2 ? Array.from({ length: 31 }, (_, i) => ab + (ende - ab) * i / 30).map(q => [q, a.g.bei(q), a.g.genau(q)]) : [];
  const alle = [...p.map(q => q.y), ...band.flatMap(([, m, g]) => [m - g, m + g])], mitte = (Math.min(...alle) + Math.max(...alle)) / 2, halb = Math.max(8, (Math.max(...alle) - Math.min(...alle)) / 2 + 1.5);
  const X = q => L + (B - L - R) * (q - von + rand) / (ende - von + 2 * rand), Y = w => O + (H - O - U) * (mitte + halb - w) / (2 * halb), f = q => q.toFixed(1);
  const schritt = halb > 14 ? 10 : 5, linien = []; for (let w = Math.ceil((mitte - halb) / schritt) * schritt; w <= mitte + halb; w += schritt) linien.push(w);
  const monate = [], d = new Date(von * TAG * 1000); d.setHours(0, 0, 0, 0); d.setDate(1);
  for (d.setMonth(d.getMonth() + 1); d / 864e5 <= ende; d.setMonth(d.getMonth() + 1)) monate.push([d / 864e5, d.toLocaleDateString('de', { month: 'short' })]);
  const zeit = monate.length > 1 ? monate : [[p[0].x, tag(p[0].t)], ...(p.length > 1 && ende - p[0].x > 5 ? [[ende, tag(p.at(-1).t)]] : [])];
  return `<svg viewBox="0 0 ${B} ${H}" height="${H}" role="img" aria-label="Puls bei ${a.z} W, je Fahrt ein Punkt">`
    + linien.map(w => `<line x1="${L}" x2="${B - R}" y1="${f(Y(w))}" y2="${f(Y(w))}"/><text x="${L - 8}" y="${f(Y(w) + 5)}" text-anchor="end">${w}</text>`).join('')
    + zeit.map(([q, name], i) => `<text x="${f(X(q))}" y="${H - 6}" text-anchor="${monate.length > 1 ? 'middle' : i ? 'end' : 'start'}">${name}</text>`).join('')
    + (band.length ? `<polygon points="${[...band.map(([q, m, g]) => f(X(q)) + ',' + f(Y(m + g))), ...band.toReversed().map(([q, m, g]) => f(X(q)) + ',' + f(Y(m - g)))].join(' ')}"/><polyline points="${f(X(ab))},${f(Y(a.g.bei(ab)))} ${f(X(ende))},${f(Y(a.g.bei(ende)))}"/>` : '')
    + p.map((q, i) => `<circle cx="${f(X(q.x))}" cy="${f(Y(q.y))}" r="5.5" data-i="${i}"${q.x < ab ? ' class="davor"' : ''}/>`).join('') + '</svg>';
}

const LEGENDE = 'Jeder Punkt ist eine Fahrt. Weniger Puls bei gleicher Leistung heißt bessere Ausdauer.';
let app, gezeigt = 0;                        // app: { ftp(), name() im Konto, abgleichen(), testWaehlen(Name des Trainings) }
export function analyseEinrichten(a) {
  app = a;
  // Zeigen oder Tippen auf einen Punkt nennt seine Werte, es gilt der nächste
  const waehlen = e => {
    const r = $('an-bild').getBoundingClientRect(), punkte = [...$('an-bild').querySelectorAll('circle')]; if (!punkte.length) return;
    const k = r.width / $('an-bild').firstElementChild.viewBox.baseVal.width, weit = c => Math.hypot(c.cx.baseVal.value * k - (e.clientX - r.left), c.cy.baseVal.value * k - (e.clientY - r.top));
    const c = punkte.reduce((b, x) => weit(x) < weit(b) ? x : b), nah = weit(c) < 40;
    for (const x of punkte) x.classList.toggle('an', nah && x === c);
    const q = nah && $('an-bild').punkte[c.dataset.i];
    $('an-punkt').textContent = q ? `${tag(q.t)}: Puls ${Math.round(q.hf)} bei ${Math.round(q.w)} W${q.kad ? ` und ${q.kad} U/min` : ''}` : LEGENDE;
  };
  $('an-bild').addEventListener('pointermove', waehlen); $('an-bild').addEventListener('pointerdown', waehlen);
  $('an-bild').addEventListener('pointerleave', () => { $('an-punkt').textContent = LEGENDE; for (const x of $('an-bild').querySelectorAll('.an')) x.classList.remove('an'); });
  new ResizeObserver(() => { if (!$('t-analyse').hidden && $('an-verlauf').clientWidth !== gezeigt) analyseZeigen(); }).observe($('an-verlauf'));   // auch wenn sich nur die Größe der Anzeige ändert
  $('an-test').addEventListener('click', () => app.testWaehlen($('an-test').dataset.name));
  $('an-merken').addEventListener('click', async () => {
    const knopf = $('an-merken'), an = knopf.value === 'merken', f = form();   // was auf dem Knopf steht: ein anderes Fenster kann es inzwischen umgestellt haben
    if (!an && !confirm('Die Messungen und Testergebnisse vom Server löschen? In diesem Browser bleiben sie.')) return;
    knopf.disabled = true; $('an-ort').textContent = an ? 'Wird gemerkt …' : 'Wird gelöscht …';
    formSichern({ ...f, an, am: Math.max(Date.now(), f.am + 1) });   // der jüngere Klick gilt, auch wenn die Uhr eines anderen Geräts vorgeht
    let fehler = null; try { await app.abgleichen(); } catch (e) { fehler = e; formSichern({ ...form(), an: f.an, am: f.am }); }
    knopf.disabled = false; analyseZeigen();
    if (fehler) $('an-ort').textContent = `Das hat nicht geklappt. ${fehler.code === 401 ? 'Melde dich bitte neu an.' : 'Der Server ist gerade nicht zu erreichen, versuch es später noch einmal.'}`;
  });
}

export function analyseZeigen() {
  if ($('t-analyse').hidden) return;
  const ftp = app.ftp(), a = auswertung(ftp), f = form(), jetzt = Date.now() / 1000;
  const [bildchen, titel, text] = urteil(a);
  $('an-zeichen').innerHTML = bildchen; $('an-titel').textContent = titel; $('an-text').textContent = fest(text);

  $('an-verlauf').hidden = !a.punkte.length;
  if (a.punkte.length) {
    $('an-kopf').textContent = `Puls bei ${a.z} W`;
    const ende = a.punkte.at(-1).x, viele = a.neu.length > 2;
    $('an-wert').innerHTML = viele ? `<b>${Math.round(a.g.bei(ende))}</b><small>± ${Math.max(1, Math.round(a.g.genau(ende)))}</small>` : `<b>${Math.round(a.punkte.at(-1).y)}</b>`;
    gezeigt = $('an-verlauf').clientWidth;
    $('an-bild').innerHTML = bild(a, $('an-bild').clientWidth || 600); $('an-bild').punkte = a.punkte.filter(q => q.x > ende - 182);
    $('an-punkt').textContent = LEGENDE;
  }

  // FTP aus Tests. Verglichen werden nur Tests derselben Art, die anderen liegen von sich aus höher oder tiefer
  const tests = f.fahrten.filter(x => x.test), t = tests.at(-1), vor = t && tests.slice(0, -1).findLast(x => x.test[0] === t.test[0]), alt = t && (jetzt - t.t) / TAG;
  $('an-ftp').innerHTML = t ? `<b>${t.test[1]}</b><small>± ${Math.round(1.645 * FTP_FEHLER * t.test[1])} W</small>` : `<b>${ftp}</b><small>W, eingetragen</small>`;
  const d = vor && t.test[1] - vor.test[1], grenze = t && Math.round(1.645 * Math.SQRT2 * FTP_FEHLER * t.test[1]);
  $('an-ftptext').textContent = fest(!t ? 'Noch kein Test gefahren. Einer alle 6 bis 8 Wochen reicht. Am einfachsten ist der Rampentest, dabei musst du dir nichts einteilen.'
    : `${t.test[0]} vom ${tag(t.t)}. ` + (vor ? `${vz(d)} W seit dem ${tag(vor.t)}${Math.abs(d) < grenze ? `, unter ${grenze} W kann das Zufall sein` : d > 0 ? ': klar besser' : ': klar schwächer'}. ` : '') + (alt > 49 ? 'Der nächste ist fällig.' : `Der nächste lohnt ab dem ${tag(t.t + 49 * TAG)}.`));
  $('an-test').hidden = t && alt <= 49; $('an-test').dataset.name = t?.test[0] || 'Rampentest'; $('an-test').textContent = `${$('an-test').dataset.name} wählen`;   // vergleichbar ist nur derselbe Test

  // Umfang: erklärt oft, warum sich etwas tut oder nicht
  const summe = (a, b) => f.fahrten.filter(x => x.t > jetzt - a * TAG && x.t <= jetzt - b * TAG), neu = summe(28, 0), davor = summe(56, 28), zeit = l => l.reduce((s, x) => s + x.d, 0);
  $('an-umfang').innerHTML = `<b>${stunden(zeit(neu) / 4)}</b><small>je Woche</small>`;
  $('an-umfangtext').textContent = fest(`${neu.length || 'Keine'} ${neu.length < 2 ? 'Fahrt' : 'Fahrten'} mit Rollenkino in den letzten 4 Wochen${davor.length ? `, davor ${stunden(zeit(davor) / 4)} je Woche` : ''}. ${neu.length < 7 ? 'Mit einer Fahrt je Woche hält man die Form eher, ab zwei wird sie meist besser.' : ''}`);

  $('an-watt').textContent = messWatt(ftp);
  const name = app.name();
  $('an-ort').textContent = f.an ? `Diese Werte liegen auch in deinem Konto, damit du sie auf jedem Gerät siehst. Freunde sehen sie nie.${name ? '' : ' Zum Löschen melde dich bitte wieder an.'}`
    : `Diese Werte liegen nur in diesem Browser.${name ? ' Auf Wunsch merkt sie sich dein Konto: Puls, Watt, Trittfrequenz und Testergebnisse, nur für dich sichtbar.' : ''}`;
  $('an-merken').hidden = !name; $('an-merken').value = f.an ? 'loeschen' : 'merken'; $('an-merken').textContent = f.an ? 'Vom Server löschen' : 'Im Konto merken';
}

// Am Ende der Fahrt: wo der Puls von heute gegenüber den Fahrten davor liegt
export function heuteZeigen(ftp, e) {
  if (!e) return;
  const a = auswertung(ftp), [, titel, text] = urteil(a);
  $('e-puls').hidden = false;
  $('e-verlauf').innerHTML = 'd' in a ? `Verlauf über ${Math.round(a.tage / 7)} Wochen: <b>${titel}</b> (${vz(a.d)[0]}${schlaege(a.d)}). Mehr im Reiter Analyse.` : text;
  if (e.grund) { $('e-hf').textContent = ''; $('e-lage').innerHTML = ''; $('e-pulssatz').textContent = `Heute gibt es keine Messung: ${e.grund}.`; return; }
  const v = vergleich(ftp, e), n = v.vor.length;
  $('e-hf').innerHTML = `<b>${Math.round(v.y)}</b><small>Puls bei ${v.z} W</small>`;
  $('e-pulssatz').innerHTML = v.lage === 'normal' ? '<b>Wie üblich.</b> Solche Unterschiede gibt es von Tag zu Tag.'
    : v.lage === 'hoch' ? `<b>${schlaege(v.d)} höher als üblich.</b> Oft steckt Müdigkeit, Wärme, wenig Schlaf oder ein beginnender Infekt dahinter. An einem von 20 Tagen ist es Zufall.`
    : v.lage === 'tief' ? `<b>${schlaege(v.d)} niedriger als üblich.</b> Ein guter Tag. Ob deine Form besser wird, zeigt erst der Verlauf über Wochen.`
    : n ? `Noch ${n === 2 ? 'eine Fahrt' : 'zwei Fahrten'}, dann siehst du hier, was bei dir üblich ist.` : 'Deine erste Messung. Ab der vierten siehst du hier, was bei dir üblich ist.';
  if (!v.lage) return void ($('e-lage').innerHTML = '');
  const letzte = v.vor.slice(-8), B = $('e-pulssatz').clientWidth, werte = [v.von, v.bis, v.y, ...letzte.map(p => p.y)], lo = Math.min(...werte) - 1.5, hi = Math.max(...werte) + 1.5, X = w => (12 + (B - 24) * (w - lo) / (hi - lo)).toFixed(1), heute = +X(v.y);
  $('e-lage').innerHTML = `<svg viewBox="0 0 ${B} 92" height="92" role="img" aria-label="Üblicher Bereich ${Math.round(v.von)} bis ${Math.round(v.bis)}, heute ${Math.round(v.y)}">`
    + `<rect x="${X(v.von)}" y="32" width="${X(v.bis) - X(v.von)}" height="26" rx="13"/>` + letzte.map(p => `<circle cx="${X(p.y)}" cy="45" r="5"/>`).join('')
    + `<circle class="heute" cx="${heute}" cy="45" r="10"/><text class="heute" x="${Math.min(B - 26, Math.max(26, heute))}" y="18" text-anchor="middle">heute</text>`
    + `<text x="${X(v.von)}" y="82">${Math.round(v.von)}</text><text x="${X(v.bis)}" y="82" text-anchor="end">${Math.round(v.bis)}</text><text x="${((+X(v.von) + +X(v.bis)) / 2).toFixed(1)}" y="82" text-anchor="middle">üblich</text></svg>`;
}
