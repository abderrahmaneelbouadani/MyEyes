/* MyEyes offline service worker — no external requests, no tracking. */
const CACHE_NAME = 'myeyes-static-v1.10.2'
const BUILD_TAG = '2027-01-01h'
const BASE = self.registration.scope

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
]

function resolve(path) {
  return new URL(path, BASE).href
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME)
      await Promise.allSettled(CORE_ASSETS.map((p) => cache.add(resolve(p))))

      // Discover Vite's content-hashed JS/CSS bundles referenced by index.html.
      try {
        const response = await fetch(resolve('./index.html'))
        if (response.ok) {
          const html = await response.text()
          const refs = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|svg|png|webmanifest))"/g)]
          const urls = refs
            .map((m) => new URL(m[1], resolve('./index.html')).href)
            .filter((u) => u.startsWith(BASE))
          // Precache bundled fonts referenced by the built CSS (offline first load).
          const cssFiles = urls.filter((u) => u.endsWith('.css'))
          for (const cssUrl of cssFiles) {
            try {
              const css = await (await fetch(cssUrl)).text()
              const fontRefs = [...css.matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)]
              for (const m of fontRefs) {
                const fontUrl = new URL(m[1], cssUrl).href
                if (fontUrl.startsWith(BASE)) urls.push(fontUrl)
              }
            } catch {
              // Offline install still succeeds with core assets.
            }
          }
          await Promise.allSettled(urls.map((u) => cache.add(u)))
        }
      } catch {
        // Offline install still succeeds with core assets.
      }
      await self.skipWaiting()
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const client of clients) {
        client.postMessage({ type: 'MYEYES_UPDATE', build: BUILD_TAG })
      }
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      await self.clients.claim()
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const client of clients) {
        client.postMessage({ type: 'MYEYES_UPDATE', build: BUILD_TAG })
      }
    })(),
  )
})

self.addEventListener('message', (event) => {
  if (event.data?.type === 'MYEYES_SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin || !url.href.startsWith(BASE)) return

  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req, { cache: 'no-store' })
          if (fresh.ok) {
            const cache = await caches.open(CACHE_NAME)
            const htmlText = await fresh.clone().text()
            const previous = await cache.match(resolve('./index.html'))
            const previousText = previous ? await previous.text() : ''
            await cache.put(resolve('./index.html'), fresh.clone())
            if (previousText && previousText !== htmlText) {
              const clients = await self.clients.matchAll({ type: 'window' })
              for (const client of clients) client.postMessage({ type: 'MYEYES_UPDATE', build: BUILD_TAG })
            }
          }
          return fresh
        } catch {
          const cache = await caches.open(CACHE_NAME)
          return (
            (await cache.match(resolve('./index.html'))) ||
            (await cache.match(resolve('./'))) ||
            Response.error()
          )
        }
      })(),
    )
    return
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME)
      const cached = await cache.match(req)
      if (cached) return cached
      try {
        const response = await fetch(req)
        if (response.ok && response.type === 'basic') {
          await cache.put(req, response.clone())
        }
        return response
      } catch {
        return Response.error()
      }
    })(),
  )
})
