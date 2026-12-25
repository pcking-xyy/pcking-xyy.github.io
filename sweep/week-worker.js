importScripts("engine.js?v=life36","scenes.js?v=life1");

// All times in the scheduler are local minutes from Monday midnight.
function weekTrial(m,c,progress){
  const g=raster(m),seed=g.wall.map(x=>x+1),outside=exteriorCells(m);
  if(!g.total||outside[g.dock])throw Error("请检查外墙与充电座位置。");
  const {wake,bed,leave,home,nap,endNap,pet,activity,rate,charge,id}=c;
  const week=7*1440,minutes=Array.from({length:1440},(_,i)=>i);
  const allowed=minutes.filter(t=>t>=wake&&t+61<=bed&&(!c.rest||t+61<=nap||t>=endNap));
  if(!allowed.length)throw Error("没有连续 61 分钟的可用时段，请调整作息。");
  const available=t=>allowed.find(x=>x>=t);
  const away=(d,t)=>!c.atHome&&d<5&&t>=leave&&t<home;
  const overlap=(a,b,l,h)=>Math.max(0,Math.min(b,h)-Math.max(a,l));
  const work=available(c.atHome?wake+90:leave+10)??allowed[0];
  const late=available(Math.max(c.rest?endNap:wake,bed-150))??allowed.at(-1);
  const plans=[{title:"我的安排",days:c.days,times:[c.time]},
    {title:"隔日清扫",days:[0,2,4,6],times:[work]},
    {title:"每天早班",days:[0,1,2,3,4,5,6],times:[work]},
    {title:"每天晚班",days:[0,1,2,3,4,5,6],times:[late]}];
  if(late-work>=61)plans.push({title:"每天两次",days:plans[2].days,times:[work,late]});
  const floor=[],meal=[],furniture=m.a.filter(o=>o.k==="餐桌"||o.k==="橱柜");
  for(let v=0;v<g.N;v++)if(!outside[v]&&!g.wall[v]){
    floor.push(v);
    const x=v%g.W,y=Math.floor(v/g.W),r=.55/g.unit;
    if(furniture.some(o=>x>=o.x-r&&x<o.x+o.w+r&&y>=o.y-r&&y<o.y+o.h+r))meal.push(v);
  }
  const dust0=Float64Array.from({length:g.N},(_,i)=>g.wall[i]||outside[i]?0:m.dust?.[i]||0);
  const sum=a=>a.reduce((n,v)=>n+v,0);
  const cache=new Map(),events=new Map();
  function route(day,t,dust,prior){
    const key=day+"-"+t;
    if(!events.has(key)){
      const type=away(day,t)?0:activity;
      const list=[];
      for(const kind of new Set([type,pet?1:0])){
        if(!kind)continue;
        const scene=makeScene(m,g,{type:kind,level:2,seed:day*317+c.seed});
        for(const obj of scene)if(!type||!pet||obj.k%2===(kind===1?0:1))list.push(obj);
      }
      events.set(key,list.length?list.sort((a,b)=>a.start-b.start):null);
    }
    const script=events.get(key),k=script?key:"static";
    const fixed=id<6&&!prior;
    if(fixed&&cache.has(k))return cache.get(k);
    const result=run({...m,dust},id,seed,null,script,prior);
    if(fixed)cache.set(k,result);
    return result;
  }
  function simulate(plan){
    let assists=0,pending=false,replans=0,waiting=0,resumes=0,ready=0,load=0,energy=0,disturb=0,elapsed=0,missed=0,trips=0,failed=false,generated=sum(dust0);
    const dust=dust0.slice(),days=[];
    for(let day=0;day<7;day++){
      const base=day*1440,log=[],before=sum(dust);
      const recovered=pending&&!!c.rescue;
      if(recovered){
        pending=false;
        ready=base+wake+charge;
      }
      let added=0,removed=0,area=0,clock=0,inventory=before;
      const accrue=t=>{area+=(t-clock)*inventory;clock=t;};
      const tasks=plan.days.includes(day)?plan.times.map((time,j)=>({time,deadline:plan.times[j+1]??bed})):[];
      for(const t of [wake,Math.floor((wake+bed)/2),Math.max(wake,bed-240)])
        tasks.push({time:t,deposit:true});
      tasks.sort((a,b)=>a.time-b.time||Number(!!b.deposit)-Number(!!a.deposit));
      // Advance deposits even during a trip, before the next brush pass.
      const deposits=tasks.filter(task=>task.deposit);
      function advance(t){
        while(deposits.length&&deposits[0].time<=t){
          const minute=deposits.shift().time;
          accrue(minute);
          const factor=rate*(pet?1.35:1)*(day>=5?1.2:1)/3;
          for(const p of floor)dust[p]+=factor*(.35+.15*dust0[p]);
          for(const p of meal)dust[p]+=factor*.5;
          const amount=sum(dust)-inventory;
          inventory+=amount;added+=amount;
        }
        accrue(t);
      }
      const queue=tasks.filter(x=>!x.deposit);
      for(const task of queue){
        const start=available(Math.max(task.time,ready-base));
        if(pending||start==null||start+61>task.deadline){
          log.push({wanted:task.time,reason:pending?"上次未返航，需人工处理":"充电或勿扰时段，无法排入"});
          missed++;continue;
        }
        advance(start);
        const r=route(day,start,dust,task.prior),last=r.frames.at(-1);
        const end=start+last[1]/60;
        const previous=new Int32Array(g.N).fill(-2),covered=task.prior||new Uint8Array(g.N);
        const old=removed;
        r.frames.forEach(([v,t,,,,back,,,,skip],j)=>{
          if(back)return;
          advance(start+t/60);
          for(const off of g.brush){
            const p=v+off;
            if(g.wall[p]||skip?.includes(p))continue;
            if(previous[p]!==j-1){
              const take=dust[p]*.8;
              inventory-=take;removed+=take;dust[p]-=take;covered[p]=1;
            }
            previous[p]=j;
          }
        });
        advance(end);
        trips++;elapsed+=end-start;energy+=last[4];
        const present=end-start-(!c.atHome&&day<5?overlap(start,end,leave,home):0);
        disturb+=present;
        ready=base+Math.ceil(end+charge*last[4]/100);
        pending=!r.home;
        if(pending){failed=true;assists++;}
        if(task.prior)resumes++;
        replans+=r.replans||0;waiting+=r.waiting||0;
        const entry={wanted:task.time,start,end,ready:ready-base,removed:removed-old,energy:last[4],
          present,assistance:pending,reason:r.reason,continued:!!task.prior,replans:r.replans||0,waiting:r.waiting,events:r.discoveries||0};
        log.push(entry);
        if(r.home&&last[2]<g.total&&r.frames.some(f=>f[10]?.startsWith("预留"))){
          const resume=available(ready-base);
          if(!task.prior&&resume!=null&&resume+61<=task.deadline){
            const t={time:resume,deadline:task.deadline,prior:covered};
            // Schedule the continuation before the next regular slot.
            queue.splice(queue.indexOf(task)+1,0,t);
          }else entry.unfinished=true;
        }
      }
      advance(1440);load+=area;generated+=added;
      days.push({recovered,before,added,removed,left:sum(dust),map:Float32Array.from(dust),log});
      progress(plans.length*7);
    }
    const dirt=load/week/generated;
    const cost=(c.priority==="clean"?4:c.priority==="quiet" ? .7:2)*dirt+
      (c.priority==="quiet"?2:.6)*disturb/420+.14*energy/700+missed*.25+assists*5;
    const unfinished=days.reduce((n,day)=>n+day.log.filter(t=>t.unfinished).length,0);
    return {...plan,unfinished,assists,pending,replans,waiting,resumes,daysLog:days,missed,energy,elapsed,disturb,trips,failed,cost,avg:load/week,generated,
      removal:100*(1-sum(dust)/generated)};
  }
  // Never recommend a skipped schedule over a feasible one.
  return plans.map(p=>simulate(p)).sort((a,b)=>a.assists-b.assists||a.missed-b.missed||a.unfinished-b.unfinished||a.cost-b.cost);
}
onmessage=({data:{m,c}})=>{
  try{
    let n=0;
    postMessage({results:weekTrial(m,c,total=>postMessage({day:++n,total}))});
  }catch(e){postMessage({error:e.message});}
};
