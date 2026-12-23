const version='4168bb0da2088e',shellName='baozi-echo-shell-'+version,base=self.registration.scope;
const local=p=>new URL(p,base).href;
const root=local('./'),single=local('./Baozi-Play.html');
async function getShell(c,key,initial=false){
 const r=await fetch(key,{cache:initial?'force-cache':'no-cache'});
 if(!r.ok||r.redirected||!(await r.clone().text()).includes('<!-- Baozi-complete -->'))throw Error('invalid page');
 try{await c.put(key,r.clone())}catch{}
 return r
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(shellName);
 await getShell(c,root,true);
 await self.skipWaiting()
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const names=await caches.keys(),next=await caches.open(shellName);
 for(const key of names.filter(x=>x.startsWith('baozi-echo-shell-')&&x!==shellName)){
   const old=await caches.open(key);
   const backup=await old.match(single);
   if(backup&&!await next.match(single))await next.put(single,backup);
   await caches.delete(key)
 }
 await self.clients.claim()
})()));
self.addEventListener('message',e=>{
 if(e.data==='baozi-save-play')e.waitUntil((async()=>{
  const c=await caches.open(shellName);
  if(!await c.match(single))await getShell(c,single,true).catch(()=>{})
 })())
});
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url);
 if(!req.url.startsWith(root)||req.method!=='GET')return;
 const key=req.url.slice(root.length).split('?')[0];
 if(req.mode==='navigate'&&key==='Baozi-Play.html'){
   const network=fetch(req);
   e.waitUntil(network.then(async r=>{
     if(!r.ok||r.redirected)return;
     const copy=r.clone(),test=copy.clone();
     if((await test.text()).includes('<!-- Baozi-complete -->'))await (await caches.open(shellName)).put(single,copy)
   }).catch(()=>{}));
   e.respondWith((async()=>{
     const c=await caches.open(shellName),saved=await c.match(single);
     if(!saved||url.searchParams.has('repair'))return network.catch(async()=>saved||await c.match(root)||Response.error());
     return Promise.race([network.then(r=>r.ok?r:saved).catch(()=>saved),new Promise(ok=>setTimeout(()=>ok(saved),1400))])
   })());return
 }
 if(req.mode==='navigate'&&(key===''||key==='index.html')){
   const c=caches.open(shellName),net=c.then(store=>getShell(store,root));
   e.waitUntil(net.then(()=>{},()=>{}));
   e.respondWith((async()=>{
     const cache=await c, saved=await cache.match(root),direct=await cache.match(single);
     if(!saved)return net.catch(()=>direct||Response.error());
     if(url.searchParams.has('repair'))return net.catch(()=>direct||saved);
     return Promise.race([net.catch(()=>direct||saved),new Promise(ok=>setTimeout(()=>ok(saved),1600))])
   })());return
 }
 if(!/^(icon\.png|game\.webmanifest|loft\.webp|pair\.js|rack\.js|Baozi-compat\.js|lib\/haptic\.js|vision\/[a-z_\-]+\.js)$/.test(key))return;
 e.respondWith((async()=>{
    const c=await caches.open(shellName),old=await c.match(req);
    if(old)return old;
    const response=await fetch(req);
    if(response.ok&&!response.redirected)try{await c.put(req,response.clone())}catch{}
    return response
 })())
});