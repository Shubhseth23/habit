const CACHE_NAME = 'mosslight-shell-v2'
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/public/icon.svg',
  '/src/styles/app.css',
  '/src/main.js',
  '/src/components/views.js',
  '/src/components/icons.js',
  '/src/domain/catalog.js',
  '/src/domain/camp.js',
  '/src/domain/economy.js',
  '/src/domain/date.js',
  '/src/domain/model.js',
  '/src/domain/storage.js',
  '/src/domain/stats.js',
]

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('mosslight-') && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (response.ok) {
            const cache = await caches.open(CACHE_NAME)
            await cache.put('/index.html', response.clone())
          }
          return response
        })
        .catch(async () => (await caches.match(request)) || (await caches.match('/index.html'))),
    )
    return
  }

  event.respondWith(
    (async () => {
      const cached = await caches.match(request)
      try {
        const response = await fetch(request)
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME)
          await cache.put(request, response.clone())
        }
        return response
      } catch {
        return cached || Response.error()
      }
    })(),
  )
})
