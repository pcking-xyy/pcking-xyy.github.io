// Report workers are isolated from the live playback and cancelled with the dialog.
let bookSession,bookCache;
function bookBanner(){
  return '<div class="bookBanner"><div><b>把这次试扫带回家</b><small>汇总机身适配、清扫盲区与七日计划</small></div>'+btn("家庭报告 · PDF","openBook()")+'</div>';
}
function stopBookJobs(){
  bookSession?.jobs.forEach(w=>w.terminate());
  bookSession=null;
}
function closeBook(){stopBookJobs();$("book").close();}
$("book").oncancel=e=>{e.preventDefault();closeBook();};
function bookTask(session,url,payload,accept){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(url);
    session.jobs.push(worker);
    worker.onerror=()=>reject(Error("计算模块加载失败，请刷新重试。"));
    worker.onmessage=({data})=>{
      if(session!==bookSession)return;
      if(data.error)return reject(Error(data.error));
      const value=accept(data);
      if(value){worker.terminate();resolve(value);}
    };
    worker.postMessage(payload);
  });
}
async function openBook(){
  if(busy)return msg("请等待本轮仿真结束后再生成家庭报告。");
  playing=false;
  if(!page)controls();
  if(!$("book").open)$("book").showModal();
  $("book").scrollTop=0;
  const body=$("bookBody");
  const session=bookSession={jobs:[]};
  try{
    if(!g.total||layoutAudit().open)throw Error("外墙或起点需要核对，请先封闭户型，并将充电座放在可通行的室内地面。");
    const settings={type:lifeType,level:lifeLevel,seed:lifeSeed},c=weeklyDefaults();
    const key=JSON.stringify(m);
    const matchKey=(guide,real)=>JSON.stringify([guide,real,lifeType?m:{...m,diameter:0,height:0,range:0},settings]);
    const sameFit=fitData&&fitData.key===matchKey(fitData.guide,fitData.real);
    const useFit=sameFit&&fitData.real;
    const guide=sameFit?fitData.guide:null;
    const ownRuns=trialPlanKey===key&&runs.length===3;
    const runMode=mode===2&&!m.dust?.some((x,i)=>x&&!g.wall[i])?1:mode;
    const stampKey=JSON.stringify([key,settings,c,!!weekSettings,layoutName,weights,gate,underWeight,maxMinutes,mustDock,guide,sameFit&&fitData.strict,runMode,source,new Date().toDateString()]);
    if(bookCache?.key===stampKey&&bookCache.runs===runs)return showBook();
    body.innerHTML='<div class="bookWait"><h3>正在为当前户型生成报告</h3><p>计算全部在本机完成。关闭窗口可停止计算。</p><p id="bFit">对比 7 款机身</p><p id="bTrial">检查户型与清扫路径</p><p id="bWeek">模拟一周作息</p></div>';
    const job=(...args)=>bookTask(session,...args);
    const plans=weekPlanKey===JSON.stringify([m,c])?weekPlans:job("week-worker.js?v=w29",{m,c},data=>{
      $("bWeek").textContent=data.results?"✓ 七日计划已就绪":"模拟一周作息　"+data.day+" / "+data.total;
      return data.results;
    });
    if(Array.isArray(plans))$("bWeek").textContent="✓ 使用本户型的七日计划";
    const candidates=useFit?fitData:job("match-worker.js?v=guide1",{plan:m,guide,settings,models:catalog},data=>{
      $("bFit").textContent=data.rows?"✓ 机身测配已完成":"机身与算法对比　"+data.count+" / "+(guide?126:42);
      return data.rows&&{...data,strict:sameFit&&fitData.strict};
    });
    if(useFit)$("bFit").textContent="✓ 使用本户型的机身测配";
    const pending=[];
    const results=ownRuns?runs:job(lifeType?"scene-worker.js?v=ins1":"engine.js?v=ins1",{
      m,settings,ids:[0,1,2].map(i=>runMode*3+i),seed:runMode===0?null:source<0?g.wall.map(x=>x+1):seeds[source]
    },data=>{if(data==="done")return pending;pending.push(data);});
    const diag=job("diagnose.js?v=lab1",m,d=>d);
    const [trial,health]=await Promise.all([Promise.all([results,diag]),Promise.all([candidates,plans])].map((task,i)=>task.then(result=>{
      if(!i&&bookSession===session)$("bTrial").textContent="✓ 户型与路线已就绪";
      return result;
    })));
    if(session!==bookSession)return;
    const [routes,d]=trial,[fit,schedules]=health;
    const rank=rankCandidates(fit);
    const data={routes,d,fit,rank,schedules,c,runMode,ownRuns};
    bookCache={key:stampKey,runs,data,pages:makeSheets(data)};
    showBook();
  }catch(e){
    if(session!==bookSession)return;
    stopBookJobs();
    body.innerHTML='<div class="bookWait"><h3>本次报告未生成</h3><p></p>'+btn("核对户型","closeBook();tab(1)")+btn("重新生成","openBook()","green")+'</div>';
    body.querySelector("p").textContent=e.message;
  }
}
function showBook(){
  const {pages,data}=bookCache;
  const best=data.rank.find(x=>x.ok&&x.id>=3),week=data.schedules[0];
  const title=best?"熟悉后清扫 · "+new Set(data.rank.filter(r=>r.ok&&r.id>=3).map(r=>r.model)).size+" 款机身符合要求":"熟悉后清扫 · 暂无达标机身";
  $("bookBody").innerHTML='<div class="bookTools"><div><b>'+title+'</b><small>'+week.title+' · 两页 A4 · 含户型图和作息，请谨慎分享</small></div><div class="row">'+btn("放大 / 适宽","toggleBookSize()")+
    btn("下载 PDF","downloadBook()","green")+'</div></div><div id="bookPages"></div><div class="bookTools">'+btn("调整选购条件","closeBook();openGuide()")+btn("修改作息","closeBook();openWeek()")+btn("查看机型来源","closeBook();openCatalog()")+'</div>';
  $("bookPages").append(...pages);
}
function makeSheets({routes,d,fit,rank,schedules,c,runMode,ownRuns}){
  const pages=[],ink="#163e36",green="#08785d",muted="#506b65",amber="#9e501a";
  let ctx;
  function box(x,y,w,h,col,r=12){
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=col;ctx.fill();
  }
  function text(str,x,y,size=16,col=ink,bold=false,width=700){
    ctx.font=(bold?"bold ":"")+size+'px "Microsoft YaHei", "PingFang SC",sans-serif';
    ctx.fillStyle=col;ctx.fillText(str,x,y,width);
  }
  function sheet(title,no){
    const cv=document.createElement("canvas");
    cv.width=1588;cv.height=2246;pages.push(cv);
    cv.setAttribute("aria-label",title);
    ctx=cv.getContext("2d");ctx.scale(2,2);box(0,0,794,1123,"#fffefa",0);
    box(0,0,794,151,"#123f35",0);
    text("扫扫我家    /    家庭清扫报告",40,38,16,"#bfe4d0",true);
    text(new Date().toLocaleDateString("zh-CN"),640,38,15,"#bfe4d0");
    text(title,40,90,35,"white",true);
    text(layoutName||(m.n<0?"我的户型":houses[m.n]),42,126,17,"#dcf2df",false,680);
    box(40,1066,714,1,"#cbdad2",0);
    text("扫扫我家     ·     家庭仿真实验室     /     结果仅供选购参考",40,1095,14,muted);
    text("0"+no+"   /   02",681,1095,15,green,true);
  }
  function section(n,t,y){text(n,40,y,20,green,true);text(t,82,y,22,ink,true);}
  function line(items,y,columns,widths,head=false){
    items.forEach((item,i)=>text(item,columns[i],y,head?14:16,head?muted:ink,!head&&i===0,widths[i]));
  }
  const initial=rank.find(r=>r.id<3&&r.ok),known=rank.find(r=>r.id>=3&&r.ok);
  const plan=priorityList(m,fit.guide?.error??.5,catalog);
  const first=plan.find(x=>x.n);
  const modelRows=[...new Set(rank.filter(r=>r.id>=3).map(r=>r.model))].map(id=>rank.find(r=>r.id>=3&&r.model===id));
  const mm=Number(((m.height??9.5)+(m.margin??.5)).toFixed(2));
  sheet("哪款机身更适合我家？",1);
  section("01","户型与家具净空",196);
  box(40,216,340,240,"#edf4ee");
  const map=document.createElement("canvas");
  draw(map,m,g,null,0,0,false,null,0,12);
  const mc=map.getContext("2d");
  mc.fillStyle="#c73737c9";
  for(const v of d.blind)mc.fillRect(v%m.W,Math.floor(v/m.W),1,1);
  if(first){
    mc.strokeStyle="#da8918";mc.lineWidth=.6;
    const o=first.o;mc.strokeRect(o.x,o.y,o.w,o.h);
  }
  const f=Math.min(318/map.width,218/map.height);
  ctx.drawImage(map,210-map.width*f/2,336-map.height*f/2,map.width*f,map.height*f);
  text("当前机身可扫面积",406,240,16,muted);
  text(areaText(g.total),404,282,34,green,true);
  text("直径 "+(m.diameter??35)+" cm   ·   高度 "+(m.height??9.5)+" cm",406,314);
  text("含安全余量，需净空 ≥ "+mm+" cm",406,345);
  text("已实测 "+plan.filter(o=>o.o.measured).length+" / "+plan.length+" 件支脚家具",406,377);
  text("红色盲区 "+areaText(d.blind.length)+(first?" · 黄框为优先测量位置":""),406,407);
  text(m.n<0&&!m.calibrated?"图纸未标定，面积与距离为估计值":"每格 "+num(m.unit*100)+" cm · 需核对窄缝尺寸",406,438,15,amber);
  box(40,473,714,70,"#fcf0da");
  text(first?"优先测量 "+first.o.k+" #"+(first.i+1)+" 底部，估计净空 "+gapValue(first.o)+" cm，影响 "+first.n+" 款机身。":"当前误差范围内，没有待测家具跨过候选机身的高度门槛。",56,500,16,amber,true,680);
  const move=d.moves[0];
  text(move?"可试将"+move.next.k+" #"+(move.i+1)+"向"+move.dir+"移 "+num(move.step*m.unit*100)+" cm，预计新增可扫 "+areaText(move.gain)+"。":"确认门洞、桌腿与最低悬垂物的位置，再确定机身尺寸。",56,527,15,amber);
  section("02","七款机身对比   /   熟悉后清扫",584);
  text("最低覆盖 "+gate+"%   ·   "+(maxMinutes?maxMinutes+" 分钟内":"不限时")+"   ·   "+(mustDock?"必须返航":"允许未返航")+"   ·   "+sceneNames[fit.settings.type]+"   ·   共同基准 "+areaText(fit.common),40,616,15,muted);
  const cols=[51,255,396,534,638],widths=[195,132,130,90,110];
  line(["机型","直径 × 高度 (cm)","模拟算法","覆盖率","适配 / 100"],650,cols,widths,true);
  for(const o of catalog)if(!modelRows.some(r=>r.model===o.model))modelRows.push({model:o.model});
  modelRows.forEach((r,i)=>{
    const y=682+i*36,o=catalog[r.model];
    if(i%2===0)box(40,y-24,714,34,r.ok?"#e7f3ed":"#f1f3ef",5);
    line([o.name,o.diameter+" × "+o.height,names[r.id]||"无法出发",r.total?num(r.coverage)+"%":"—",r.ok?r.pts.toFixed(2):r.fail?.[0]||"未入选"],y,cols,widths);
  });
  function winner(r){
    if(!r)return "暂无符合当前要求的配置";
    const tied=new Set(rank.filter(a=>a.ok&&Math.floor(a.id/3)===Math.floor(r.id/3)&&Math.abs(a.pts-r.pts)<1e-8).map(a=>a.model));
    return catalog[r.model].name+(tied.size>1?" 等 "+tied.size+" 款并列":"")+" · "+names[r.id];
  }
  text("首次探索    "+winner(initial),40,945,17,green,true,706);
  text("熟悉后清扫    "+winner(known),40,976,17,green,true,706);
  text("仅机身尺寸取自厂商。统一模拟探测距离 1.45 m，路线、耗电与分数均不代表真机表现。",40,1011,15,muted);
  text(fit.guide?"净空复测 ±"+fit.guide.error+" cm，"+(fit.strict?"三档均通过才推荐。":"按当前档筛选。")+"指定进入家具 "+fit.guide.required.length+" 件。":"净空提示按 ±0.5 cm 估算。表中按当前净空筛选，可用智能选购复测三档误差。",40,1039,15,muted);
  sheet("清扫效果与一周安排",2);
  section("03","当前机身   /   "+["首次探索","熟悉后清扫","灰尘策略"][runMode],197);
  text((ownRuns?"本轮仿真":"报告自动试扫")+"   ·   "+(routes[0].box?"临时纸箱":sceneNames[fit.settings.type])+"   ·   探测 "+(m.range??1.45)+" m   ·   覆盖率按当前机身可扫面积计算",40,231,15,muted);
  const pos=[52,218,321,427,512,610,694],ws=[156,95,92,76,84,75,58];
  line(["路线","覆盖率","实扫 m²","时间","耗电","除尘率","返航"],273,pos,ws,true);
  routes.forEach((r,i)=>{
    const end=r.frames.at(-1),soil=m.dust&&dustScore(m.dust,g,r),y=314+i*48;
    if(i!==1)box(40,y-28,714,42,"#ebf3ed",6);
    line([names[r.id],num(100*end[2]/r.total)+"%",(end[2]*m.unit**2).toFixed(2),stamp(end[1]),num(end[4])+"%",soil?.initial?num(soil.rate)+"%":"—",r.home?"是":"否"],y,pos,ws);
  });
  const r=routes.slice().sort((a,b)=>b.frames.at(-1)[2]-a.frames.at(-1)[2])[0];
  text("覆盖最高的路线之一为"+names[r.id]+"，可扫但未扫 "+areaText(r.total-r.frames.at(-1)[2])+"。",40,460,17,green,true);
  text("未设置灰尘时除尘率留空。模拟每次独立经过清除剩余灰尘的 80%。",40,489,15,muted);
  const w=schedules[0],mine=schedules.find(x=>x.title==="我的安排");
  section("04","七日清扫计划   /   "+w.title,540);
  text((weekSettings?"沿用作息":"默认作息")+"   ·   "+names[c.id]+"   ·   "+weekClock(c.wake)+" 起床   ·   "+weekClock(c.bed)+" 入睡   ·   "+(c.rest?weekClock(c.nap)+" – "+weekClock(c.endNap)+" 勿扰":"无午休限制"),40,574,15,muted);
  box(40,599,714,238,"#e8f3ed");
  const peak=Math.max(1,...w.daysLog.map(d=>d.left));
  w.daysLog.forEach((day,i)=>{
    const x=67+100*i,h=day.left/peak*88;
    box(x,737-h,53,Math.max(2,h),day.log.length?green:"#d89d45",5);
    text(Math.round(day.left),x,726-h,15,ink,true,78);
    text(weekdays[i],x+7,761,16,ink,true);
    const trips=day.log.filter(t=>t.start!=null);
    text(trips.length?trips.slice(0,2).map(t=>weekClock(t.start)).join(" / "):day.log.length?"跳过":"休息",x-9,791,14,muted,false,89);
    if(trips.length>2)text(trips.slice(2).map(t=>weekClock(t.start)).join(" / "),x-9,813,14,muted,false,89);
  });
  text("柱高为日末积灰量，时间含续扫。全周出发 "+w.trips+" 趟，累计清除 "+num(w.removal)+"%。",40,868,15,muted);
  text("平均积灰 "+Math.round(w.avg)+" 单位   ·   在家清扫 "+Math.round(w.disturb)+" 分钟   ·   耗电约 "+num(w.energy/100)+" 次满电",40,909,17,green,true);
  text(w.failed||w.missed?"存在未返航或未执行任务，请核对户型、充电与休息时段。":"与"+(weekSettings?"自定":"默认")+"安排相比，平均积灰变化 "+Math.round(w.avg-mine.avg)+" 单位，在家运行时间变化 "+Math.round(w.disturb-mine.disturb)+" 分钟。",40,948,16,ink,false,708);
  text("周计划按当前机身与完整地图另行试算。优先返航和任务完成，再权衡积灰、打扰与耗电。",40,1009,15,muted);
  text("本报告包含户型与作息信息，请妥善保存。",40,1038,15,muted);
  return pages;
}

