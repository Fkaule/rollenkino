#!/bin/zsh
# Rollenkino starten: lokaler Server plus eigenes Chrome-Fenster. Doppelklick im Finder genügt.
cd "${0:A:h}"
(sleep 1; open -na "Google Chrome" --args --app="http://localhost:8925/") &
exec python3 server.py
