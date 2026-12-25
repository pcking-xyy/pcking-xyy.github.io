const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const ctx=vm.createContext({importScripts:(...files)=>files.forEach(f=>vm.runInContext(fs.readFileSync(f.split("?")[0],"utf8"),ctx))});
ctx.importScripts("week-worker.js");
const {sample}=require("./world");
const c={wake:420,bed:1380,leave:540,home:1080,nap:780,endNap:840,rest:true,pet:true,activity:2,rate:1,charge:180,id:5,time:780,days:[0,2,4],seed:42,priority:"balance"};
const results=ctx.weekTrial(sample(),c,()=>{});
for(const result of results){
  console.log(result.title,result.trips,result.missed,result.avg,result.removal);
  let ready=0,left=0;
  result.daysLog.forEach((d,i)=>{
    assert(Math.abs(left-d.before)<1e-5);
    assert(Math.abs(d.before+d.added-d.removed-d.left)<1e-4);
    left=d.left;
    for(const t of d.log)if(t.start!=null){
      assert(i*1440+t.start>=ready);
      assert(t.start>=c.wake&&t.end<=c.bed&&(t.end<=c.nap||t.start>=c.endNap));
      ready=i*1440+t.ready;
    }
  });
}
assert.equal(results.find(x=>x.title==="我的安排").daysLog[0].log[0].start,840);
console.log("Seven-day carryover, mass balance, sleep, charging and nap passed");
// Simulate a failed return without turning replanning into a human intervention.
ctx.run=(plan,id)=>({home:false,frames:[[0,60,0,0,1,1]],reason:"test",waiting:12,replans:3});
for(const rescue of [false,true]){
 const plan=ctx.weekTrial(sample(),{...c,pet:false,activity:0,rescue,time:650},()=>{}).find(v=>v.title==="我的安排");
 assert.equal(plan.assists,rescue?3:1);
 assert.equal(plan.replans,plan.assists*3);
 assert.equal(plan.missed,rescue?0:2);
 assert.equal(plan.daysLog.filter(d=>d.recovered).length,rescue?3:0);
}
console.log("Failed returns, next morning recovery and no double counting passed");

// A return for charging without time for a second trip is not a finished task.
ctx.run=()=>({home:true,frames:[[0,60,0,0,1,1,0,null,null,null,"预留返航时间或电量"]],reason:"test"});
const atBed=ctx.weekTrial(sample(),{...c,time:1319,activity:0,pet:false},()=>{}).find(v=>v.title==="我的安排");
assert.equal(atBed.unfinished,3);
assert.equal(atBed.missed+atBed.assists,0);
console.log("Unfinished returns distinguished from missed and assisted trips");
