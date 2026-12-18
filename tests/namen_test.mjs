// Werbeblocker sperren Dateien, deren Name nach Werbung oder Auswertung klingt. Fehlt auch nur eine, startet die App nicht.
// Anlass: js/analyse.js (18.12.2026), die Liste EasyPrivacy enthält die Regel "/analyse.js".
import assert from 'node:assert';
import { readdirSync } from 'node:fs';
const VERDAECHTIG = /anal[yi]|track|stat[is]|metri|pixel|beacon|werb|^(ads?|log|counter)\b/i;
assert(VERDAECHTIG.test('analyse.js') && VERDAECHTIG.test('statistik.js') && VERDAECHTIG.test('ads.js'));
for (const ordner of ['js', 'css']) for (const name of readdirSync(new URL(`../${ordner}/`, import.meta.url))) assert(!VERDAECHTIG.test(name), `${ordner}/${name}: diesen Namen sperren Werbeblocker vermutlich, bitte umbenennen`);
console.log('Dateinamen: in Ordnung');
