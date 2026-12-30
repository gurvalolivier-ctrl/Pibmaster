// Pibmaster hors connexion : on prend toujours la version en ligne si elle répond, sinon la dernière copie.
const CACHE = 'pibmaster-1';
const FICHIERS = ['./', 'manifest.json', 'icone-192.png', 'icone-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(FICHIERS.map(f => c.add(new Request(f, { cache: 'reload' }))))));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n.startsWith('pibmaster-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // Google Drive et le script d'envoi ne passent jamais par ici
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  const cle = e.request.mode === 'navigate' ? new URL('./', location).href : e.request.url;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), copie = await cache.match(cle);
    const reseau = fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' }).then(async r => {
      if (r.ok && !r.redirected) await cache.put(cle, r.clone());
      return r;
    });
    if (!copie) return reseau;
    // réseau très lent : au bout de 4 s, on ouvre la copie
    reseau.catch(() => {});
    return Promise.race([reseau.then(r => r.ok ? r : copie, () => copie), new Promise(ok => setTimeout(ok, 4000, copie))]);
  })());
});
