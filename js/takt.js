// Taktgeber der Fahrt in einem eigenen Faden. Liegt ein anderer Tab davor, lässt Chrome die Zeitgeber der Seite nach gut 1 min nur noch einmal je 30 s bis 1 min laufen, diesen nicht.
setInterval(() => postMessage(0), 250);
