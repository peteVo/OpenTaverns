// No game, API, tutorial, user, or server response is written to CacheStorage.
// This worker stores only an inert document constructed from source below.
const prefix = 'opentaverns:neutral-shell:';
const current = prefix + '1';
const fallbackKey = new URL('/pwa/offline-document-v1', self.location.origin).href;
const offline = () => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#292923"><title>OpenTaverns · Offline</title><style>
:root{color-scheme:light}body{margin:0;min-height:100vh;display:grid;place-items:center;border-top:6px solid #993b25;background:#f3e8d0;color:#292923;font:1rem/1.55 system-ui}main{box-sizing:border-box;max-width:38rem;padding:2rem}small{font-weight:bold;letter-spacing:.15em}h1{font:700 clamp(2.5rem,9vw,4rem)/1 Georgia,serif;margin:1.2rem 0}a{display:inline-flex;align-items:center;min-height:44px;color:#fff1d2;background:#993b25;padding:.7rem 1.1rem;border:1px solid #993b25;font-weight:700;text-decoration:none}a:focus-visible,summary:focus-visible{outline:3px solid #7b351e;outline-offset:3px}details{margin-top:1rem}summary{cursor:pointer;min-height:44px}
</style></head><body><main><small>OPENTAVERNS</small><h1>You’re offline.</h1><p>Connect to the internet to open the shelf or rejoin a live table. No table data is shown here.</p><a href="/">Try the shelf again</a>
<details lang="de"><summary>Deutsch</summary><p>Du bist offline. Verbinde dich mit dem Internet, um das Spieleregal oder einen laufenden Tisch zu öffnen. Hier sind keine Tischdaten gespeichert.</p><a href="/">Spieleregal erneut öffnen</a></details>
<details lang="vi"><summary>Tiếng Việt</summary><p>Bạn đang ngoại tuyến. Hãy kết nối mạng để mở kệ trò chơi hoặc quay lại bàn đang chơi. Trang này không hiển thị dữ liệu của bàn chơi.</p><a href="/">Thử mở lại kệ trò chơi</a></details>
</main></body></html>`, {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
self.addEventListener('install', event => {
  event.waitUntil(caches.open(current).then(cache => cache.put(fallbackKey, offline())));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for(const name of await caches.keys()) if(name.startsWith(prefix) && name!==current) await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if(event.data==='activate-neutral-shell' && event.source && new URL(event.source.url).origin===self.location.origin) event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', event => {
  const request=event.request, url=new URL(request.url);
  // Only an explicitly public top-level shelf navigation qualifies. In
  // particular /t/, /game-night, /manage, /api, queries, subresources,
  // external requests and writes are always left to the network.
  if(request.method!=='GET'||request.mode!=='navigate'||request.destination!=='document'||url.origin!==self.location.origin||url.pathname!=='/'||url.search) return;
  event.respondWith((async () => {
    try{return await fetch(request);}
    catch{
      try{return (await (await caches.open(current)).match(fallbackKey))??offline();}
      catch{return offline();}
    }
  })());
});
