/* Catálogo e detalhes consultados recentemente ficam disponíveis de imediato.
   Transmissões e dados de conta nunca entram neste cache. */
const DETAILS_CACHE = 'mytv-media-details-v2'
const MAX_ENTRIES = 140
const MAX_AGE = 21 * 24 * 60 * 60 * 1000
const cacheableEndpoints = /\/(get_media_details|get_imdb_rating|get_media_logo|search_tmdb|get_tmdb)\.php$/

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(Promise.all([self.clients.claim(), caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('mytv-media-details-') && key !== DETAILS_CACHE).map(key => caches.delete(key))))])))

const isCacheable = request => {
  const url = new URL(request.url)
  return request.method === 'GET' && url.origin === 'https://acodes.pro' && cacheableEndpoints.test(url.pathname)
}

const isFresh = response => {
  const savedAt = Number(response.headers.get('x-mytv-cached-at') || 0)
  return savedAt && Date.now() - savedAt < MAX_AGE
}

const keepRecent = async cache => {
  const keys = await cache.keys()
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES)).map(key => cache.delete(key)))
}

const save = async (cache, request, response) => {
  if (!response?.ok) return response
  const body = await response.clone().blob()
  const headers = new Headers(response.headers)
  headers.set('x-mytv-cached-at', String(Date.now()))
  await cache.put(request, new Response(body, { status: response.status, statusText: response.statusText, headers }))
  await keepRecent(cache)
  return response
}

self.addEventListener('fetch', event => {
  if (!isCacheable(event.request)) return
  event.respondWith((async () => {
    const cache = await caches.open(DETAILS_CACHE)
    const cached = await cache.match(event.request)
    const update = fetch(event.request).then(response => save(cache, event.request, response)).catch(() => null)
    if (cached && isFresh(cached)) { event.waitUntil(update); return cached }
    const fresh = await update
    return fresh || cached || new Response(JSON.stringify({ error: 'offline' }), { status: 503, headers: { 'Content-Type': 'application/json' } })
  })())
})
