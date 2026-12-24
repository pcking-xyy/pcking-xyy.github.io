const fs=require("node:fs"),assert=require("node:assert/strict");
const check=new Function("assert","num",["world.js","scenes.js","placement.js"].map(file=>fs.readFileSync(file,"utf8")).join(String.fromCharCode(10))+ `
for(let n=0;n<6;n++){
  m=sample(n);g=raster(m);
  for(const type of [...clutterTypes,"混合"]){
    for(const mode of [1,2]){
      placement={mode,type,region:{x:30,y:20,w:30,h:30},quantity:20,density:10,byArea:mode===2};
      scatterItems();
      const mask=placementMask(m,g);
      assert(placement.preview.length>0);
      for(const o of placement.preview){
        assert(fitsPlacement(o,mask,placementRegion()));
        mask.mark(o.x,o.y,o.w,o.h);
      }
      const trial=raster({...m,a:m.a.concat(placement.preview)});
      assert(trial.total>0);
      for(const o of placement.preview)assert(o.k==="椅子"?feet(o).every(([x,y])=>trial.wall[y*m.W+x]):trial.wall[(o.y+(o.h>>1))*m.W+o.x+(o.w>>1)]);
    }
  }
}
placement.region={x:0,y:0,w:1,h:1};
scatterItems();assert.equal(placement.preview.length,0);
console.log("108 placement scenarios plus blocked region passed");
var m,g;
`);
check(assert,x=>x.toFixed(1));
