const CACHE='territorio-seguro-v2';
const ROOT=new URL('./',self.location.href).href;
const ASSETS=[
  new URL('index.html',ROOT).href,
  'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
  'https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js',
  'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js',
  'https://proyectlya.github.io/TERRITORIO-SEGURO/plano-2d-limpio-mejorado.png?v=20261017b'
];
async function cacheAssets(){
  const cache=await caches.open(CACHE);
  const results=await Promise.all(ASSETS.map(async url=>{
    try{
      const request=new Request(url,{mode:new URL(url).origin===self.location.origin?'same-origin':'no-cors',cache:'reload'});
      const response=await fetch(request);
      if(!response.ok&&response.type!=='opaque')return false;
      await cache.put(url,response);
      return true;
    }catch(e){return false;}
  }));
  return results.every(Boolean);
}
self.addEventListener('install',event=>{
  event.waitUntil(cacheAssets().then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith('territorio-seguro-')&&key!==CACHE)await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('message',event=>{
  if(event.data?.type!=='CACHE_ASSETS')return;
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    let complete=true;
    for(const url of ASSETS)if(!await cache.match(url)){complete=false;break;}
    if(!complete)complete=await cacheAssets();
    event.source?.postMessage({type:'OFFLINE_READY',complete});
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(request.mode==='navigate'&&url.origin===self.location.origin&&url.href.startsWith(ROOT)){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      try{
        const response=await fetch(request);
        if(response.ok)await cache.put(new URL('index.html',ROOT).href,response.clone());
        return response;
      }catch(e){
        return await cache.match(new URL('index.html',ROOT).href)||Response.error();
      }
    })());
    return;
  }
  if(ASSETS.includes(request.url)){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      const saved=await cache.match(request.url);
      if(saved)return saved;
      const response=await fetch(request);
      if(response.ok||response.type==='opaque')await cache.put(request.url,response.clone());
      return response;
    })());
  }
});
