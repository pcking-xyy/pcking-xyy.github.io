importScripts("engine.js");
onmessage=({data:plan})=>{
  try {
    const union=new Uint8Array(plan.W*plan.H);
    const grids=[30,35,40].map(diameter=>{
      const grid=raster({...plan,diameter});
      grid.target.forEach((value,i)=>union[i]|=value);
      return {diameter,grid};
    });
    const common=union.reduce((s,v)=>s+v,0);
    if(!common)throw Error("三个尺寸都无法从充电座出发，请先移动充电座。");
    const rows=[];
    for(const {diameter,grid} of grids){
      const seed=grid.wall.map(x=>x+1);
      for(const range of [0.8,1.45,2.5]){
        for(let id=0;id<6;id++){
          const row={diameter,range,id,total:grid.total};
          if(grid.total){
            const r=run({...plan,diameter,range},id,id<3?null:seed);
            const [,seconds,area,hits,energy]=r.frames.at(-1);
            Object.assign(row,{seconds,area,hits,energy,home:r.home,limit:r.limit,reason:r.reason});
          }
          rows.push(row);
          postMessage({count:rows.length,diameter,range,id});
        }
      }
    }
    postMessage({common,rows});
  }catch(error){postMessage({error:error.message});}
};
