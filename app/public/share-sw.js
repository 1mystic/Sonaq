// Web Share Target handler, pulled into the generated service worker via workbox importScripts.
// Receives the multipart POST from the OS share sheet, stores the audio file in Cache Storage,
// then redirects into the app. The page picks the file up in src/share-target/index.ts.
const SHARE_CACHE = 'sonaq-share-v1'
const SHARE_KEY = '/__shared_audio__'

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'POST') return
  const url = new URL(req.url)
  if (!url.pathname.endsWith('/share-target')) return
  event.respondWith((async () => {
    try {
      const form = await req.formData()
      const file = form.get('audio')
      if (file && typeof file === 'object' && 'size' in file && file.size > 0) {
        const cache = await caches.open(SHARE_CACHE)
        await cache.put(SHARE_KEY, new Response(file, {
          headers: {
            'content-type': file.type || 'audio/mpeg',
            'x-filename': encodeURIComponent(file.name || 'shared-audio'),
          },
        }))
      }
    } catch (e) { /* fall through to the redirect; the app shows nothing pending */ }
    return Response.redirect(new URL('./#/songs?shared=1', self.registration.scope).href, 303)
  })())
})
