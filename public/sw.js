// Service worker for the installed web app (PWA). Deliberately caches nothing: everything comes from the
// network, so a new web build shows up on the next open. With no connection, opening the app shows a small
// "you're offline" page instead of the browser's error page. It also shows notifications (see the end).
const OFFLINE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Friends</title>
<style>body{margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;
font-family:system-ui,sans-serif;color:#1B1B3A;text-align:center;padding:24px;box-sizing:border-box}
h1{font-size:22px;margin:0 0 8px}p{color:#5F6488;margin:0 0 24px}
button{background:#D9480F;color:#fff;border:0;border-radius:22px;padding:14px 28px;font-size:16px;font-weight:600}</style>
</head><body><h1>You're offline</h1><p>Friends needs an internet connection.</p>
<button onclick="location.reload()">Try again</button></body></html>`;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return; // scripts, API, WebSocket: straight to the network
  event.respondWith(
    fetch(event.request).catch(() => new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })),
  );
});

// Notifications (web push from our server: "people are online" and the admin's own messages).
self.addEventListener('push', (event) => {
  let msg = {};
  try { msg = event.data ? event.data.json() : {}; } catch { msg = { body: event.data && event.data.text() }; }
  const kind = (msg.data && msg.data.kind) || 'friends';
  event.waitUntil(self.registration.showNotification(msg.title || 'Friends', {
    body: msg.body || '',
    icon: '/app/icons/icon-192.png',
    badge: '/app/icons/icon-192.png',
    tag: kind, // a newer "people are online" replaces the older one
    data: { url: '/app/' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/app/';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
    const open = wins.find((w) => new URL(w.url).pathname.startsWith('/app'));
    return open ? open.focus() : self.clients.openWindow(url);
  }));
});
