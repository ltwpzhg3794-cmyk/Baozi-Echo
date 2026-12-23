'use strict';
self.exports={};
importScripts('./vision_bundle.js','./runner.js');
let detector;
garmentDetector(self.exports,new URL('.',self.location.href).href.slice(0,-1)).then(d=>{
  detector=d;postMessage({ready:true})
}).catch(e=>postMessage({error:String(e)}));
onmessage=({data:{frame,ts}})=>{
  try{postMessage({rows:detector.read(frame,ts),ts})}
  catch(e){postMessage({error:String(e)})}
  finally{frame.close()}
}
