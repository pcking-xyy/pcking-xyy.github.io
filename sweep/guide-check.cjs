const assert=require("node:assert/strict");
const fs=require("node:fs");
const {sample,raster}=require("./world");
const run=require("./engine");
const read=file=>fs.readFileSync(file,"utf8");
const catalog=new Function(read("catalog.js")+";return catalog")();
const priority=new Function(read("world.js")+read("guide.js")+";return priorityList")();
const plan=sample(),bed=plan.a.findIndex(o=>o.k==="床");
const top=priority(plan,.5,catalog)[0];
assert.equal(top.i,bed);
assert.equal(top.n,6);
const test=(models,guide)=>{
  let result;
  const worker=new Function("importScripts","postMessage","raster","run","let onmessage;"+read("match-worker.js")+";return onmessage;")(
    ()=>{},r=>{if(r.error)throw Error(r.error);if(r.rows)result=r;},raster,run);
  worker({data:{plan,settings:{type:0},models,guide}});
  return result.rows;
};
const guide={required:[bed],error:.5};
const rows=test(catalog,guide);
assert.equal(rows.length,catalog.length*6);
assert.ok(rows.some(r=>!r.entered && r.bounds[1].entered));
assert.ok(rows.some(r=>r.entered && r.bounds.every(t=>t.entered)));
plan.a[bed].gap=10.3;
plan.a[bed].measured=true;
const fixed=test(catalog.filter(o=>o.name==="小米 S20"),guide);
assert.ok(fixed.some(r=>r.entered&&r.bounds.every(t=>t.entered)));
assert.ok(test(catalog.slice(0,1),null).every(r=>!r.bounds));
console.log("Priority, three scenarios, fixed measurements and baseline passed");
