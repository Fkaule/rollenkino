// Schreibt eine Fahrt als FIT-Datei (Garmin-Format), lesbar für Strava, Garmin Connect und andere.
// punkte: je Sekunde { t (Unix-Sekunden), w, hf, kad, v (m/s), dist (m) }
// grenzen: Indizes in punkte, an denen eine neue Runde beginnt (Abschnitte des Trainings)

const EPOCHE = 631065600;                 // FIT zählt Sekunden ab 31.12.1989
const TYP = { enum: [0x00, 1, 0xFF], u8: [0x02, 1, 0xFF], u16: [0x84, 2, 0xFFFF], u32: [0x86, 4, 0xFFFFFFFF] };
const CRC = [0x0000, 0xCC01, 0xD801, 0x1400, 0xF001, 0x3C00, 0x2800, 0xE401, 0xA001, 0x6C00, 0x7800, 0xB401, 0x5000, 0x9C01, 0x8801, 0x4400];

function crc(bytes) {
  let c = 0;
  for (const b of bytes) {
    c = (c >> 4) & 0x0FFF ^ CRC[c & 0xF] ^ CRC[b & 0xF];
    c = (c >> 4) & 0x0FFF ^ CRC[c & 0xF] ^ CRC[(b >> 4) & 0xF];
  }
  return c;
}

const mittel = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
const max = a => a.length ? Math.max(...a) : null;

// Kennzahlen eines Stücks der Fahrt (auch für die Anzeige am Ende)
export function kennzahlen(punkte, ftp) {
  const w = punkte.map(p => p.w ?? 0), hf = punkte.filter(p => p.hf).map(p => p.hf), kad = punkte.filter(p => p.kad).map(p => p.kad);
  const erste = punkte[0], letzte = punkte[punkte.length - 1];
  let np = mittel(w);
  if (w.length >= 30) {                   // Normalized Power: 30-s-Mittel, vierte Potenz
    const vier = []; let summe = 0;
    for (let k = 0; k < w.length; k++) { summe += w[k] - (k >= 30 ? w[k - 30] : 0); if (k >= 29) vier.push((summe / 30) ** 4); }
    np = mittel(vier) ** 0.25;
  }
  const strecke = letzte.dist - erste.dist + erste.v;
  return {
    start: erste.t, ende: letzte.t, sekunden: punkte.length, strecke,
    watt: mittel(w), wattMax: max(w), np, kj: w.reduce((s, x) => s + x, 0) / 1000,
    hf: mittel(hf), hfMax: max(hf), kad: mittel(kad), kadMax: max(kad),
    v: strecke / punkte.length, vMax: max(punkte.map(p => p.v)),
    anteil: ftp ? np / ftp : null,        // Intensitätsfaktor
    belastung: ftp ? w.length / 36 * (np / ftp) ** 2 : null,   // Training Stress Score: 1 h an der FTP = 100
  };
}

export function fitDatei(punkte, grenzen, ftp) {
  const b = [], lokal = new Map();
  const zahl = (v, n) => { for (let k = 0; k < n; k++) b.push(Math.floor(v / 2 ** (8 * k)) & 0xFF); };
  // eine Nachricht: felder = [Feldnummer, Typ, Wert]; die Definition wird beim ersten Mal mitgeschrieben
  const msg = (global, felder) => {
    const sig = global + ':' + felder.map(f => f[0] + f[1]).join(',');
    let id = lokal.get(sig);
    if (id === undefined) {
      id = lokal.size; lokal.set(sig, id);
      b.push(0x40 | id, 0, 0); zahl(global, 2); b.push(felder.length);
      for (const [nr, typ] of felder) b.push(nr, TYP[typ][1], TYP[typ][0]);
    }
    b.push(id);
    for (const [, typ, wert] of felder) {
      const [, n, leer] = TYP[typ];
      zahl(wert == null || Number.isNaN(wert) ? leer : Math.max(0, Math.min(leer - 1, Math.round(wert))), n);
    }
  };
  const zeit = t => t - EPOCHE;
  const alles = kennzahlen(punkte, ftp);

  msg(0, [[0, 'enum', 4], [1, 'u16', 255], [2, 'u16', 0], [4, 'u32', zeit(alles.start)]]);                       // file_id: Aktivität
  msg(21, [[253, 'u32', zeit(alles.start)], [0, 'enum', 0], [1, 'enum', 0]]);                                     // Timer Start
  for (const p of punkte)
    msg(20, [[253, 'u32', zeit(p.t)], [5, 'u32', p.dist * 100], [6, 'u16', p.v * 1000], [7, 'u16', p.w], [3, 'u8', p.hf], [4, 'u8', p.kad]]);
  msg(21, [[253, 'u32', zeit(alles.ende)], [0, 'enum', 0], [1, 'enum', 4]]);                                      // Timer Stopp

  const summen = k => [[2, 'u32', zeit(k.start)], [7, 'u32', (k.ende - k.start + 1) * 1000], [8, 'u32', k.sekunden * 1000], [9, 'u32', k.strecke * 100]];
  const starts = [...new Set([0, ...grenzen])].filter(g => g < punkte.length);   // jede einmal: zwei Wechsel in derselben Sekunde ergäben eine leere Runde
  starts.forEach((von, nr) => {
    const k = kennzahlen(punkte.slice(von, starts[nr + 1] ?? punkte.length), ftp);
    msg(19, [[254, 'u16', nr], [253, 'u32', zeit(k.ende)], [0, 'enum', 9], [1, 'enum', 1], ...summen(k),
      [13, 'u16', k.v * 1000], [15, 'u8', k.hf], [16, 'u8', k.hfMax], [17, 'u8', k.kad], [19, 'u16', k.watt], [20, 'u16', k.wattMax], [25, 'enum', 2]]);
  });
  msg(18, [[254, 'u16', 0], [253, 'u32', zeit(alles.ende)], [0, 'enum', 8], [1, 'enum', 1], ...summen(alles),
    [5, 'enum', 2], [6, 'enum', 58],                                                                              // Radfahren, virtuell
    [11, 'u16', alles.kj], [14, 'u16', alles.v * 1000], [15, 'u16', alles.vMax * 1000],
    [16, 'u8', alles.hf], [17, 'u8', alles.hfMax], [18, 'u8', alles.kad], [19, 'u8', alles.kadMax],
    [20, 'u16', alles.watt], [21, 'u16', alles.wattMax], [34, 'u16', alles.np], [48, 'u32', alles.kj * 1000],
    [35, 'u16', ftp ? alles.belastung * 10 : null], [36, 'u16', ftp ? alles.anteil * 1000 : null], [45, 'u16', ftp],
    [25, 'u16', 0], [26, 'u16', starts.length]]);
  msg(34, [[253, 'u32', zeit(alles.ende)], [0, 'u32', alles.sekunden * 1000], [1, 'u16', 1], [2, 'enum', 0], [3, 'enum', 26], [4, 'enum', 1]]);

  const kopf = [14, 0x10, 2140 & 0xFF, 2140 >> 8, b.length & 0xFF, (b.length >> 8) & 0xFF, (b.length >> 16) & 0xFF, (b.length >> 24) & 0xFF, 0x2E, 0x46, 0x49, 0x54];
  const kc = crc(kopf); kopf.push(kc & 0xFF, kc >> 8);
  const ganz = kopf.concat(b), c = crc(ganz);
  ganz.push(c & 0xFF, c >> 8);
  return Uint8Array.from(ganz);
}
