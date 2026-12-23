const version='2a74a806e9ec82',shellName='baozi-echo-shell-'+version,base=self.registration.scope;
const local=p=>new URL(p,base).href;
const root=local('./');
async function getShell(c){
 const r=await fetch(root,{cache:'no-cache'});
 if(!r.ok||r.redirected||!(await r.clone().text()).includes('<!-- Baozi-complete -->'))throw Error('invalid page');
 try{await c.put(root,r.clone())}catch{}
 return r
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(shellName);
 await getShell(c);
 await Promise.allSettled(['icon.png','game.webmanifest'].map(x=>c.add(local(x))));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim();
 const names=await caches.keys();
 await Promise.all(names.filter(x=>x.startsWith('baozi-echo-shell-')&&x!==shellName).map(x=>caches.delete(x)))
})()));
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url);
 if(!req.url.startsWith(root)||req.method!=='GET')return;
 const key=req.url.slice(root.length).split('?')[0];
 if(req.mode==='navigate'&&(key===''||key==='index.html')){
   const c=caches.open(shellName),net=c.then(getShell);
   e.waitUntil(net.then(()=>{},()=>{}));
   e.respondWith((async()=>{
     const saved=await (await c).match(root);
     if(!saved)return net;
     if(url.searchParams.has('repair'))return net.catch(()=>saved);
     return Promise.race([net.catch(()=>saved),new Promise(ok=>setTimeout(()=>ok(saved),1500))])
   })());return
 }
 if(!/^(icon\.png|game\.webmanifest|loft\.webp|pair\.js|lib\/haptic\.js|vision\/[a-z_\-]+\.js)$/.test(key))return;
 e.respondWith((async()=>{
    const c=await caches.open(shellName),old=await c.match(req);
    if(old)return old;
    const response=await fetch(req);
    if(response.ok&&!response.redirected)try{await c.put(req,response.clone())}catch{}
    return response
 })())
});