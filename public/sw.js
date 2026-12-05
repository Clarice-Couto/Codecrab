/* Crab Quest · service worker mínimo.
   - Páginas: rede primeiro (pega versão nova), cache se estiver offline.
   - /assets/*: nomes com hash, então cache primeiro (nunca mudam).
   Dados ficam com o Firestore (cache próprio em IndexedDB). */
const CACHE = 'crabquest-v5';
const SHELL = ['/', '/brand/codecrab-icon.png', '/brand/codecrab-icon-64.png'];

// Na instalação, lê o index.html e guarda os assets que ele referencia
// (JS/CSS com hash): sem isso, a primeira visita não deixa nada para o offline.
async function precache() {
  const cache = await caches.open(CACHE);
  const html = await (await fetch('/', { cache: 'no-store' })).text();
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
  // Fontes latinas citadas no CSS (as outras escritas não são usadas).
  const fonts = [];
  for (const css of assets.filter((a) => a.endsWith('.css'))) {
    const text = await (await fetch(css)).text();
    for (const m of text.matchAll(/url\((\/assets\/[^)]*latin-[^)]*\.woff2)\)/g)) fonts.push(m[1]);
  }
  await cache.addAll([...SHELL, ...new Set([...assets, ...fonts])]);
}

self.addEventListener('install', (e) => {
  e.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('/', copy));
          return res;
        })
        .catch(() => caches.match('/', { ignoreVary: true })),
    );
    return;
  }

  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/brand/')) {
    e.respondWith(
      caches.match(req, { ignoreVary: true }).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});
