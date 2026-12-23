// Auswertung der FTP-Tests. Jeder Punkt der Aufzeichnung aus einem Test-Abschnitt trägt m = was er misst (siehe trainings.js).
// Liefert null, wenn kein Test in der Fahrt war oder ein Abschnitt zu kurz gefahren wurde.

// Beste mittlere Leistung über n Sekunden am Stück
function beste(w, n) {
  let s = 0, m = 0;
  for (let k = 0; k < w.length; k++) { s += w[k]; if (k >= n) s -= w[k - n]; if (k >= n - 1) m = Math.max(m, s / n); }
  return m;
}

export function auswerten(punkte) {
  const w = {};
  for (const p of punkte) if (p.m) (w[p.m] ||= []).push(p.w || 0);
  const da = (m, n) => (w[m]?.length || 0) >= n;          // genug gefahren, um zu werten (kurz vor dem Ende übersprungen zählt noch)
  const b = (m, n) => Math.round(beste(w[m], Math.min(n, w[m].length)));
  if (w['12']) {                                         // RPO-Test, zuerst, denn eine Minute hat auch der Vier-Werte-Test. In 12 min steckt noch Leistung ohne Sauerstoff: wie viel, zeigt die Minute, davon gehen 5 % ab
    if (!da('1', 55) || !da('12', 690)) return null;
    const kurz = b('1', 60), lang = b('12', 720), ftp = Math.round(lang - 0.05 * kurz);
    if (kurz <= lang) return null;                       // dann war die Minute nicht mit voller Kraft gefahren
    return { name: 'RPO-Test 1 und 12 Minuten', ftp, werte: [['Kurz', kurz, '1 min'], ['Lang', lang, '12 min'], ['FTP', ftp, 'Lang minus 5 % von Kurz']] };
  }
  if (w.sprint || w['5'] || w['1']) {                    // Vier-Werte-Test
    if (!da('sprint', 5) || !da('5', 270) || !da('20', 1080) || !da('1', 55)) return null;
    const ftp = Math.round(0.95 * b('20', 1200));
    return { name: 'Vier-Werte-Test', ftp, werte: [['Sprint', b('sprint', 5), '5 s'], ['Kurzzeitkraft', b('1', 60), '1 min'], ['Über der Schwelle', b('5', 300), '5 min'], ['FTP', ftp, '95 % von 20 min']] };
  }
  if (w.rampe) return da('rampe', 120) ? { name: 'Rampentest', ftp: Math.round(0.75 * b('rampe', 60)), werte: [['Beste Minute', b('rampe', 60), '1 min']] } : null;
  if (w['8a'] || w['8b']) {
    if (!da('8a', 430) || !da('8b', 430)) return null;
    return { name: 'Test 2 mal 8 Minuten', ftp: Math.round(0.9 * (b('8a', 480) + b('8b', 480)) / 2), werte: [['Erster Versuch', b('8a', 480), '8 min'], ['Zweiter Versuch', b('8b', 480), '8 min']] };
  }
  if (w['20']) return da('20', 1080) ? { name: '20-Minuten-Test', ftp: Math.round(0.95 * b('20', 1200)), werte: [['20 Minuten', b('20', 1200), '20 min']] } : null;
  return null;
}
