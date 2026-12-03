'use strict';

/*
 * Bell offline-first Service Worker (v1.2.0)
 * Caches only local parlor assets so the PWA runs with zero network access.
 */
const CACHE_NAME = 'bell-parlor-v1.7.1';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './app.js',
  './bell-data.js',
  './bell-curriculum.js',
  './bell-neural.js',
  './bell-dsp.js',
  './bell-audio-vault.js',
  './bell-rig.js',
  './hud-sculpt.js',
  './face.js',
  './vendor/three.min.js',
  './assets/bell-icon.svg',
  './assets/fonts/PixelifySans-latin.woff2',
  './assets/fonts/VT323-latin.woff2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => cached || fetch(event.request))
  );
});
