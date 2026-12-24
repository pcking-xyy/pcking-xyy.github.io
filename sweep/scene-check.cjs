const assert=require("node:assert/strict");
const {makeScene}=require("./scenes");
const {sample,raster}=require("./world");
const run=require("./engine");
const m=sample(),grid=raster(m);
let count=0;
for(let type=1;type<=5;type++){
  for(let level=1;level<=3;level++){
    const settings={type,level,seed:42};
    const script=makeScene(m,grid,settings);
    assert.deepEqual(script,makeScene(m,grid,settings));
    assert.equal(new Set(script.map(e=>e.k)).size,[0,3,6,10][level]);
    for(let id=0;id<6;id++){
      const seed=id<3?null:grid.wall.map(v=>v+1);
      const r=run(m,id,seed,null,script);
      assert.ok(r.log.length && r.frames.length<15000);
      assert.ok(r.discoveries<=[0,3,6,10][level]);
      let i=0;
      for(const [p,t,area] of r.frames){
        while(r.timeline[i]?.end<=t)i++;
        const obj=r.timeline[i];
        if(obj && t>=obj.start)assert.ok(!grid.offset.some(d=>obj.cells.includes(p+d)));
        assert.ok(area<=r.total);
      }
      assert.deepEqual(script,makeScene(m,grid,settings));
      count++;
    }
  }
}
const empty={...m,a:[]};
for(const type of [4,5])assert.throws(()=>makeScene(empty,raster(empty),{type,level:1,seed:42}),/门洞|椅子/);
console.log(count,"scene runs passed");
