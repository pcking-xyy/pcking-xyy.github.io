const {sample,raster}=require("./world");
const run=require("./engine");
const assert=require("node:assert/strict");
const m=sample(),g=raster(m),seed=g.wall.map(x=>x+1);
const dust=Array.from(g.target,(v,p)=>v?(p%50<4?3:1):0);
m.dust=dust.slice();
const classic=run(m,3,seed);
const routes=[6,7,8].map(id=>run(m,id,seed));
for(const r of routes){
  assert(r.home);
  assert(r.frames.at(-1)[2]/g.total>.85);
  assert(r.frames.every(([p])=>g.valid[p]));
}
assert.equal(new Set(routes.map(r=>JSON.stringify(r.frames.map(f=>f[0])))).size,3);
assert.deepEqual(m.dust,dust);
assert(routes[1].frames.some(f=>f[7]?.includes("复扫")));
m.dust.fill(0);
m.dust[g.dock]=3;
const isolate=run(m,7,seed);
assert(isolate.frames.some(f=>f[7]?.includes("准备复扫")));
assert(isolate.home);
assert.deepEqual(run(m,3,seed).frames,classic.frames);
for(const r of routes){
  const other=run(m,r.id,seed);
  assert.notDeepEqual(r.frames.slice(0,50).map(f=>f[0]),other.frames.slice(0,50).map(f=>f[0]));
}
console.log("Three dust-sensitive paths, isolated resweep, return, geometry and classic controls passed");
