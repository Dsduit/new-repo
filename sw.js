// Service worker: app-bestanden offline beschikbaar maken.
// Verhoog VERSIE bij elke wijziging aan de app-bestanden of aan dit bestand.

const VERSIE = 'v5';
const APP_CACHE = `pijlenteller-app-${VERSIE}`;
const LETTER_CACHE = 'pijlenteller-lettertype-v1';

const APP_BESTANDEN = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/tokens.css',
  'css/basis.css',
  'css/componenten.css',
  'js/app.js',
  'js/opslag/db.js',
  'js/logica/score.js',
  'js/logica/statistiek.js',
  'js/logica/disciplines.js',
  'js/logica/schaal.js',
  'js/logica/backup.js',
  'js/ui/hulp.js',
  'js/ui/iconen.js',
  'js/ui/grafiek.js',
  'js/ui/backup.js',
  'js/ui/beweging.js',
  'js/ui/schieten.js',
  'js/ui/geschiedenis.js',
  'js/ui/statistieken.js',
  'icons/icoon.svg',
  'icons/icoon-192.png',
  'icons/icoon-512.png',
  'icons/icoon-maskable-512.png',
  'icons/apple-touch-icon.png',
];

const LETTER_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (gebeurtenis) => {
  gebeurtenis.waitUntil(
    caches
      .open(APP_CACHE)
      .then((cache) => cache.addAll(APP_BESTANDEN))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (gebeurtenis) => {
  const bewaren = [APP_CACHE, LETTER_CACHE];
  gebeurtenis.waitUntil(
    caches
      .keys()
      .then((namen) => Promise.all(namen.filter((naam) => !bewaren.includes(naam)).map((naam) => caches.delete(naam))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (gebeurtenis) => {
  const verzoek = gebeurtenis.request;
  if (verzoek.method !== 'GET') return;
  const url = new URL(verzoek.url);

  // Roboto van Google Fonts: uit de cache, op de achtergrond bijwerken.
  if (LETTER_HOSTS.includes(url.hostname)) {
    gebeurtenis.respondWith(uitCacheEnBijwerken(verzoek, LETTER_CACHE));
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Paginabezoek: altijd de app-schil (routing gaat via de hash).
  if (verzoek.mode === 'navigate') {
    gebeurtenis.respondWith(caches.match('index.html').then((antwoord) => antwoord ?? fetch(verzoek)));
    return;
  }

  gebeurtenis.respondWith(
    caches.match(verzoek, { ignoreSearch: true }).then((antwoord) => antwoord ?? fetch(verzoek)),
  );
});

async function uitCacheEnBijwerken(verzoek, cacheNaam) {
  const cache = await caches.open(cacheNaam);
  const bewaard = await cache.match(verzoek);
  const ophalen = fetch(verzoek)
    .then((antwoord) => {
      if (antwoord.ok || antwoord.type === 'opaque') cache.put(verzoek, antwoord.clone());
      return antwoord;
    })
    .catch(() => bewaard);
  return bewaard ?? ophalen;
}
