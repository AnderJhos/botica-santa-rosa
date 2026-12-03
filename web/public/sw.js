// Service worker: permite instalar la app y abrirla sin internet.
// Solo guarda archivos de la propia web; los datos (Supabase y API) siempre se piden en vivo.
const CACHE = 'santa-rosa-v1'

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/favicon.svg', '/icon-192.png'])).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const { request } = e
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return

  // Páginas: primero la red (siempre la última versión); sin internet, la copia guardada.
  if (request.mode === 'navigate') {
    e.respondWith(fetch(request).then((r) => {
      if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put('/', copia))) }
      return r
    }).catch(() => caches.match('/')))
    return
  }
  // Archivos con hash en el nombre: nunca cambian, primero la copia.
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((r) => {
      if (r.ok && !r.headers.get('content-type')?.includes('text/html')) { const copia = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(request, copia))) }
      return r
    })))
  }
})
