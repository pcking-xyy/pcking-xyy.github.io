importScripts("engine.js?v=space35","scenes.js?v=life1");
onmessage=({data:{plan,settings,models,guide}})=>{
  try {
    const script=settings.type?makeScene(plan,raster(plan),settings):null;
    const underneath=new Uint8Array(plan.W*plan.H);
    const union=new Uint8Array(plan.W*plan.H);
    const sizes=models||[30,35,40].flatMap(diameter=>[8,9.5,11].map(height=>({diameter,height})));
    const offsets=guide?[0,-guide.error,guide.error]:[0];
    const grids=offsets.flatMap(delta=>{
      const house=delta?{...plan,a:plan.a.map(o=>o.under&&!o.measured?
        {...o,gap:Math.max(0,(o.gap??gaps[o.k])+delta)}:o)}:plan;
      return sizes.map(({diameter,height,model})=>{
        const grid=raster({...house,diameter,height});
        grid.target.forEach((value,i)=>{union[i]|=value;underneath[i]|=value&&grid.beneath[i];});
        return {diameter,height,model,grid,house};
      });
    });
    const common=union.reduce((s,v)=>s+v,0);
    if(!common)throw Error("所选机身都无法从充电座出发，请先移动充电座。");
    const rows=[];
    const cache=new Map();
    for(const {diameter,height,model,grid,house} of grids){
      const geometry=diameter+"-"+grid.wall.join("");
      const seed=grid.wall.map(x=>x+1);
      for(const range of models?[1.45]:[0.8,1.45,2.5]){
        for(let id=0;id<6;id++){
          const row={model,diameter,height,range,id,total:grid.total};
          if(grid.total){
            const key=geometry+"-"+range+"-"+id;
            if(!cache.has(key)){
            const r=run({...house,diameter,height,range},id,id<3?null:seed,null,script);
            const swept=new Uint8Array(grid.N);
            for(const [p,,,,,back,,,,skip] of r.frames)if(!back)
              for(const d of grid.brush)if(!grid.wall[p+d]&&!skip?.includes(p+d))swept[p+d]=1;
            const [,seconds,area,hits,energy]=r.frames.at(-1);
            const entered=(!guide || guide.required.every(i=>{
              const o=house.a[i];
              return r.frames.some(([p,,,,,back])=>!back && p%grid.W>=o.x && p%grid.W<o.x+o.w &&
                Math.floor(p/grid.W)>=o.y && Math.floor(p/grid.W)<o.y+o.h);
            }));
            cache.set(key,{entered,seconds,area,hits,energy,home:r.home,limit:r.limit,reason:r.reason,swept});
            }
            const {swept,...stats}=cache.get(key);
            Object.assign(row,stats,{below:swept.reduce((n,v,i)=>n+v*grid.beneath[i],0)});
          }
          rows.push(row);
          postMessage({count:rows.length,diameter,height,range,id});
        }
      }
    }
    const count=rows.length/offsets.length;
    const base=rows.slice(0,count);
    if(guide)base.forEach((row,i)=>row.bounds=[rows[i+count],rows[i+2*count]]);
    postMessage({real:!!models,common,rows:base,guide,script,settings,under:underneath.reduce((n,x)=>n+x,0)});
  }catch(error){postMessage({error:error.message});}
};
