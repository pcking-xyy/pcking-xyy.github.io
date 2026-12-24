const {raster,sample,feet,clearance}=require("./world.js");
const run=require("./engine.js");
const assert=require("node:assert/strict");
const m=sample(),bed=m.a.find(o=>o.k==="床");
const mid=(bed.y+7)*m.W+bed.x+7;
for(const [height,margin,open] of [[9.5,.5,true],[9.6,.5,false],[10,0,true],[8,2.1,false]]){
  Object.assign(m,{height,margin});
  const g=raster(m);
  assert.equal(clearance(bed,m)>=0,open);
  assert.equal(!!g.reach[mid],open);
  for(const [x,y] of feet(bed))assert(g.wall[y*m.W+x]);
  for(const id of [0,3]){
    const r=run(m,id,id?g.wall.map(x=>x+1):null);
    assert(r.frames.every(([v])=>g.valid[v]&&g.reach[v]));
  }
}
m.height=8;m.margin=.5;
bed.under=false;
assert(!raster(m).valid[mid]);
bed.under=true;
bed.inset=2;
for(const [x,y] of feet(bed))assert(raster(m).wall[y*m.W+x]);
console.log("Height boundary, feet, closed base and path checks passed");
