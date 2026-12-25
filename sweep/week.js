let weekPlanKey,weekJob,weekSettings,weekPlans,weekChoice,weekDay;
const weekdays=["周一","周二","周三","周四","周五","周六","周日"];
function weekClock(t){
  const n=Math.floor(t);
  return (n>=1440?"次日 ":"")+String(Math.floor(n/60)%24).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
}
function closeWeek(){
  weekJob?.terminate();weekJob=null;
  $("week").close();
}
function weeklyDefaults(){
  return weekSettings||{wake:420,bed:1380,leave:540,home:1080,nap:780,endNap:840,rest:true,
    pet:lifeType===1,activity:lifeType>1?lifeType:0,rate:1,charge:180,id:Math.max(1,mode)*3+chosen,
    seed:lifeSeed,time:600,days:[0,1,2,3,4,5,6],priority:"balance"};
}
function openWeek(){
  if(busy)return msg("请等待本次仿真结束。");
  if(!g.total||layoutAudit().open)return msg("请先检查外墙和充电座位置，再开始一周模拟。");
  playing=false;
  if(!page)controls();
  if(!$("week").open)$("week").showModal();
  $("week").oncancel=e=>{e.preventDefault();closeWeek();};
  $("week").scrollTop=0;
  const c=weeklyDefaults();
  $("weekBody").innerHTML='<p class="modelNote">沿用当前机身、户型和初始灰尘图，使用完整地图。设置一份安排，和系统给出的其他时段与频率比较。</p>'+
    '<form id="weekForm"><div class="guideGrid"><article><h3>家庭作息</h3><div class="weekFields">'+
    weekFields(c)+
    '</div><small>每次独立经过清除剩余灰尘的 80%。低电量返航后线性充电，时间允许时每项任务最多自动续扫一次。</small></article></div>'+
    '<div class="row spread"><span id="weekError" role="alert"></span><button class="green" type="submit">模拟七天并比较方案 →</button></div></form>';
  $("weekForm").onsubmit=e=>{
    e.preventDefault();
    const settings=weekValues(e.target);
    const s=settings;
    if(!s.days.length||s.bed<=s.wake||(!s.atHome&&s.home<=s.leave)||(s.rest&&s.endNap<=s.nap)){
      $("weekError").textContent="请勾选清扫日期，并确认各时段的结束时间晚于开始时间。";return;
    }
    weekSettings=settings;
    runWeek();
  };
}
function runWeek(){
  $("weekBody").innerHTML='<h3>正在试跑一周安排…</h3><p id="weekStep">准备地图</p><progress id="weekProgress" max="35" value="0"></progress><p>关掉窗口即可停止计算。</p>';
  const job=weekJob=new Worker("week-worker.js?v=audit37");
  function finishWeek(data){
    if(weekJob!==job)return;
    job.terminate();weekJob=null;
    if(data.error){
      openWeek();$("weekError").textContent=data.error;return;
    }
    weekPlanKey=JSON.stringify([m,weekSettings]);weekPlans=data.results;weekDay=0;showWeek(0);
  }
  job.onerror=()=>finishWeek({error:"计算失败，请刷新后重试。"});
  job.onmessage=({data})=>{
    if(job!==weekJob)return;
    if(data.day){
      $("weekStep").textContent="方案 "+Math.ceil(data.day/7)+" · 已完成 "+weekdays[(data.day-1)%7];
      $("weekProgress").max=data.total;
      $("weekProgress").value=data.day;
    }else finishWeek(data);
  };
  job.postMessage({m,c:weekSettings});
}
function showWeek(index){
  weekChoice=index;
  const s=weekSettings,r=weekPlans[index],best=weekPlans[0],mine=weekPlans.find(p=>p.title==="我的安排");
  const fmt=x=>Math.round(x).toLocaleString("zh-CN");
  const diff=(v,unit)=>Math.round(v)===0?"基本持平":(v>0?"增加 ":"减少 ")+fmt(Math.abs(v))+" "+unit;
  const priority={balance:"均衡",clean:"减少积灰",quiet:"减少打扰"}[s.priority];
  const incomplete=best.failed||!best.trips||best.missed||best.unfinished;
  const title=incomplete?"各方案都有未完成的任务，请调整作息或户型":"推荐 · "+best.title;
  const max=Math.max(1,...weekPlans.flatMap(p=>p.daysLog.map(d=>d.left)));
  $("weekBody").innerHTML='<div class="row spread"><h3>'+title+'</h3>'+btn("调整作息","openWeek()")+btn("生成家庭报告","closeWeek();openBook()","green")+'</div>'+
    '<div class="modelNote">'+names[s.id]+' · '+priority+'偏好 · '+(s.pet?"养宠 · ":"")+(incomplete?"以下为各方案的试算结果，请先核对未完成的任务。":best===mine?"我的安排在当前偏好下综合排名第一。":"排名第一的方案相比我的安排，平均积灰"+diff(best.avg-mine.avg,"单位")+"，在家清扫时间"+diff(best.disturb-mine.disturb,"分钟")+"，耗电"+diff((best.energy-mine.energy)/100,"次满电")+"。")+'</div>'+
    '<div class="weekChoices">'+weekPlans.map((p,i)=>btn('<b>'+p.title+'</b><small>'+p.times.map(weekClock).join(" / ")+' · '+p.days.length+' 天</small><small>需人工处理 '+p.assists+' 次<br>平均积灰 '+fmt(p.avg)+'<br>在家清扫 '+Math.round(p.disturb)+' 分钟</small>',"showWeek("+i+")",i===index?"active":"")).join("")+'</div>'+
    '<p><b>'+r.title+'</b>　出发 '+r.trips+' 趟 · 清扫及返航 '+fmt(r.elapsed)+' 分钟 · 累计清除 '+num(r.removal)+'% · 耗电约 '+num(r.energy/100)+' 次满电</p>'+
    '<div class="weekAssist">'+[["需人工处理",r.assists+" 次"],["自动续扫",r.resumes+" 趟"],["自动绕行重规划",r.replans+" 次"],["自动等待",num(r.waiting/60)+" 分钟"]].map(([label,value])=>'<div><small>'+label+'</small><strong>'+value+'</strong></div>').join("")+'</div>'+
    '<small>每趟未返航计一次需人工处理。自动等待、绕行和续扫不计入。'+(s.rescue?"模拟次晨起床时放回，预留完整充电时间。":"未返航后暂停后续任务，不重复计数。")+'</small>'+
    (r.missed||r.failed||r.unfinished?'<p class="warning">跳过 '+r.missed+' 项任务，另有 '+r.unfinished+' 项因返航后无法继续而未扫完。'+(r.failed?"出现未返航，请检查下方记录。":"请核对充电与勿扰时段。")+'</p>':"")+
    '<div class="weekBars">'+r.daysLog.map((d,i)=>btn('<small>'+fmt(d.left)+'</small><i style="height:'+Math.max(2,d.left/max*60)+'px"></i>'+weekdays[i]+'<small>'+(d.log.filter(t=>t.start!=null).map(t=>weekClock(t.start)).join("<br>")||(d.log.length?"跳过":"休息"))+'</small>',"showWeekDay("+i+")")).join("")+'</div>'+
    '<small>柱高为日末灰尘量，下方为实际模拟出发时间（含续扫）。点选日期查看过程和残留位置。</small>'+
    '<div class="guideGrid"><div><canvas id="weekMap" aria-label="当天残留灰尘"></canvas><small>浅黄至深红表示残留由少到多。</small></div><article id="weekLog"></article></div>'+
    '<details><summary>推荐依据与仿真假设</summary><p>优先选择需人工处理次数少、跳过任务少、返航后未扫完的任务少的方案，再按综合成本从低到高排序。平均积灰是按时间加权的灰尘量。在家清扫时长用于估计打扰程度，包含等待和返航。</p>'+
    '<p>积灰占本周全部灰尘的比例 × '+(s.priority==="clean"?4:s.priority==="quiet" ? .7:2)+' ＋ 在家清扫分钟数 ÷ 420 × '+(s.priority==="quiet"?2:.6)+' ＋ 满电次数 ÷ 7 × 0.14。每跳过一项加 0.25，每次未能回到充电座加 5。</p>'+
    '<p>每天分三次积灰，初始重尘区和餐厨区加量，周末增加 20%，养宠额外增加 35% 并模拟宠物移动。初始灰尘沿用户绘制的分布，从周一零点满电开始。干扰按启动时是否在家生成。结果仅供比较，未连接真实设备。</p></details>';
  showWeekDay(weekDay);
}
function showWeekDay(i){
  weekDay=i;
  const d=weekPlans[weekChoice].daysLog[i];
  document.querySelectorAll(".weekBars button").forEach((el,j)=>el.setAttribute("aria-pressed",String(j===i)));
  const cv=$("weekMap");
  draw(cv,m,g,null,0,0,false,null,0,9);
  drawDust(cv.getContext("2d"),d.map,m.W);
  $("weekLog").innerHTML='<h3>'+weekdays[i]+' · 日末残留 '+num(d.left)+'</h3><p>期初 '+num(d.before)+' ＋ 新增 '+num(d.added)+' − 清除 '+num(d.removed)+'</p>'+
    (d.recovered?"<p>起床时人工放回基站，预留 "+weekSettings.charge+" 分钟充电。</p>":"")+
    (d.log.map(t=>t.start==null?'<p>'+weekClock(t.wanted)+' · '+(t.assistance?'需人工处理 · ':'')+t.reason+'</p>':
      '<div class="weekTrip"><b>'+weekClock(t.start)+' – '+weekClock(t.end)+'　'+(t.continued?"充电后续扫":t.start!==t.wanted?"由 "+weekClock(t.wanted)+" 顺延":"按计划启动")+'</b>'+
      '<p>清除 '+num(t.removed)+' 单位 · 在家清扫 '+num(t.present)+' 分钟<br>发现干扰 '+t.events+' 次 · 重规划 '+t.replans+' 次 · 等待 '+num(t.waiting)+' 秒<br>'+(t.assistance?'需人工处理 · ':'')+t.reason+' · 耗电 '+num(t.energy)+'%'+(t.reason==="已返航"?" · "+weekClock(t.ready)+" 充满":"")+(t.unfinished?"<br>本次未扫完，剩余区域留待下次计划。":"")+'</p></div>').join("")||"今天未安排清扫，残留灰尘将继续累积。");
}

