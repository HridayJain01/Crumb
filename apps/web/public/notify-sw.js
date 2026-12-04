/* global self */
// Imported into the generated service worker: tapping a reminder opens (or focuses) Crumb.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => c.url.startsWith(self.location.origin));
      return open
        ? open.navigate(url).then((c) => (c || open).focus())
        : self.clients.openWindow(url);
    }),
  );
});
