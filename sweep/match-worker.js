importScripts("engine.js?v=h21");
onmessage=({data:plan})=>{
  try {
    const union=new Uint8Array(plan.W*plan.H);
    const grids=[30,35,40].flatMap(diameter=>[8,9.5,11].map(height=>{
      const grid=raster({...plan,diameter,height});
      grid.target.forEach((value,i)=>union[i]|=value);
      return {diameter,height,grid};
    }));
    const common=union.reduce((s,v)=>s+v,0);
    if(!common)throw Error("三个尺寸都无法从充电座出发，请先移动充电座。");
    const rows=[];
    const cache=new Map();
    for(const {diameter,height,grid} of grids){
      const geometry=diameter+"-"+grid.wall.join("");
      const seed=grid.wall.map(x=>x+1);
      for(const range of [0.8,1.45,2.5]){
        for(let id=0;id<6;id++){
          const row={diameter,height,range,id,total:grid.total};
          if(grid.total){
            const key=geometry+"-"+range+"-"+id;
            if(!cache.has(key)){
            const r=run({...plan,diameter,height,range},id,id<3?null:seed);
            const swept=new Uint8Array(grid.N);
            for(const [p,,,,,back] of r.frames)if(!back)
              for(const d of grid.brush)if(!grid.wall[p+d])swept[p+d]=1;
            const [,seconds,area,hits,energy]=r.frames.at(-1);
            cache.set(key,{seconds,area,hits,energy,home:r.home,limit:r.limit,reason:r.reason,swept});
            }
            const {swept,...stats}=cache.get(key);
            Object.assign(row,stats,{below:swept.reduce((n,v,i)=>n+v*grid.beneath[i],0)});
          }
          rows.push(row);
          postMessage({count:rows.length,diameter,height,range,id});
        }
      }
    }
    postMessage({common,rows});
  }catch(error){postMessage({error:error.message});}
};
