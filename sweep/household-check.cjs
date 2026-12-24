const assert=require("node:assert/strict");
const {homeIndex,priorities}=require("./household");
const score=(weights,seconds=600,home=true,coverage=90)=>homeIndex(
  {seconds,home},[coverage,50,60,70,home?100:0,80],weights,90,10,true
);
for(const [,w] of priorities){
  assert.equal(w.reduce((a,b)=>a+b),100);
  assert.ok(score(w).ok);
  assert.deepEqual(score(w,600.01,false,89.999).fail,["覆盖不足","超时","未返航"]);
  assert.equal(score(w).pts,score(w.map(x=>x*2)).pts);
}
assert.equal(score([0,0,0,0,0,0]).ok,false);
assert.equal(score([0,0,0,0,0,1]).pts,80);
assert.equal(score(priorities[0][1]).pts,75.5);
console.log("Household score and constraints passed");
