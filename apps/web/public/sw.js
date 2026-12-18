// Only a tiny offline page is cached. App pages and API responses are never stored:
// they hold private family data, and a stale copy would be worse than an error.
const SHELL_CACHE = 'ruya-shell-v1';
const OFFLINE_URL = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.add(OFFLINE_URL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== SHELL_CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// When a page navigation fails because there is no network, show the offline page instead of the browser's.
self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE_URL)));
});

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') payload = parsed;
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title = typeof payload.title === 'string' ? payload.title : 'الرؤية';
  const options = {
    body: typeof payload.body === 'string' ? payload.body : '',
    icon: '/icon.svg',
    badge: '/badge.png',
    data: { url: typeof payload.url === 'string' ? payload.url : '/notifications' },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const requestedUrl = event.notification.data && event.notification.data.url;
  const targetUrl = new URL(typeof requestedUrl === 'string' ? requestedUrl : '/notifications', self.location.origin);
  const safeUrl =
    targetUrl.origin === self.location.origin ? targetUrl.href : new URL('/notifications', self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      const existingClient = windowClients.find((client) => new URL(client.url).origin === self.location.origin);
      if (existingClient) {
        return existingClient.navigate(safeUrl).then((client) => (client || existingClient).focus());
      }
      return self.clients.openWindow(safeUrl);
    }),
  );
});
