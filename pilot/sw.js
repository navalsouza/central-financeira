'use strict';
const VERSION = 'central-financeira-pwa-offline-v1';
const OFFLINE = '/pilot/offline.html';

// Only the static offline notice is cached. Never cache reports, sessions,
// financial activity or responses from Google, Drive, D1, or the private relay.
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const response = await fetch(OFFLINE, {cache:'reload',credentials:'omit',redirect:'error'});
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw Error('Aviso offline indisponível.');
    await (await caches.open(VERSION)).put(OFFLINE, response);
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('central-financeira-pwa-offline-') && key !== VERSION) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.mode !== 'navigate' || url.origin !== self.location.origin ||
      url.search || !['/pilot/', '/pilot/index.html'].includes(url.pathname)) return;
  event.respondWith(fetch(request).catch(async () =>
    (await (await caches.open(VERSION)).match(OFFLINE)) ?? Response.error()
  ));
});
