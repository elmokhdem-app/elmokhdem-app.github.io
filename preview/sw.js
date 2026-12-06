// service worker: يخزن هيكل التطبيق فقط، ولا يخزن أي بيانات من الخادم
const VERSION = 'e7b83beb79899d94a91895f454873df6';
const SHELL = 'mokhdem-shell-' + VERSION;
const PRECACHE = ['/offline.html', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== SHELL).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // الخادم وملفات الطرف الثالث كما هي

  // الصفحة نفسها: الشبكة أولا حتى يصل أي نشر جديد، ثم الكاش، ثم صفحة بلا اتصال
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(SHELL).then((c) => c.put('/index.html', copy));
        return res;
      }).catch(() => caches.match('/index.html').then((r) => r || caches.match('/offline.html')))
    );
    return;
  }

  // ملفات البناء: أسماؤها تحمل بصمة المحتوى، فالكاش أولا ثم الشبكة
  if (/\.(js|css|woff2|png|jpg|jpeg|svg|ico|webmanifest)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res && res.status === 200) { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => hit))
    );
  }
});