function toggleBookSize(){$("bookPages").classList.toggle("large");}
// Embed the exact two high-resolution preview paintings, including Chinese glyphs, offline.
function sheetPDF(pages){
  const chunks=[],offset=[0],encode=new TextEncoder();
  let size=0;
  function add(v){
    const bytes=typeof v==="string"?encode.encode(v):v;
    chunks.push(bytes);size+=bytes.length;
  }
  function object(n,content){
    offset[n]=size;add(n+" 0 obj\n"+content+"\n");
  }
  add("%PDF-1.4\n");
  object(1,"<< /Type /Catalog /Pages 2 0 R >>\nendobj");
  object(2,"<< /Type /Pages /Count "+pages.length+" /Kids ["+pages.map((_,i)=>(3+i*3)+" 0 R").join(" ")+"] >>\nendobj");
  pages.forEach((cv,i)=>{
    const p=3+i*3,draw="q 595.28 0 0 841.89 0 0 cm /Map Do Q";
    object(p,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Map "+(p+1)+" 0 R >> >> /Contents "+(p+2)+" 0 R >>\nendobj");
    const bytes=Uint8Array.from(atob(cv.toDataURL("image/jpeg",.95).split(",")[1]),ch=>ch.charCodeAt(0));
    object(p+1,"<< /Type /XObject /Subtype /Image /Width "+cv.width+" /Height "+cv.height+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+bytes.length+" >>\nstream");
    add(bytes);add("\nendstream\nendobj\n");
    object(p+2,"<< /Length "+draw.length+" >>\nstream\n"+draw+"\nendstream\nendobj");
  });
  const xref=size;
  add("xref\n0 "+offset.length+"\n0000000000 65535 f \n");
  for(const n of offset.slice(1))add(String(n).padStart(10,"0")+" 00000 n \n");
  add("trailer\n<< /Size "+offset.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n");
  return new Blob(chunks,{type:"application/pdf"});
}
function downloadBook(){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(sheetPDF(bookCache.pages));
  a.download="扫扫我家-家庭报告-"+new Date().toLocaleDateString("sv-SE")+".pdf";
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
