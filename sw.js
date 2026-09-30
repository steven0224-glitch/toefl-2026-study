/* sw.js — 오프라인 프리캐시. https 배포에서만 등록된다(app.js boot).
   앱 갱신 절차: index.html 의 ?v=N 과 아래 V 를 같이 올리고 배포 —
   sw.js 바이트가 바뀌면 브라우저가 새 SW 를 설치하고 옛 캐시를 지운다. */
var V = 'toefl-v51';
var ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-180.png',
  './css/app.css?v=51',
  './data/guides.js?v=51', './data/reading_ctw.js?v=51', './data/reading_ridl.js?v=51',
  './data/reading_ap.js?v=51', './data/listening.js?v=51', './data/writing.js?v=51',
  './data/speaking.js?v=51', './data/vocab.js?v=51',
  './js/store.js?v=51', './js/engines.js?v=51', './js/band.js?v=51', './js/drills.js?v=51',
  './js/reading.js?v=51', './js/listening.js?v=51', './js/writing.js?v=51',
  './js/speaking.js?v=51', './js/mock.js?v=51', './js/plan.js?v=51', './js/app.js?v=51'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(V).then(function (c) { return c.addAll(ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { if (k !== V) return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* 캐시 우선, 없으면 네트워크. 페이지 이동 요청은 캐시된 셸로 폴백(완전 오프라인) */
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(function (r) {
      if (r) return r;
      return fetch(e.request).catch(function () {
        if (e.request.mode === 'navigate') return caches.match('./');
      });
    })
  );
});
