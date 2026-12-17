#!/usr/bin/env python3
"""Rollenkino: lokaler Server. Liefert die Seite aus, listet die Musik und speichert die Fahrten als FIT-Datei."""
import json
import re
import subprocess
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ORT = Path(__file__).resolve().parent
PORT = 8925
MUSIK = {".mp3", ".m4a", ".aac", ".ogg", ".wav", ".flac"}
NAME = re.compile(r"^\w[\w ,.()+-]*\.fit$")
EIGENE = {None, f"http://127.0.0.1:{PORT}", f"http://localhost:{PORT}"}


class Seite(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(ORT), **k)

    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def antwort(self, daten, code=200):
        text = json.dumps(daten).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(text)))
        self.end_headers()
        self.wfile.write(text)

    def do_GET(self):
        if urlparse(self.path).path == "/api/musik":
            ordner = ORT / "musik"
            return self.antwort(sorted(p.name for p in ordner.iterdir() if p.suffix.lower() in MUSIK) if ordner.is_dir() else [])
        super().do_GET()

    def do_POST(self):
        u = urlparse(self.path)
        name = parse_qs(u.query).get("name", [""])[0]
        # nur die eigene Seite darf schreiben, und nur FIT-Dateien in den Ordner fahrten/
        if self.headers.get("Origin") not in EIGENE or not NAME.match(name):
            return self.antwort({"fehler": "abgelehnt"}, 400)
        ziel = ORT / "fahrten" / name
        if u.path == "/api/fahrt":
            ziel.parent.mkdir(exist_ok=True)
            ziel.write_bytes(self.rfile.read(int(self.headers.get("Content-Length", 0))))
            return self.antwort({"pfad": str(ziel)})
        if u.path == "/api/verwerfen":            # Fahrt beim Beenden verworfen: die zwischengespeicherte Datei weg
            ziel.unlink(missing_ok=True)
            return self.antwort({})
        if u.path == "/api/zeigen" and ziel.exists():
            subprocess.run(["open", "-R", str(ziel)])
            return self.antwort({})
        self.antwort({"fehler": "unbekannt"}, 404)


if __name__ == "__main__":
    print(f"Rollenkino läuft auf http://127.0.0.1:{PORT}/ (beenden mit Strg+C)")
    ThreadingHTTPServer(("127.0.0.1", PORT), Seite).serve_forever()