function weekFields(c){
  const field=(key,label)=>'<label>'+label+'<input required type="time" name="'+key+'" value="'+weekClock(c[key])+'"></label>';
  const select=(key,label,list)=>'<label>'+label+'<select name="'+key+'">'+list.map(([v,t])=>'<option value="'+v+'" '+(v===c[key]?"selected":"")+'>'+t+'</option>').join("")+'</select></label>';
  const check=(key,label)=>'<label><input type="checkbox" name="'+key+'" '+(c[key]?"checked":"")+'>'+label+'</label>';
  return field("wake","起床")+field("bed","入睡")+field("leave","工作日离家")+field("home","工作日回家")+field("nap","午休开始")+field("endNap","午休结束")+
    '</div><div class="homeRules">'+check("rest","午休勿扰")+check("atHome","全天在家")+check("pet","养宠家庭")+check("rescue","未返航时次晨人工放回并充满电")+'</div>'+
    '<small>睡眠期间不清扫。周末按全天在家计算。作息按同一天填写，每趟预留 61 分钟，充电或勿扰时自动顺延。</small></article>'+
    '<article><h3>我的清扫安排</h3><div class="weekDays">'+weekdays.map((t,i)=>'<label><input type="checkbox" name="days" value="'+i+'" '+(c.days.includes(i)?"checked":"")+'><span>'+t+'</span></label>').join("")+'</div>'+
    '<div class="weekFields">'+field("time","计划启动")+
    select("id","清扫算法",[3,4,5,6,7,8].map(i=>[i,names[i]]))+
    select("activity","在家时的干扰",[[0,"无额外干扰"],[2,"儿童玩具"],[3,"地面杂物"],[4,"用餐拉椅"],[5,"房门开合"]])+
    select("rate","每日积灰",[[.5,"较少"],[1,"普通"],[2,"较多"]])+
    select("charge","充满电需要",[[120,"2 小时"],[180,"3 小时"],[240,"4 小时"],[360,"6 小时"]])+
    select("priority","推荐偏好",[["balance","均衡"],["clean","减少积灰"],["quiet","减少打扰"]]);
}
function weekValues(target){
    const form=new FormData(target),settings={seed:lifeSeed,priority:form.get("priority"),days:form.getAll("days").map(Number)};
    for(const key of ["time","wake","bed","leave","home","nap","endNap"]){
      const [h,v]=form.get(key).split(":").map(Number);settings[key]=h*60+v;
    }
    for(const key of ["id","activity","rate","charge"])settings[key]=+form.get(key);
    for(const key of ["pet","rest","atHome","rescue"])settings[key]=form.has(key);
    return settings;
}
