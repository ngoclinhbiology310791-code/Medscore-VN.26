/* MedScore VN — service worker: cache toàn bộ app để mở được khi không có mạng.
   Đổi số phiên bản CACHE mỗi lần phát hành, nếu không máy người dùng sẽ giữ bản cũ. */
const CACHE = 'medscore-vn-v11-2.3.0-2026-12-22';
const CORE = [
  './',
  './index.html',
  './css/app.css',
  './js/logic.js',
  './js/app.js',
  './js/learn.js',   /* tải lười khi mở phần học, nhưng cache sẵn từ lúc cài để đọc offline */
  './manifest.json',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png'
];

/* Phần chiến lược nạp riêng từng file: một nhóm chưa có mặt không được
   phép làm hỏng cả lần cài, vì addAll hỏng là app mất offline hoàn toàn. */
const OPTIONAL = [
  './js/chien-luoc/tim-cap.js',
  './js/chien-luoc/tim-man.js',
  './js/chien-luoc/ho-hap-noi-tiet.js',
  './js/chien-luoc/than-hoi-suc.js',
  './js/chien-luoc/dot-quy.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(async (c) => {
    await c.addAll(CORE);
    await Promise.all(OPTIONAL.map((u) => c.add(u).catch(() => {})));
  }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Mạng trước cho điều hướng để bản mới tới được người dùng, cache làm lưới đỡ
   khi mất mạng; tài nguyên tĩnh thì cache trước cho nhanh. */
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const put = (res) => {
    if (res && res.status === 200) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
    }
    return res;
  };
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(put).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then(put))
  );
});
