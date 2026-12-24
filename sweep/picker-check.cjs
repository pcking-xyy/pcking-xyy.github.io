const assert=require("node:assert/strict");
const run=require("./engine");
const {raster,sample}=require("./world");
const {readFileSync}=require("node:fs");
const centreMap=new Function("raster",readFileSync(__dirname+"/picker.js","utf8")+";return centreMap")(raster);
const catalog=new Function(readFileSync(__dirname+"/catalog.js","utf8")+";return catalog")();
for(const unit of [.12,.09]){
  const cells=x=>Math.round(x/unit);
  const W=cells(7.2),H=cells(5.4),x=W/2,y=cells(2.16),d=cells(.36);
  const a=[{x,y:0,w:d,h:y,k:"墙体"},{x,y:y+d,w:d,h:H-y-d,k:"墙体"},
    {x:cells(1.8)-1,y:y-1,w:3,h:3,k:"充电座"}];
  for(const diameter of [30,32.5,35.3,37]){
    const g=centreMap({W,H,a,unit},{diameter,height:8});
    assert.equal(g.reach[cells(2.7)*W+cells(5.4)],Number(diameter<36));
    const plan={W,H,a,unit,diameter,height:8};
    const clean=centreMap(plan,plan,true);
    assert.equal(clean.area,g.grid.total*unit**2);
    for(const id of [0,3,4,5]){
      const result=run(plan,id,id?g.grid.wall.map(x=>x+1):null);
      assert.equal(result.frames.some(([p])=>p%W>W*.65),diameter<36);
      assert(result.home);
      assert(result.frames.every(([p])=>g.grid.reach[p]));
    }
  }
}
for(let i=0;i<6;i++){
  let last=Infinity;
  for(const diameter of [...new Set(catalog.map(o=>o.diameter))].sort((a,b)=>a-b)){
    const g=centreMap(sample(i),{diameter,height:8});
    assert(g.area>0&&g.area<=last);
    last=g.area;
  }
}
console.log("Passage and sample comparisons passed");
