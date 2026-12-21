/* netcn 简洁导航 service worker —— 导航请求网络优先，离线回退 /offline.html；
   静态资源只读当前版本缓存（忽略版本查询串），旧版本缓存不参与匹配，避免新旧壳层混用。
   缓存版本由 sync-shell.mjs 按 core/sites.json version 自动注入。 */
const SW_VERSION = '20261221a1';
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
    caches.open(CACHE).then(cache =>
      Promise.allSettled(CORE.map(u => fetch(u, { cache: 'reload' }).then(res => {
        if (res && res.ok) return cache.put(u, res);
      }).catch(() => null)))
    ).then(() => self.skipWaiting())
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
        caches.open(CACHE).then(cache =>
          cache.match(req, { ignoreSearch: true }).then(hit =>
            hit || cache.match('/offline.html').then(off => off || cache.match('/'))
          )
        )
      )
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE).then(cache =>
      cache.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
        if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
        return res;
      }).catch(() => new Response('', { status: 504, statusText: 'Gateway Timeout' })))
    )
  );
});