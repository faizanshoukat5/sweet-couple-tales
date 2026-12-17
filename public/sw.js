/*
 * CoupleConnect service worker.
 *
 * Its only jobs: show a notification in the phone's notification panel (the app does not have to be open: a push message
 * wakes this file up), and open the app on the right page when one is tapped. It caches nothing and never touches a request,
 * so it cannot get in the way of the app or of an update.
 *
 * A push message is JSON: { title, body, tag, url, renotify }.
 *   tag       a notification with the same tag REPLACES the older one (one line per event / per chat, never a pile)
 *   renotify  with a tag: buzz again even though it replaces one (new chat message)
 *   url       where a tap goes (default: the dashboard)
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try { data = event.data.json() || {}; } catch (e) { data = { body: event.data.text() }; }
  }
  const options = {
    body: data.body || '',
    icon: '/icon-192.png',
    badge: '/badge-96.png',
    data: { url: data.url || '/dashboard' },
    timestamp: Date.now(),
  };
  if (data.tag) { options.tag = String(data.tag); options.renotify = !!data.renotify; }
  event.waitUntil(self.registration.showNotification(data.title || 'CoupleConnect', options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // a tap only ever goes to a page of this site, whatever the notification says
  let target = new URL('/dashboard', self.location.origin);
  try {
    const wanted = new URL((event.notification.data && event.notification.data.url) || '/dashboard', self.location.origin);
    if (wanted.origin === self.location.origin) target = wanted;
  } catch (e) { /* not a link: the dashboard */ }
  event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const mine = open.find((c) => new URL(c.url).origin === self.location.origin);
    if (mine) {
      await mine.focus();
      // already on that page: just bring it forward; otherwise go there
      if (new URL(mine.url).pathname + new URL(mine.url).search !== target.pathname + target.search && 'navigate' in mine) {
        try { await mine.navigate(target.href); } catch (e) { /* the window stays where it was */ }
      }
      return;
    }
    await self.clients.openWindow(target.href);
  })());
});
