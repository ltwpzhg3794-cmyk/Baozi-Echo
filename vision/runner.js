
const echoParts=[{"cx87-0.bin":430080,"cx87-1.bin":430080,"cx87-2.bin":430080,"cx87-3.bin":430080,"cx87-4.bin":430080,"cx87-5.bin":430080,"cx87-6.bin":319124},{"px87-0.bin":430080,"px87-1.bin":430080,"px87-2.bin":430080,"px87-3.bin":430080,"px87-4.bin":430080,"px87-5.bin":430080,"px87-6.bin":430080,"px87-7.bin":430080,"px87-8.bin":430080,"px87-9.bin":430080,"px87-10.bin":430080,"px87-11.bin":430080,"px87-12.bin":430080,"px87-13.bin":186706}];
const extraParts={"nx87-0.bin": 430080, "nx87-1.bin": 430080, "nx87-2.bin": 430080, "nx87-3.bin": 430080, "nx87-4.bin": 430080, "nx87-5.bin": 430080, "nx87-6.bin": 327288};
const echoCacheName='echo-model-v2-59929e1d1ee9';
async function preparePart(dir,name){
 const absolute=dir+'/'+name, expected=echoParts[0][name]||echoParts[1][name]||extraParts[name];
 let store;
 try{store=await caches.open(echoCacheName);const cached=await store.match(absolute);if(cached){const part=new Uint8Array(await cached.arrayBuffer());if(part.length===expected)return part;await store.delete(absolute)}}catch{}
 for(let i=0;i<3;i++){
   const ctrl=new AbortController(),id=setTimeout(()=>ctrl.abort(),24000+i*12000);
   try{
    const r=await fetch(absolute,{signal:ctrl.signal,cache:i?'reload':'default'});
    if(!r.ok)throw Error('fragment error');
    const buf=new Uint8Array(await r.arrayBuffer());
    if(buf.length!==expected)throw Error('incomplete');
    if(store)try{await store.put(absolute,new Response(buf))}catch{}
    return buf
   }catch(e){if(i===2||!navigator.onLine)throw e;await new Promise(r=>setTimeout(r,500+i*800))}
   finally{clearTimeout(id)}
 }
}
async function collectParts(dir,group){
 const files=Object.keys(group===2?extraParts:echoParts[group]);
 const bufs=[];let cursor=0;
 async function load(){while(cursor<files.length){let i=cursor++;bufs[i]=await preparePart(dir,files[i])}}
 await Promise.all([load(),load(),load(),load()]);
 return new Blob(bufs)
}
// Shared initialization for a dedicated worker and a low-rate Safari fallback.
async function garmentDetector(api,dir){
  const files = await api.FilesetResolver.forVisionTasks(dir);

  if(typeof DecompressionStream!=='undefined'){
   const packed=await collectParts(dir,files.wasmBinaryPath.endsWith('nosimd_internal.wasm')?2:0);
   const binary=await new Response(packed.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   files.wasmBinaryPath=URL.createObjectURL(new Blob([binary],{type:'application/wasm'}))
  }
  const weights=new Uint8Array(await (await collectParts(dir,1)).arrayBuffer());
  const model = await api.PoseLandmarker.createFromOptions(files,{
    baseOptions: {modelAssetBuffer:weights,delegate:'CPU'},
    runningMode:'VIDEO',numPoses:2,minPoseDetectionConfidence:.42,
    minPosePresenceConfidence:.42,minTrackingConfidence:.46
  });
  if(files.wasmBinaryPath.startsWith('blob:'))URL.revokeObjectURL(files.wasmBinaryPath);
  return {
    close:()=>model.close(),
    read(frame,ts){
      const result=model.detectForVideo(frame,ts);
      // Retain only shoulder and hip geometry for the clothing layer.
      return result.landmarks.map(pts=>[11,12,23,24].map(i=>{
        const p=pts[i];return [p.x,p.y,p.z,p.visibility??1]
      }))
    }
  }
}
