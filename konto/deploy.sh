#!/bin/sh
# Prüft und veröffentlicht die Fassung mit Konto auf Fly.io
set -e
cd "$(dirname "$0")/.."
npm test >/dev/null
fly deploy . -c konto/fly.toml --dockerfile konto/Dockerfile --ha=false
