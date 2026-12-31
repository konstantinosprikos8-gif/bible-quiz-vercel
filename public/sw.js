const CACHE_NAME = 'bible-quiz-shell-v39';
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.v2.svg',
  '/firebase-config.js',
  '/assets/css/app.v5.css?v=2.0.10',
  '/assets/js/firebase-bridge-ready.v1.js',
  '/assets/js/firebase-bridge.v1.js?v=2.0.1',
  '/assets/js/question-bank.v2.js',
  '/assets/js/app-helpers.v1.js',
  '/assets/js/app/core.v2.js?v=2.0.1',
  '/assets/js/app/home.v2.js',
  '/assets/js/app/setup.v2.js',
  '/assets/js/app/study.v2.js',
  '/assets/js/app/study-ai.v1.js',
  '/assets/js/app/gameplay.v2.js?v=2.0.1',
  '/assets/js/app/multiplayer.v2.js?v=2.0.1',
  '/assets/js/app/leaderboard.v2.js',
  '/assets/js/app/community.v2.js',
  '/assets/js/app/questions.en.v1.js',
  '/assets/js/app/i18n.v1.js',
  '/assets/js/app/audio-quiz-data.v1.js',
  '/images/roles/disciples.webp',
  '/images/roles/luke.webp',
  '/images/roles/paul.webp',
  '/images/roles/cain.webp',
  '/images/roles/ahab.webp',
  '/images/roles/delilah.webp',
  '/images/roles/judas.webp',
  '/images/roles/david-jonathan.webp',
  '/images/roles/aquila-priscilla.webp',
  '/images/roles/jezebel.webp',
  '/images/roles/abigail.jpg',
  '/images/roles/mordecai.jpg',
  '/images/roles/gehazi.jpg',
  '/images/roles/absalom.jpg',
  '/images/roles/joseph-dream.jpg',
  '/assets/js/app/audio-quiz.v1.js?v=2.0.1',
  '/assets/js/app/telemetry.v1.js?v=2.0.1',
  '/assets/js/app/special-mode-data.v1.js?v=2.0.10',
  '/assets/js/app/palermo-extra-roles.v1.js?v=2.0.10',
  '/assets/js/app/palermo-balance.v1.mjs?v=2.0.10',
  '/assets/js/app/special-modes.v1.js?v=2.0.10',
  '/assets/js/app/bootstrap.v2.js',
  '/assets/js/pwa.v1.js',
  '/icons/icon-192.v2.png',
  '/icons/icon-512.v2.png',
  '/icons/icon-512-maskable.v2.png',
  '/icons/apple-touch-icon.v2.png'
];
const IMAGE_CACHE = 'bible-quiz-images-v3';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith('bible-quiz-') && ![CACHE_NAME, IMAGE_CACHE].includes(key))
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Never cache API responses, room state, leaderboard data, or personal study data.
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put('/index.html', response.clone());
        }
        return response;
      } catch (_) {
        return (await caches.match('/index.html')) || (await caches.match('/')) || Response.error();
      }
    })());
    return;
  }

  const isImage = url.pathname.startsWith('/images/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/social/');
  const isAppAsset = url.pathname.startsWith('/assets/') || url.pathname === '/manifest.webmanifest' || url.pathname === '/firebase-config.js' || url.pathname === '/favicon.v2.svg';
  if (!isImage && !isAppAsset) return;

  event.respondWith((async () => {
    const cacheName = isImage ? IMAGE_CACHE : CACHE_NAME;
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok) cache.put(request, response.clone());
      return response;
    } catch (error) {
      return cached || Response.error();
    }
  })());
});
