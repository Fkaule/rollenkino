// Mitteilung, wenn ein Freund losfährt. Eingeschaltet wird sie in js/konto.js, geschickt von konto/server.js. Läuft im Hintergrund, auch ohne offene Seite.
addEventListener('push', e => {
  if (e.notification) return;                // Safari ab iOS 18.4 zeigt sie selbst an und öffnet beim Antippen die Seite
  const { title, navigate, ...rest } = e.data.json().notification;
  e.waitUntil(registration.showNotification(title, { ...rest, icon: '/bilder/icon-192.png', data: navigate }));
});
// Antippen: eine offene Seite nach vorn holen, ohne sie neu zu laden, dort könnte gerade eine Fahrt laufen. Sonst eine öffnen
addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async alle => {
    const offen = alle.find(f => new URL(f.url).pathname === '/');
    if (!offen) return clients.openWindow(e.notification.data);
    await offen.focus(); offen.postMessage('freunde');
  }));
});
