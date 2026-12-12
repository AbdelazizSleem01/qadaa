const CACHE_NAME = 'qadaa-pwa-v3';
const STATIC_ASSETS = ['/manifest.json', '/icons/logo-sm.png', '/icons/logo.png', '/icons/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200 && url.pathname.startsWith('/icons/')) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let data = { title: 'قضاء', body: 'لديك إشعار جديد', url: '/' };
  try {
    const parsed = event.data.json();
    data = {
      title: parsed.title || 'قضاء',
      body: parsed.body || '',
      url: parsed.url || '/',
    };
  } catch {
    data.body = event.data.text();
  }

  const displayTitle = data.title.startsWith('قضاء')
    ? data.title
    : `قضاء — ${data.title}`;
  const iconUrl = new URL('/icons/logo-sm.png', self.location.origin).href;
  const badgeUrl = new URL('/icons/icon.svg', self.location.origin).href;

  event.waitUntil(
    self.registration.showNotification(displayTitle, {
      body: data.body,
      icon: iconUrl,
      badge: badgeUrl,
      dir: 'rtl',
      lang: 'ar',
      data: { url: data.url },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            client.navigate(targetUrl);
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
