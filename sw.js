// 手搖杯杯紀錄 Service Worker
// 導覽頁 (index.html) 與 ./data/dashboard.json 採網路優先，避免舊版殘留
const CACHE_NAME = 'bubbletea-uncle-v6';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json'
];

// 安裝階段：預先快取基本殼層
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => {})
  );
  self.skipWaiting();
});

// 啟用階段：清除舊版本快取
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// 支援頁面主動通知立刻接管
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// 攔截請求
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // 導覽頁 (index.html) 與資料檔一律網路優先，離線時才退回快取
  const isDashboardJson =
    url.pathname.endsWith('/data/dashboard.json') ||
    url.pathname.endsWith('dashboard.json');
  const isPageNav =
    req.mode === 'navigate' ||
    url.pathname.endsWith('/index.html') ||
    (url.origin === self.location.origin && url.pathname.endsWith('/'));

  if (isDashboardJson || isPageNav) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // 其他同源靜態資源採快取優先，背景同步更新
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const networkFetch = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});
