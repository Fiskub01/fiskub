const C='fiskub-v2';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{const u=e.request.url;if(e.request.method!=='GET'||!u.startsWith(self.location.origin))return;
 const big=u.includes('/vendor/');
 e.respondWith(caches.open(C).then(async c=>{const m=await c.match(e.request);
  if(big&&m)return m;
  try{const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r}catch(err){if(m)return m;throw err}}))});
