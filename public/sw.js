/* Mantém o atalho instalável sem reter respostas da API ou transmissões. */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
