#!/bin/sh
# Prüft und veröffentlicht die Fassung mit Konto auf Fly.io, aber nicht, während jemand fährt
set -e
cd "$(dirname "$0")/.."
npm test >/dev/null
node tests/privat_test.mjs >/dev/null   # eigene Ergänzungen (js/privat.js) stehen nicht im Repo, ohne sie wird nicht veröffentlicht

# Eine Fahrt meldet sich jede Minute beim Server. Schläft er oder war 150 s lang nichts, fährt niemand.
RUHE=150
ruhig() {
  maschinen=$(fly machine list -a rollenkino --json) || { echo "Zustand des Servers nicht lesbar, nichts veröffentlicht."; exit 1; }
  case $maschinen in *'"state": "stopped"'*) return 0 ;; esac
  seit=$(curl -sf -m 20 https://rollenkino.fly.dev/api/ruhe | tr -dc 0-9) || true
  [ -n "$seit" ] || { echo "Der Server sagt nicht, ob jemand fährt, nichts veröffentlicht."; exit 1; }
  [ "$seit" -ge $RUHE ]
}
if ! ruhig; then
  echo "Vor $seit s war jemand aktiv, ich warte $((RUHE - seit + 5)) s."
  sleep $((RUHE - seit + 5))
  ruhig || { echo "Gerade fährt jemand, nichts veröffentlicht. Später noch einmal."; exit 1; }
fi
fly deploy . -c konto/fly.toml --dockerfile konto/Dockerfile --ha=false
