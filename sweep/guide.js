let guidePlan, guideFocus, guideError, guideRequired, guideReal;
const gapValue=o=>o.gap??gaps[o.k];
function priorityList(plan,error,sizes){
  return plan.a.flatMap((o,i)=>{
    if(!o.under||!Object.hasOwn(gaps,o.k))return [];
    const thresholds=sizes.map(s=>Math.round((s.height+(plan.margin??.5))*100)/100);
    const affected=thresholds.filter(v=>v>gapValue(o)-error+1e-7&&v<=gapValue(o)+error+1e-7);
    return [{i,o,n:o.measured?0:affected.length,limits:[...new Set(affected)].sort((a,b)=>a-b)}];
  }).sort((a,b)=>b.n-a.n || Number(!!a.o.measured)-Number(!!b.o.measured)||b.o.w*b.o.h-a.o.w*a.o.h);
}
function openGuide(){
  if(document.body.classList.contains("cover"))tab(0);
  playing=false;
  if(!page)controls();
  const prev=$("fit").open&&$("guideResults")?fitData.guide:null;
  guidePlan=structuredClone(m);
  guideRequired=new Set(prev?.required||[]);
  guideError=prev?.error??.5;
  guideReal=prev?fitData.real:true;
  if(!$("fit").open)$("fit").showModal();
  $("fit").scrollTop=0;
  $("fitHeading").textContent="先量哪里，才能选对尺寸？";
  $("fitHouse").textContent="选中家具 → 核对净空 → 筛选可用机身";
  $("fitExit").textContent="关闭";
  draw($("fitPlan"),m,g,null,0,0,false,null,0,5);
  $("fitBody").innerHTML='<div class="homeRules"><label>候选范围<select id="guideSet" onchange="guideReal=this.value===&quot;real&quot;;guideDraw()"><option value="real">'+catalog.length+' 款机身</option><option value="custom">9 组预设尺寸</option></select></label>'+
    '<label>未测净空误差<select id="guideError" onchange="guideError=+this.value;guideDraw()">'+[.2,.5,1,2].map(x=>opt("± "+x+" cm",x)).join("")+'</select></label></div>'+
    '<div class="guideGrid"><div><canvas id="guideMap" aria-label="当前家具位置"></canvas><div id="guideEdit"></div></div><div><h3 id="guideSummary"></h3><div id="guideItems"></div></div></div>'+
    '<p class="modelNote">按可能跨过净空门槛的候选数量排序。请量地面到家具底部最低处，支脚和通道仍会限制进入。已实测值在三档中固定。仅列出四脚支撑家具，封闭底座可在编辑器里修改。</p>'+
    '<div class="row spread">'+btn("编辑户型","closeFit();tab(1)","link")+btn("应用到户型并试扫 →","runGuide()","green")+'</div>';
  $("guideSet").value=guideReal?"real":"custom";
  $("guideError").value=guideError;
  guideDraw();
}
function guideDraw(index,keepInput=false){
  const list=priorityList(guidePlan,guideError,guideReal?catalog:[8,9.5,11].flatMap(height=>Array(3).fill({height})));
  guideFocus=index??list[0]?.i;
  const entry=list.find(x=>x.i===guideFocus),o=entry?.o;
  draw($("guideMap"),guidePlan,raster(guidePlan),null,0,0,false,null,0,9);
  $("guideSummary").textContent=list.filter(x=>x.n).length+" 处优先测量 · "+list.filter(x=>x.o.measured).length+" / "+list.length+" 已实测";
  $("guideItems").innerHTML=list.map(({i,o,n})=>btn('<b>'+o.k+' #'+(i+1)+(guideRequired.has(i)?" · 必进":"")+'</b><span>'+gapValue(o)+' cm</span><small>'+(o.measured?"已实测":n?"影响 "+n+" 组":"未跨门槛")+'</small>',"guideDraw("+i+")","guideItem"+(i===guideFocus?" active":""))).join("");
  if(!o){$("guideEdit").textContent="没有可测量的家具。可先编辑户型，或直接按现有布局筛选。";return;}
  const c=$("guideMap").getContext("2d");
  c.setTransform($("guideMap").width/m.W,0,0,$("guideMap").height/m.H,0,0);
  c.fillStyle="#ee8b224d";c.strokeStyle="#bd480d";c.lineWidth=.5;
  c.fillRect(o.x,o.y,o.w,o.h);c.strokeRect(o.x,o.y,o.w,o.h);
  if(keepInput){
    $("gapHint").textContent=entry.n?"临界净空 "+entry.limits.join(" / ")+" cm，已含安全余量。":o.measured?"按实测值固定。":"当前误差范围内不会跨过候选高度门槛。";
    return;
  }
  $("guideEdit").innerHTML='<div class="homeRules"><label>'+o.k+' #'+(guideFocus+1)+' 净空 <input type="number" id="guideGap" min="0" max="200" step=".1" required value="'+gapValue(o)+'" onchange="updateGap()"> cm</label>'+
    '<label><input id="guideMeasured" type="checkbox" '+(o.measured?"checked":"")+' onchange="updateGap()"> 已实测</label>'+
    '<label><input id="guideMust" type="checkbox" '+(guideRequired.has(guideFocus)?"checked":"")+' onchange="if(this.checked)guideRequired.add(guideFocus);else guideRequired.delete(guideFocus);guideDraw(guideFocus)"> 清扫时必须进入</label></div>'+
    '<small id="gapHint">'+(entry.n?"临界净空 "+entry.limits.join(" / ")+" cm，已含安全余量。":o.measured?"按实测值固定。":"当前误差范围内不会跨过候选高度门槛。")+'</small>';
}
function updateGap(){
  const input=$("guideGap"),o=guidePlan.a[guideFocus];
  if(!input.reportValidity()){input.value=gapValue(o);return;}
  o.gap=+input.value;
  if($("guideMeasured").checked)o.measured=true;else delete o.measured;
  guideDraw(guideFocus,true);
}
function runGuide(){
  if($("guideGap")&&!$("guideGap").reportValidity())return;
  closeFit();
  if(JSON.stringify(m.a)!==JSON.stringify(guidePlan.a)){
    saveEdit();m.a=guidePlan.a;reset();saveDraft();tab(0);
  }
  matchHome(guideReal,{error:guideError,required:[...guideRequired]});
}
function checkBounds(row,fitData,{gate,maxMinutes,mustDock}){
  const tests=[row.bounds[0],row,row.bounds[1]];
  row.checks=tests.map(t=>({
    coverage:100*t.area/fitData.common||0,
    pass:!!t.total && t.entered && 100*t.area/fitData.common>=gate && (!maxMinutes||t.seconds<=60*maxMinutes) && (!mustDock||t.home),
    home:!!t.home,entered:!!t.entered,total:t.total,seconds:t.seconds
  }));
  if(!row.entered)row.fail.push("未进入指定家具");
  if(fitData.strict&&row.checks.some(t=>!t.pass))row.fail.push("误差复测未通过");
  row.ok=row.ok&&!row.fail.length;
}
function inspectBounds(rows){
  const seen=new Set();
  const sample=rows.filter(r=>{
    const key=r.diameter+"/"+r.height;
    if(seen.has(key))return false;
    seen.add(key);return true;
  });
  const outcome=t=>!t.total?"起点受阻":!t.entered?"未进入":t.coverage<gate?"覆盖不足":maxMinutes&&t.seconds>60*maxMinutes?"超时":mustDock&&!t.home?"未返航":"达标";
  return '<details><summary>逐款查看三档结果</summary><small>每组尺寸展示合格路线中得分最高的一条，若无则展示当前覆盖最高的路线。</small>'+
    sample.map(r=>'<div class="testCase"><b>'+(catalog[r.model]?.name??r.diameter+" × "+r.height+" cm")+'</b> · '+names[r.id]+' · '+r.range+' m'+
      r.checks.map((t,i)=>'<div class="guideCheck"><span>'+["偏低","当前","偏高"][i]+'</span><span>'+num(t.coverage)+'%</span><strong class="'+(t.pass?"":"miss")+'">'+outcome(t)+'</strong></div>').join("")+'</div>').join("")+'</details>';
}
function guideResults(){
  const {error,required}=fitData.guide;
  const fixed=m.a.filter(o=>o.under&&o.measured).length;
  const title=required.map(i=>m.a[i].k+" #"+(i+1)).join("、");
  $("guideResults").innerHTML='<p>未测净空 ±'+error+' cm · 已固定 '+fixed+' 件'+(title?" · 必须进入 "+title:"")+'</p><div class="guideGrid">'+[0,1].map(mode=>{
    const rows=fitRank.filter(r=>Math.floor(r.id/3)===mode);
    const ok=rows.filter(r=>r.ok);
    const best=ok[0]||rows.find(r=>r.checks[1].pass)||rows[0];
    const pairs=[...new Set(ok.map(r=>r.diameter+" × "+r.height))];
    const limit=required.length?Math.min(...required.map(i=>gapValue(m.a[i])-(fitData.strict&&!m.a[i].measured?error:0)))-(m.margin??.5):null;
    return '<article><b>'+(mode?"熟悉后清扫":"首次探索")+'</b><h3>'+(ok.length?pairs.length+" 组尺寸符合要求":"暂无合格尺寸")+'</h3>'+
      (limit!==null?'<p>指定家具要求机身高度 ≤ '+Math.max(0,limit).toFixed(2)+' cm</p>':"")+
      (pairs.length?'<small>直径 × 高度（cm）</small><p>'+pairs.join("　/　")+'</p>':"")+
      '<b>'+(ok.length?"首选":"仅供排查")+" · "+(catalog[best.model]?.name??best.diameter+" × "+best.height+" cm")+'</b><p>'+names[best.id]+' · 探测 '+best.range+' m · '+best.checks.filter(t=>t.pass).length+'/3 档达标</p>'+
      best.checks.map((t,j)=>'<div class="guideCheck"><span>'+["偏低","当前","偏高"][j]+'</span><span>'+(t.total?num(t.coverage)+"% · "+stamp(t.seconds):"起点受阻")+'</span><strong class="'+(t.pass?"":"miss")+'">'+(!t.total?"不可用":!t.entered?"未进入":t.pass?(t.home?"达标 · 返航":"达标 · 未返航"):t.coverage<gate?"覆盖不足":maxMinutes&&t.seconds>60*maxMinutes?"超时":"未返航")+'</strong></div>').join("")+inspectBounds(rows)+'</article>';
  }).join("")+'</div><small>同一方案下，未测净空同时降低、保持或升高。覆盖率按三档全部候选可扫范围的并集计算。进入指清扫中机身中心到过指定家具下。仅列出有合格路线的仿真组合，分数和回放采用当前档。三档结果用于了解敏感性，不代表真机成功概率。</small>';
}
