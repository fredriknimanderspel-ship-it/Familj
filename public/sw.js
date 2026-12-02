// Service worker: web push receiver for the installed PWA (iOS 16.4+ / Android / desktop)
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { title: 'Nimander Family Planner', body: event.data ? event.data.text() : '' }
  }
  const title = data.title || 'Nimander Family Planner'
  const options = {
    body: data.body || '',
    icon: '/icon-192x192.png',
    badge: '/favicon-32x32.png',
    tag: data.tag || 'nimander',
    data: { url: data.url || '/' },
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((list) => {
        for (const c of list) {
          if ('focus' in c) return c.focus()
        }
        return self.clients.openWindow(url)
      }),
  )
})
