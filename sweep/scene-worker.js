importScripts("engine.js?v=space35","scenes.js?v=life1");
onmessage=({data:{m,ids,seed,settings,script:provided}})=>{
  try{
    const script=provided??makeScene(m,raster(m),settings);
    for(const id of ids){
      const control=run(m,id,seed);
      const r=run(m,id,seed,null,script);
      const f=control.frames.at(-1);
      r.baseline={duration:f[1],area:f[2],distance:f[6]*m.unit};
      r.settings=settings;
      postMessage(r);
    }
    postMessage("done");
  }catch(e){postMessage({error:e.message});}
};
