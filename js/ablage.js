// Die FIT-Dateien der letzten 30 eigenen Fahrten bleiben in diesem Browser, damit sie auch später noch zu Strava oder Garmin gehen können. Nie auf dem Server.
// Schlüssel: [Kennung des Kontos, Zeit der Fahrt]. Wer ruft, fängt Fehler ab (manche Browser sperren die Ablage im privaten Fenster).
const oeffnen = lager => new Promise((ja, nein) => {
  const r = indexedDB.open(lager === 'fit' ? 'rollenkino' : 'rollenkino-' + lager, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(lager);
  r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error);
});
async function tun(art, was, lager = 'fit') {
  const db = await oeffnen(lager);
  try { return await new Promise((ja, nein) => { const t = db.transaction(lager, art), r = was(t.objectStore(lager)); t.oncomplete = () => ja(r.result); t.onabort = () => nein(t.error); }); } finally { db.close(); }
}
const alle = nutzer => IDBKeyRange.bound([nutzer], [nutzer, []]);

export async function dateiAblegen(nutzer, zeit, datei) {
  const daten = await datei.arrayBuffer();
  await tun('readwrite', s => s.put({ name: datei.name, daten }, [nutzer, zeit]));
  const da = await tun('readonly', s => s.getAllKeys(alle(nutzer)));   // die älteste zuerst
  if (da.length > 30) await tun('readwrite', s => s.delete(IDBKeyRange.bound(da[0], da[da.length - 31])));
}
export async function dateiHolen(nutzer, zeit) {
  const d = await tun('readonly', s => s.get([nutzer, zeit]));
  return d ? new File([d.daten], d.name, { type: 'application/octet-stream' }) : null;
}
export const dateienLoeschen = (nutzer, zeit) => tun('readwrite', s => s.delete(zeit ? [nutzer, zeit] : alle(nutzer)));

// Die laufende Fahrt, alle 10 s gesichert, und jede, deren Datei noch niemand hat: Nach Absturz, Neuladen oder einem Fehler am Ende bietet die Startseite sie wieder an.
// Derselbe Schlüssel, ohne Konto mit leerer Kennung. Eins nach dem anderen, damit ein spätes Sichern nichts zurückholt, was schon gelöscht ist
let kette = Promise.resolve();
const offen = (art, was) => kette = kette.catch(() => {}).then(() => tun(art, was, 'offen'));
export const fahrtSichern = f => offen('readwrite', s => s.put(f, [f.nutzer, f.zeit]));
export const offeneFahrten = nutzer => offen('readonly', s => s.getAll(alle(nutzer)));
export const fahrtVergessen = (nutzer, zeit) => offen('readwrite', s => s.delete(zeit ? [nutzer, zeit] : alle(nutzer)));
