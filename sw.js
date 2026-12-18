/* netcn 简洁导航 service worker —— 导航请求网络优先，离线回退 /offline.html；
   静态资源缓存优先（忽略版本查询串），同源 GET 运行时补缓存。
   缓存版本由 sync-shell.mjs 按 core/sites.json version 自动注入。 */
const SW_VERSION = '20261218a2';
const CACHE = 'netcn-home-' + SW_VERSION;
const CORE = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/favicon.ico',
  '/style.css',
  '/sites.js',
  '/shell/netcn-shell.css',
  '/shell/netcn-ui.css',
  '/shell/shell.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(CORE).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k.indexOf('netcn-home-') === 0 && k !== CACHE).map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

function put(req, res) {
  if (!res || res.status !== 200) return;
  const copy = res.clone();
  caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(res => { put(req, res); return res; }).catch(() =>
        caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('/offline.html'))
      )
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      put(req, res);
      return res;
    }))
  );
});