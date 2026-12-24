let fitJob=null,fitData=null,fitRank=[],fitMode=0;
function closeFit(){
  fitJob?.terminate();
  fitJob=null;
  $("fit").close();
}
$("fit").oncancel=e=>{e.preventDefault();closeFit();};
function checkFit(message){
  $("fitHeading").textContent="请先核对户型";
  $("fitExit").textContent="关闭";
  $("fitBody").innerHTML='<p class="warning"></p>'+btn("检查户型","closeFit();tab(1)","green");
  $("fitBody").firstChild.textContent=message;
}
function matchHome(real=false,guide=null){
  const count=(real?catalog.length*6:162)*(guide?3:1);
  if(document.body.classList.contains("cover"))tab(0);
  playing=false;
  if(!page)controls();
  $("fit").showModal();
  $("fit").scrollTop=0;
  $("fitHeading").textContent="正在为你试扫";
  draw($("fitPlan"),m,g,null,0,0,false,null,0,5);
  $("fitHouse").textContent=(layoutName||(m.n<0?"我的户型":houses[m.n]))+(real?" · 真实机身尺寸 × 6 种模拟算法":"　·　3 种直径 × 3 种高度 × 3 档探测距离 × 6 种算法");
  if(layoutAudit().open)return checkFit("外墙有缺口，或充电座位于室外。请先检查外墙与起点，避免把室外面积算进推荐。");
  const settings={type:lifeType,level:lifeLevel,seed:lifeSeed};
  const key=JSON.stringify([guide,real,lifeType?m:{...m,diameter:0,height:0,range:0},settings]);
  if(fitData?.key===key)return showFit();
  $("fitExit").textContent="取消测试";
  $("fitBody").innerHTML='<progress max="'+count+'"  value="0" id="fitProgress"></progress><p id="fitStep">正在准备户型…</p><small>在本机逐组模拟。首次探索从空白地图开始，熟悉后清扫使用完整地图。'+(lifeType?sceneTitle(settings)+"，所有配置共用事件计划。":"普通家庭，无临时干扰。")+'</small>';
  const job=fitJob=new Worker("match-worker.js?v=space35");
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
      fitData={...data,key,strict:true};
      showFit();
      return;
    }
    $("fitProgress").value=data.count;
    $("fitStep").textContent=data.count+" / "+count+"　·　直径 "+data.diameter+" cm　·　高度 "+data.height+" cm　·　"+data.range+" m　·　"+names[data.id];
  };
  job.postMessage({plan:m,guide,settings,models:real?catalog:null});
}
function showFit(){
  $("fitExit").textContent="关闭";
  const valid=fitData.rows.filter(r=>r.total).length;
  $("fitHeading").textContent=layoutName||(m.n<0?"我的户型":houses[m.n]);
  $("fitHouse").textContent=valid+" 组有效测试　 /　对比基准 "+areaText(fitData.common);
  $("fitBody").innerHTML=
    (fitData.real?modelNote():'<small>预设直径 30 / 35 / 40 cm，机身高度 8 / 9.5 / 11 cm，安全余量 '+(m.margin??.5)+' cm。请实测家具净空，默认值仅供演示。</small>')+
    (m.n<0&&!m.calibrated?'<p class="warning">图纸未标定，尺寸和面积仅为估计。请先在户型编辑中核对全宽，再参考配置。</p>':"")+
    (layoutAudit().isolated.length?'<p class="warning">当前机身无法到达部分区域。请确认门洞没有漏画。</p>':"")+
    btn("生成家庭报告 →","closeFit();openBook()","green")+householdPanel()+
    (fitData.guide?'<section class="homeNeeds"><div class="row spread"><h3>选购参数与误差复测</h3>'+btn("重新测量","openGuide()","link")+'</div><label><input id="strictFit" type="checkbox" onchange="fitData.strict=this.checked;rankFit()"> 三档都满足要求才推荐</label><div id="guideResults"></div></section>':btn("测量关键家具，反推选购尺寸 →","openGuide()","link"))+
    '<div class="fitTitle"><h3>家庭适配指数</h3><span id="fitGate"></span></div><div id="fitCards"></div>'+
    '<details id="fitPrefs"><summary>微调权重 · 前五项与成绩页同步</summary>'+
    ["最低覆盖率",...fitLabels].map((label,i)=>
      '<label>'+label+'<input type="range" min="0" max="100" value="'+[gate,...weights,underWeight][i]+'" oninput="fitAdjust('+i+',+this.value)"><output>'+[gate,...weights,underWeight][i]+(i?"":"%")+'</output></label>').join("")+
    '</details><details id="fitRows"><summary>查看配置明细（'+valid+' 组）</summary>'+
    '<select aria-label="查看测配模式" onchange="fitMode=+this.value;fitTable()">'+
    opt("首次探索",0)+opt("熟悉后清扫",1)+'</select><div id="fitTable" class="scroll"></div></details>'+
    '<small class="fitNote">'+(valid<fitData.rows.length?"有 "+(fitData.rows.length-valid)+" 组无法从充电座出发，已排除。":"")+
    '覆盖率以本轮机身可扫范围的并集为基准，回放按单机可扫范围计算。结果仅供选购参考，不代表厂商实测表现。</small>';
  $("fitRows").querySelector("select").value=fitMode;
  if(fitData.guide)$("strictFit").checked=fitData.strict;
  rankFit();
}
function fitAdjust(i,value){
  if(i===6)underWeight=value;
  else if(i)weights[i-1]=value;
  else gate=value;
  $("fitPrefs").querySelectorAll("output")[i].textContent=value+(i?"":"%");
  rankFit();
  if(page===2&&runs.length)report();
}
function rankCandidates(fitData,rules={weights,underWeight,gate,maxMinutes,mustDock}){
  const {weights:chosenWeights,underWeight:below,gate:minimum,maxMinutes:limit,mustDock:returnHome}=rules;
  const importance=[...chosenWeights,fitData.under?below:0];
  return fitData.rows.filter(r=>r.total).map(r=>{
    const scores=metricScores(r.area,fitData.common,r.seconds,r.limit,r.hits,r.energy,r.home);
    scores.push(fitData.under?100*r.below/fitData.under:0);
    const row={...r,...homeIndex(r,scores,importance,minimum,limit,returnHome)};
    if(fitData.guide)checkBounds(row,fitData,rules);
    return row;
  }).sort((a,b)=>b.ok-a.ok || (a.ok?b.pts-a.pts:0) || b.area-a.area || a.seconds-b.seconds);
}
function rankFit(){
  const importance=[...weights,fitData.under?underWeight:0];
  const sum=importance.reduce((a,b)=>a+b,0);
  fitRank=rankCandidates(fitData);
  if(fitData.guide)guideResults();
  $("fitGate").textContent=fitRank.filter(r=>r.ok).length+" 组符合要求";
  document.querySelectorAll(".homePriorities button").forEach((el,i)=>el.setAttribute("aria-pressed",String(priorities[i][1].every((w,j)=>w===[...weights,underWeight][j]))));
  $("prefGate").value=gate;
  $("fitPrefs").querySelectorAll("input,output").forEach((el,i)=>el.value=[gate,...weights,underWeight][i>>1]+(i===1?"%":""));
  $("fitCards").innerHTML=[0,1].map(i=>{
    const rows=fitRank.filter(r=>Math.floor(r.id/3)===i),best=rows[0];
    const symbol=i?'<path d="M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>':'<circle cx="12" cy="12" r="9"/><path d="M16 8l-2.5 5.5L8 16l2.5-5.5z"/>';
    const head='<article><div class="fitMode"><svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none">'+symbol+'</svg>'+(i?"熟悉后清扫":"首次探索")+'<small>'+(i?"完整地图":"空白地图")+'</small></div>';
    if(!best.ok){
      const reasons=["覆盖不足","超时","未返航","未进入指定家具","误差复测未通过"].map(x=>[x,rows.filter(r=>r.fail.includes(x)).length]).filter(x=>x[1]);
      return head+'<h3>'+(sum?"没有符合要求的配置":"请设置非零有效权重")+'</h3><p>最高覆盖率 '+num(best.coverage)+'%，最快用时 '+stamp(Math.min(...rows.map(r=>r.seconds)))+'。</p><small>'+reasons.map(([x,n])=>x+" "+n+" 组").join(" · ")+'</small>'+(fitData.real?modelRanking(rows):'')+'</article>';
    }
    const tied=rows.filter(r=>Math.abs(r.pts-best.pts)<1e-8 && r.ok);
    if(fitData.real){
      const leaders=[...new Set(tied.map(r=>catalog[r.model].name))];
      return head+'<h3>'+leaders[0]+(leaders.length>1?" 等 "+leaders.length+" 款并列":"")+'</h3><b>'+num(best.pts)+' / 100 · '+names[best.id]+'</b>'+
        explainIndex(best,importance,sum,rows)+'<small>各机身展示本模式得分最高的合格路线。相同栅格表现可能并列。</small>'+modelRanking(rows)+'</article>';
    }
    const ranges=tied.filter(r=>r.height===best.height && r.diameter===best.diameter && r.id===best.id && r.area===best.area && r.seconds===best.seconds && r.energy===best.energy).map(r=>r.range).sort((a,b)=>a-b);
    const diameters=[30,35,40].filter(d=>ranges.every(range=>tied.some(r=>r.height===best.height&&r.diameter===d&&r.range===range&&r.id===best.id&&r.area===best.area&&r.seconds===best.seconds&&r.energy===best.energy)));
    const heights=[8,9.5,11].filter(h=>diameters.every(d=>ranges.every(range=>tied.some(r=>r.height===h && r.diameter===d && r.range===range && r.id===best.id && r.area===best.area && r.seconds===best.seconds && r.energy===best.energy))));
    const heightBars=[8,9.5,11].map(h=>{
      const row=rows.find(r=>r.height===h && r.range===best.range && r.id===best.id && r.diameter===best.diameter);
      return '<div class="fitBar'+(heights.includes(h)?' picked':'')+'"><span>'+h+' cm</span><div><i style="width:'+(row?100*row.area/fitData.common:0)+'%"></i></div><b>'+(row?areaText(row.area):'无法出发')+'</b></div>';
    }).join("");
    const bars=[30,35,40].map(d=>{
      const maximum=Math.max(-1,...rows.filter(r=>r.diameter===d).map(r=>r.area));
      const width=Math.max(0,maximum)/fitData.common*100;
      return '<div class="fitBar'+(diameters.includes(d)?' picked':'')+'"><span>'+d+' cm</span><div><i style="width:'+width+'%"></i></div><b>'+(maximum<0?'无法出发':areaText(maximum))+'</b></div>';
    }).join("");
    return head+'<div class="fitMain"><div><h3>'+names[best.id]+'</h3>'+
      '<div>机身直径　<b>'+diameters.join(" / ")+' cm</b></div>'+
      '<div>机身高度　<b>'+heights.join(" / ")+' cm</b></div>'+
      '<div>探测距离　<b>'+ranges.join(" / ")+' m</b></div></div>'+
      '<div class="fitRing" style="--pct:'+best.pts+'%"><div><b>'+num(best.pts)+'</b><small>适配 / 100</small></div></div></div>'+
      '<div class="fitMetrics">'+[["覆盖率",num(best.coverage)+"%"],["用时",stamp(best.seconds)],["估算耗电",num(best.energy)+"%"]].map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join("")+'</div>'+
      explainIndex(best,importance,sum,rows)+
      '<div class="fitCaption">仅改变高度 · 各档实扫面积</div>'+heightBars+
      '<small>推荐组合扫到家具底部 '+areaText(best.below)+'</small>'+
      '<details><summary>各直径最大实扫面积</summary>'+bars+'</details>'+
      '<div class="fitReason">'+best.reason+' · '+(tied.length>1?tied.length+" 组并列第一":"综合得分第一")+' · '+best.pts.toFixed(2)+' 分</div>'+
      btn('<span>▶　应用并回放</span><span>'+best.diameter+' × '+best.height+' cm · '+best.range+' m</span>',"replayFit("+fitRank.indexOf(best)+")","fitPlay")+'</article>';
  }).join("");
  fitTable();
}
function fitTable(){
  $("fitTable").innerHTML="<table><thead><tr>"+["机型","直径","高度","探测","算法","实扫","覆盖率","用时","耗电","状态","适配指数",""].map(x=>"<th>"+x+"</th>").join("")+
    "</tr></thead><tbody>"+fitRank.map((r,i)=>Math.floor(r.id/3)!==fitMode?"":"<tr>"+
    [catalog[r.model]?.name??"自定义",r.diameter+" cm",r.height+" cm",r.range+" m",names[r.id],areaText(r.area),num(r.coverage)+"%",stamp(r.seconds),num(r.energy)+"%",r.reason,r.ok?r.pts.toFixed(2):r.fail.join("、")||"—",btn("回放","replayFit("+i+")","link")].map(x=>"<td>"+x+"</td>").join("")+"</tr>").join("")+"</tbody></table>";
}
function replayFit(i){

  const r=fitRank[i];
  closeFit();
  cancel();
  if((m.height??9.5)!==r.height)seeds=[];
  m.height=r.height;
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
  start(null,fitData.script);
  msg("已应用 "+(catalog[r.model]?.name??"")+" 直径 "+r.diameter+" cm · 高度 "+r.height+" cm · "+r.range+" m · "+names[r.id]+"。回放按该机身自身可扫面积计算覆盖率。");
}
