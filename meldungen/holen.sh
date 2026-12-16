#!/bin/sh
# Meldungen von Fly holen und anzeigen. Ablage: meldungen/daten/ (nicht eingecheckt)
cd "$(dirname "$0")" && mkdir -p daten || exit 1
curl -s -m 30 -o /dev/null https://rollenkino-meldungen.fly.dev/    # Maschine wecken
sleep 3
rm -f daten/neu.jsonl
# Immer melden, wenn nichts kam: sonst sieht ein fehlender Zugriff aus wie „keine Meldungen“
fly ssh sftp get /data/meldungen.jsonl daten/neu.jsonl -a rollenkino-meldungen >/dev/null 2>&1 && [ -s daten/neu.jsonl ] || { echo "Nichts geholt: noch keine Meldungen oder kein Zugriff auf Fly."; exit 1; }
mv daten/neu.jsonl daten/meldungen.jsonl
node -e '
for (const z of require("fs").readFileSync("daten/meldungen.jsonl", "utf8").trim().split("\n").reverse()) {
  const m = JSON.parse(z);
  console.log(`\n${new Date(m.zeit).toLocaleString("de-DE")}  ${m.art.toUpperCase()}  ${m.kontakt || "ohne Kontakt"}\n  ${m.text.replace(/\n/g, "\n  ")}\n  [Training ${m.training}, Bluetooth ${m.bluetooth ? "ja" : "nein"}${m.fehler ? ", Fehler: " + m.fehler : ""}]\n  [${m.browser}]`);
}'
