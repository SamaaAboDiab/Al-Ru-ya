self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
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
    badge: '/icon.svg',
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
