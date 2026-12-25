const assert=require("node:assert/strict");
const read=require("node:fs").readFileSync;
const missedFloor=new Function(read(__dirname+"/health.js","utf8")+";return missedFloor;")();
const grid={target:Uint8Array.of(0,1,1,1,0),brush:[-1,0,1]};
const interrupted=[2,0,0,0,0,0,0,null,null,[3]];
assert.deepEqual(missedFloor(grid,[interrupted,[2,1,0,0,0,1]]),[3]);
assert.deepEqual(missedFloor(grid,[interrupted,[2,1,0,0,0,0]]),[]);
const {sample,raster,boxCells}=require("./world"),run=require("./engine");
for(const m of [sample(0),sample(3),sample(5)]){
 const g=raster(m),box={start:0,end:30,cells:boxCells(g,g.dock+8)};
 for(let id=0;id<6;id++){
   const r=run(m,id,id<3?null:g.wall.map(v=>v+1),box);
   assert.equal(missedFloor(g,r.frames).length,g.total-r.frames.at(-1)[2]);
 }
}
console.log("Missed-floor cells match all 18 route totals");
