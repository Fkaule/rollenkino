// Die FIT-Dateien der letzten 30 eigenen Fahrten bleiben in diesem Browser, damit sie auch später noch zu Strava oder Garmin gehen können. Nie auf dem Server.
// Schlüssel: [Kennung des Kontos, Zeit der Fahrt]. Wer ruft, fängt Fehler ab (manche Browser sperren die Ablage im privaten Fenster).
const oeffnen = () => new Promise((ja, nein) => {
  const r = indexedDB.open('rollenkino', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('fit');
  r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error);
});
async function tun(art, was) {
  const db = await oeffnen();
  try { return await new Promise((ja, nein) => { const t = db.transaction('fit', art), r = was(t.objectStore('fit')); t.oncomplete = () => ja(r.result); t.onabort = () => nein(t.error); }); } finally { db.close(); }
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
