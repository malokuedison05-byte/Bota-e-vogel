const C="bota-v8";
const API="https://api.github.com/repos/malokuedison05-byte/Bota-e-vogel/contents/";
const BASE=["./","index.html","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png"];
const fresh=u=>new Request(u,{cache:"reload"});

self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil((async()=>{
  const c=await caches.open(C);
  await c.addAll(BASE.map(fresh));
  // ruaj videot dhe zërat për përdorim offline
  try{
    const r=await fetch(API);
    if(!r.ok)return;
    await c.put(API,r.clone());
    const files=(await r.json()).map(f=>f.name).filter(n=>/\.(mp4|mov|m4v|m4a|mp3)$/i.test(n));
    await Promise.allSettled(files.map(n=>c.add(fresh(encodeURIComponent(n)))));
  }catch(x){}
})())});

self.addEventListener("activate",e=>e.waitUntil(caches.keys()
  .then(k=>Promise.all(k.filter(n=>n!==C).map(n=>caches.delete(n))))
  .then(()=>self.clients.claim())));

async function saveMedia(r){
  const c=await caches.open(C);
  const files=(await r.json()).map(f=>f.name).filter(n=>/\.(mp4|mov|m4v|m4a|mp3)$/i.test(n));
  await Promise.allSettled(files.map(async n=>{
    const u=encodeURIComponent(n);
    if(!await c.match(u,{ignoreVary:true}))await c.add(fresh(u));
  }));
}

// Safari i kërkon videot pjesë-pjesë (Range)
async function part(req,res){
  const m=/bytes=(\d*)-(\d*)/.exec(req.headers.get("range"));
  if(!m)return res;
  const b=await res.blob();
  let start=m[1]?+m[1]:Math.max(0,b.size-+m[2]);
  let end=m[1]&&m[2]?Math.min(+m[2],b.size-1):b.size-1;
  return new Response(b.slice(start,end+1),{status:206,headers:{
    "Content-Type":res.headers.get("Content-Type")||"video/mp4",
    "Content-Range":`bytes ${start}-${end}/${b.size}`,
    "Content-Length":String(end-start+1),
    "Accept-Ranges":"bytes"}});
}

self.addEventListener("fetch",e=>{
  const req=e.request,u=new URL(req.url);
  if(req.method!=="GET"||(u.origin!==location.origin&&req.url!==API))return;
  if(/\.(mp4|mov|m4v|m4a|mp3)$/i.test(u.pathname)){
    e.respondWith(caches.match(req.url,{ignoreVary:true}).then(hit=>
      hit?(req.headers.has("range")?part(req,hit):hit):fetch(req)));
    return;
  }
  e.respondWith(fetch(req,{cache:"no-cache"}).then(r=>{
    if(r.ok){const x=r.clone();caches.open(C).then(c=>c.put(req,x))}
    if(r.ok&&req.url===API)e.waitUntil(saveMedia(r.clone()));
    return r;
  }).catch(()=>caches.match(req,{ignoreVary:true})));
});
