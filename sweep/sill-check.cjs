const assert=require("node:assert/strict");
const {sample,item,raster}=require("./world");
const {doorGaps}=require("./scenes");
const run=require("./engine");
const plan=sample(),gap=doorGaps(plan)[0].cells,p=gap[0],W=plan.W;
const sill=item("门槛",p%W,Math.floor(p/W),gap[1]-p===1?gap.length:1,gap[1]-p===W?gap.length:1);
const original=raster(plan);
plan.a.push(sill);
sill.rise=3;
for(const climb of [2,2.9,3,3.1]){
  const m={...plan,climb},g=raster(m);
  assert.equal(g.wall[p],Number(climb<3));
  if(climb>=3)assert.deepEqual(g.target,original.target);
  else assert(g.total<original.total);
  for(const id of [0,3,4,5]){
    const r=run(m,id,id===0?null:g.wall.map(v=>v+1));
    assert(r.home&&r.frames.every(([v])=>g.reach[v]));
    assert.equal(r.frames.some(([v])=>gap.includes(v)),climb>=3);
  }
}
console.log("Threshold, route and dock checks passed");
