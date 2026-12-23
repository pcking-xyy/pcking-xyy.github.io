let fitJob=null,fitData=null,fitRank=[],fitMode=0;
function closeFit(){
  fitJob?.terminate();
  fitJob=null;
  $("fit").close();
}
$("fit").oncancel=e=>{e.preventDefault();closeFit();};
function checkFit(message){
  $("fitExit").textContent="关闭";
  $("fitBody").innerHTML='<p class="warning"></p>'+btn("检查户型","closeFit();tab(1)","green");
  $("fitBody").firstChild.textContent=message;
}
function matchHome(){
  if(document.body.classList.contains("cover"))tab(0);
  playing=false;
  if(!page)controls();
  $("fit").showModal();
  $("fit").scrollTop=0;
  $("fitHouse").textContent=(layoutName||(m.n<0?"我的户型":houses[m.n]))+"　·　3 种直径 × 3 档探测距离 × 6 种算法";
  if(layoutAudit().open)return checkFit("外墙有缺口，或充电座位于室外。请先检查外墙与起点，避免把室外面积算进推荐。");
  const key=JSON.stringify({...m,diameter:0,range:0});
  if(fitData?.key===key)return showFit();
  $("fitExit").textContent="取消测试";
  $("fitBody").innerHTML='<progress max="54" value="0" id="fitProgress"></progress><p id="fitStep">正在准备户型…</p><small>在本机逐组模拟。首次探索从空白地图开始，熟悉后清扫使用完整地图。两组均不放临时纸箱。</small>';
  const job=fitJob=new Worker("match-worker.js");
  function fail(message){
    if(job!==fitJob)return;
    job.terminate();
    fitJob=null;
    checkFit(message);
  }
  job.onerror=()=>fail("测配未完成，请刷新后重试。");
  job.onmessage=({data})=>{
    if(job!==fitJob)return;
    if(data.error)return fail(data.error);
    if(data.rows){
      job.terminate();
      fitJob=null;
      fitData={...data,key};
      showFit();
      return;
    }
    $("fitProgress").value=data.count;
    $("fitStep").textContent=data.count+" / 54　·　"+data.diameter+" cm　·　"+data.range+" m　·　"+names[data.id];
  };
  job.postMessage(m);
}
function showFit(){
  $("fitExit").textContent="关闭";
  const valid=fitData.rows.filter(r=>r.total).length;
  $("fitBody").innerHTML=
    (m.n<0&&!m.calibrated?'<p class="warning">图纸未标定，尺寸和面积仅为估计。请先在户型编辑中核对全宽，再参考配置。</p>':"")+
    (layoutAudit().isolated.length?'<p class="warning">当前机身无法到达部分区域。请确认门洞没有漏画。</p>':"")+
    '<div id="fitCards"></div><details id="fitPrefs"><summary>调整门槛和权重 · 与成绩页同步</summary>'+
    ["最低覆盖率","覆盖率","用时","减少重复","节能","返航"].map((label,i)=>
      '<label>'+label+'<input type="range" min="0" max="100" value="'+[gate,...weights][i]+'" oninput="fitAdjust('+i+',+this.value)"><output>'+[gate,...weights][i]+(i?"":"%")+'</output></label>').join("")+
    '</details><p><small>完成 '+valid+' / 54 组。'+(valid<54?"其余配置无法从当前充电座出发，已排除。":"")+
    '统一以三种机身可扫范围的并集 '+areaText(fitData.common)+' 计算覆盖率。单机回放按自身可扫范围计算。结论只适用于本次户型与仿真参数，不能直接对应品牌机型。</small></p>'+
    '<div class="row spread"><h3>配置明细</h3><select aria-label="查看测配模式" onchange="fitMode=+this.value;fitTable()">'+
    opt("首次探索",0)+opt("熟悉后清扫",1)+'</select></div><div id="fitTable" class="scroll"></div>';
  $("fitBody").querySelector("select").value=fitMode;
  rankFit();
}
function fitAdjust(i,value){
  if(i)weights[i-1]=value;
  else gate=value;
  $("fitPrefs").querySelectorAll("output")[i].textContent=value+(i?"":"%");
  rankFit();
  if(page===2&&runs.length)report();
}
function rankFit(){
  const sum=weights.reduce((a,b)=>a+b,0);
  fitRank=fitData.rows.filter(r=>r.total).map(r=>{
    const scores=metricScores(r.area,fitData.common,r.seconds,r.limit,r.hits,r.energy,r.home);
    const pts=scores.reduce((s,x,k)=>s+x*weights[k],0)/(sum||1);
    return {...r,coverage:scores[0],pts,ok:sum>0&&scores[0]>=gate};
  }).sort((a,b)=>b.ok-a.ok || (a.ok?b.pts-a.pts:0) || b.area-a.area || a.seconds-b.seconds);
  $("fitCards").innerHTML=[0,1].map(i=>{
    const rows=fitRank.filter(r=>Math.floor(r.id/3)===i),best=rows[0];
    const head='<article><small>'+(i?"熟悉后清扫 · 完整地图":"首次探索 · 空白地图")+'</small>';
    if(!best.ok)return head+'<h3>'+(sum?"没有配置达到 "+gate+"%":"请设置非零权重")+'</h3><p>最高覆盖率 '+num(best.coverage)+'%，实扫 '+areaText(best.area)+'。</p></article>';
    const tied=rows.filter(r=>Math.abs(r.pts-best.pts)<1e-8 && r.ok);
    const ranges=tied.filter(r=>r.diameter===best.diameter && r.id===best.id && r.area===best.area && r.seconds===best.seconds && r.energy===best.energy).map(r=>r.range).sort((a,b)=>a-b);
    const diameters=[30,35,40].filter(d=>ranges.every(range=>tied.some(r=>r.diameter===d&&r.range===range&&r.id===best.id&&r.area===best.area&&r.seconds===best.seconds&&r.energy===best.energy)));
    const alternative=rows.filter(r=>!diameters.includes(r.diameter)).sort((a,b)=>b.area-a.area)[0];
    const diff=alternative?best.area-alternative.area:0;
    return head+'<h3>'+diameters.join(' / ')+' cm · '+names[best.id]+'</h3>'+
      '<div>探测距离 '+ranges.join(" / ")+' m'+(ranges.length>1?" 同分":"")+'</div>'+
      '<strong>'+areaText(best.area)+'</strong>　覆盖 '+num(best.coverage)+'%'+
      '<div>'+stamp(best.seconds)+' · 耗电 '+num(best.energy)+'% · '+best.reason+'</div>'+
      '<p>'+(diameters.length>1?"这些直径在当前网格下表现相同。":"")+
      (alternative?'与 '+alternative.diameter+' cm 机身的最大实扫面积相比，'+(diff?(diff>0?"多扫 ":"少扫 ")+areaText(Math.abs(diff)):"面积相同")+'。':diameters.length===3?'':"其余机身无法从当前起点出发。")+
      (tied.length>1?"共 "+tied.length+" 组并列。":"")+'</p>'+
      btn("应用并回放","replayFit("+fitRank.indexOf(best)+")","green")+
      (tied.length>1?' <small>'+best.diameter+' cm · '+best.range+' m</small>':'')+'</article>';
  }).join("");
  fitTable();
}
function fitTable(){
  $("fitTable").innerHTML="<table><thead><tr>"+["直径","探测","算法","实扫","覆盖率","用时","耗电","状态","得分",""].map(x=>"<th>"+x+"</th>").join("")+
    "</tr></thead><tbody>"+fitRank.map((r,i)=>Math.floor(r.id/3)!==fitMode?"":"<tr>"+
    [r.diameter+" cm",r.range+" m",names[r.id],areaText(r.area),num(r.coverage)+"%",stamp(r.seconds),num(r.energy)+"%",r.reason,r.ok?r.pts.toFixed(2):r.coverage<gate?"未达标":"—",btn("回放","replayFit("+i+")","link")].map(x=>"<td>"+x+"</td>").join("")+"</tr>").join("")+"</tbody></table>";
}
function replayFit(i){
  const r=fitRank[i];
  closeFit();
  cancel();
  m.diameter=r.diameter;
  m.range=r.range;
  g=raster(m);
  mode=Math.floor(r.id/3);
  chosen=r.id%3;
  group=false;
  source=-1;
  view=0;
  saveDraft();
  tab(0);
  start();
  msg("已应用 "+r.diameter+" cm · "+r.range+" m · "+names[r.id]+"。回放按该机身自身可扫面积计算覆盖率。");
}
