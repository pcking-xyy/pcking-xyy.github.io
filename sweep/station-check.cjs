const {raster,sample,exteriorCells}=require("./world");
const {doorGaps}=require("./scenes"),assert=require("node:assert/strict");
const {stationSites}=new Function("raster","exteriorCells","doorGaps",require("fs").readFileSync(__dirname+"/station.js","utf8")+";return {stationSites}")(raster,exteriorCells,doorGaps);
const diagnose=require("./diagnose");
for(let i=0;i<6;i++){
 const plan=sample(i),grid=raster(plan),s=stationSites(plan,{width:45,depth:45,front:100});
 console.log(i,s.chosen.length,s.current.toFixed(2),s.chosen[0]?.distance.toFixed(2));
 assert(s.chosen.length);
 for(const o of s.chosen){
   const trial=raster({...plan,a:plan.a.map(v=>v.k==="充电座"?{...v,x:o.p%grid.W-1,y:Math.floor(o.p/grid.W)-1}:v)});
   assert.equal(trial.dock,o.p);
   assert.deepEqual(trial.target,grid.target);
   for(const rect of [o.base,o.entry])for(const item of plan.a){
     if(item.k==="充电座")continue;
     assert(rect.x>=item.x+item.w||rect.y>=item.y+item.h||item.x>=rect.x+rect.w||item.y>=rect.y+rect.h);
   }
 }
 assert.equal(stationSites(plan,{width:500,depth:500,front:500}).chosen.length,0);
 assert(diagnose(plan,false,[],25).moves.every(v=>v.step*plan.unit<=.25));
}
