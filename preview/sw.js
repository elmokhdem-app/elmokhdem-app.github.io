// service worker: يخزن هيكل التطبيق فقط، ولا يخزن أي بيانات من الخادم
const VERSION = '17c5dbeb550364d7bfcad92647f01ef2';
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
      fetch(req, { cache: 'no-store' }).then((res) => {
        // لا نخزن إلا صفحة سليمة: مسار غير موجود يعود بصفحة 404 فلا تصلح كهيكل للتطبيق
        if (res && res.ok) { const copy = res.clone(); caches.open(SHELL).then((c) => c.put('/index.html', copy)); return res; }
        // مسار غير موجود على الصفحات الثابتة: نعرض هيكل التطبيق ونترك العنوان كما هو
        return caches.match('/index.html').then((r) => r || res);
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
// إشعار على شاشة القفل: الخادم بيبعت العنوان والنص جاهزين، والعامل بيعرضهم.
// من غير الهاندلر ده أي إشعار بيتبعت بيضيع، والمتصفح بيعتبر الاشتراك ميت.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = {}; }
  const title = (d && d.title) || 'المخدم';
  e.waitUntil(self.registration.showNotification(title, {
    body: (d && d.body) || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    dir: 'rtl',
    lang: 'ar',
    tag: (d && d.tag) || 'mokhdem',
    data: { url: (d && d.url) || '/announcements' },
  }));
});

// الضغط على الإشعار: يفتح المخدم على صندوق الرسائل والعروض، أو يرجع لنافذة مفتوحة
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const data = e.notification.data || {};
  const target = data.url || '/announcements';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (let i = 0; i < list.length; i += 1) {
      const c = list[i];
      if (c.url.indexOf(self.location.origin) === 0) {
        return c.focus().then(() => (c.navigate ? c.navigate(target).catch(() => {}) : null)).catch(() => self.clients.openWindow(target));
      }
    }
    return self.clients.openWindow(target);
  }));
});

});
