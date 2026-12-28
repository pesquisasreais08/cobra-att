/* ONDA 5 — ITEM 6 · PWA do Python Snake (service worker).
   Cache dos arquivos do jogo para funcionar offline depois da
   primeira visita. Só os arquivos locais do jogo — nada de
   fonte externa nem de Supabase (o ranking continua online).
   Um arquivo que falhe no cache não derruba a instalação. */
const CACHE_NOME = 'python-snake-v1';
const ARQUIVOS_JOGO = [
  './',
  'index.html',
  'style.css',
  'script.js',
  'manifest.json',
  'assets/cutscene/cobra-cabeca.png',
  'assets/cutscene/maca-dourada.png',
  'assets/cutscene/orbe-luz.png',
  'assets/cutscene/sombra-inimiga.png'
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE_NOME).then((cache) =>
      Promise.all(
        ARQUIVOS_JOGO.map((url) => cache.add(url).catch(() => null))
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys().then((chaves) =>
      Promise.all(chaves.filter((c) => c !== CACHE_NOME).map((c) => caches.delete(c)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (evento) => {
  if (evento.request.method !== 'GET') return;
  const url = new URL(evento.request.url);
  if (url.origin !== self.location.origin) return; /* só arquivos do jogo */
  const caminho = url.pathname.replace(/^\//, '');
  const ehArquivoDoJogo = ARQUIVOS_JOGO.some((a) => a === caminho || a === './' && (caminho === '' || caminho === 'index.html'));
  if (!ehArquivoDoJogo) return; /* o resto segue para a rede normalmente */
  evento.respondWith(
    caches.match(evento.request, { ignoreSearch: true }).then((emCache) => {
      if (emCache) return emCache;
      return fetch(evento.request).then((resposta) => {
        if (resposta && resposta.ok) {
          const copia = resposta.clone();
          caches.open(CACHE_NOME).then((cache) => cache.put(evento.request, copia)).catch(() => {});
        }
        return resposta;
      });
    }).catch(() => caches.match('index.html'))
  );
});
