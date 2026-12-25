let analysisWorker, diagnosis, selectedMove=-1, inspectIndex=-1, comparison;
const areaText=n=>(n*m.unit*m.unit).toFixed(2)+" m²";
function clearDiagnosis(){
  analysisWorker?.terminate();
  analysisWorker=null;
  diagnosis=comparison=null;
  inspectIndex=selectedMove=-1;
}
function beginDiagnosis(){
  if(diagnosis || analysisWorker) return;
  const w=analysisWorker=new Worker("diagnose.js?v=life36");
  w.onmessage=({data})=>{
    if(w!==analysisWorker) return;
    diagnosis=data;
    w.terminate();
    analysisWorker=null;
    if(page===2) score();
  };
  w.onerror=()=>{
    if(w!==analysisWorker) return;
    w.terminate();
    analysisWorker=null;
    diagnosis={error:true,blind:[],moves:[]};
    if(page===2) score();
  };
  w.postMessage(m);
}
function missedFloor(grid,frames){
  const remaining=grid.target.slice(),missed=[];
  for(const [v,,,,,back,,,,skip] of frames){
    if(back)continue;
    for(const d of grid.brush)if(!skip?.includes(v+d))remaining[v+d]=0;
  }
  remaining.forEach((value,v)=>{if(value)missed.push(v)});
  return missed;
}
function renderDiagnosis(rows,sum){
  const eligible=rows.filter(row=>row.ok && row.pts===rows[0].pts);
  const recommend=layoutAudit().open ? '外墙待核对，暂不推荐' : !sum ? "权重全为零，暂不推荐" : !eligible.length ? "本组没有算法达到覆盖门槛" :
    (layoutAudit().isolated.length?"可达区推荐 · ":eligible.length>1?"并列推荐 · ":"本组推荐 · ")+eligible.map(x=>names[x.r.id]).join("、");
  const row=inspectIndex<0 ? (sum && eligible.length ? rows[0] : rows.find(x=>x.i===chosen)) : rows.find(x=>x.i===inspectIndex);
  const r=row.r, end=r.frames.at(-1);
  const d=diagnosis, move=d?.moves[selectedMove];
  const unknown=g.target.reduce((n,v,i)=>n+(v&&!r.known[i]?1:0),0);
  const advice=unknown ? "还有 "+areaText(unknown)+" 可扫地面未探明，可尝试增加探测距离。" :
    end[2]<g.total ? "漏扫区域均已探明，可切换算法比较补扫效果。" :
    "已扫完所有可达地面。";
  const delta=n=>(n>0?"+":"")+areaText(n);
  $("health").innerHTML=
    '<div class="row spread"><h2>家庭清扫诊断</h2><span class="badge">盲区与改造建议</span></div>'+
    '<p class="review">'+(mode===2?"灰尘策略":mode?"熟悉后清扫":"首次探索")+" · 机身直径 "+(m.diameter??35)+" cm · 高度 "+(m.height??9.5)+" cm · 安全余量 "+(m.margin??.5)+" cm · 越障上限 "+(m.climb??2)+" cm · 探测距离 "+(m.range??1.45)+" m · 可扫 "+areaText(g.total)+(r.box?" · 临时纸箱":"")+
    "<br><small>仅比较当前配置下的三种算法。更换机身尺寸后，可扫面积可能改变，请同时比较实扫面积。</small></p>"+
    connectivity()+
    '<div class="healthGrid"><div><canvas id="problemMap" aria-label="清扫盲区与家具调整示意图"></canvas>'+
    '<div class="legend">'+(move?'<span><i style="background:#009774"></i>新增可扫</span><span><i style="background:#c94a43"></i>失去可扫</span><span>虚线为原位</span>':
    '<span><i style="background:#cf4553"></i>无法触及</span><span><i style="background:#f6a018"></i>可扫但漏扫</span>')+'</div></div>'+
    '<div><select aria-label="诊断算法" id="inspect" onchange="inspectIndex=+this.value;selectedMove=-1;score()">'+
    opt("自动跟随推荐算法",-1)+runs.map((r,i)=>opt(names[r.id],i)).join("")+'</select>'+
    '<p><b>'+names[r.id]+'</b>　覆盖 '+num(row.v[0])+'% · '+stamp(end[1])+' · '+r.reason+'</p>'+
    '<div class="healthMetrics">'+["无法触及","可扫但漏扫","实际扫过"].map((s,i)=>'<div><small>'+s+'</small><b>'+
    [!d||d.open||d.error?"—":areaText(d.blind.length),areaText(g.total-end[2]),areaText(end[2])][i]+'</b></div>').join("")+'</div>'+
    (comparison?'<div class="review"><b>'+comparison.title+' · 可扫面积 '+delta(g.total-comparison.total)+'</b>'+
      '<div class="changes">'+runs.map((run,i)=>'<div><small>'+names[run.id]+'</small><b>'+delta(run.frames.at(-1)[2]-comparison.before[i])+'</b></div>').join("")+
      '</div><small>同一算法复测前后的实扫面积变化</small></div>':'')+
    '<p><small>'+(move?'上方数据为调整前成绩，地图预览调整后的可扫范围。':advice+' 覆盖率仅按可扫范围计算。无法触及的地面包括窄缝和不连通区域，不含家具实体。')+''+
    (m.n<0&&!m.calibrated?'图纸尚未标定，距离和面积仅为估计。':'')+'</small></p>'+
    '<h3>试着挪一件家具</h3>'+
    (!d?'正在逐件试摆…':d.error?'暂时无法计算，请重新运行。':d.open?'外墙有缺口，无法区分室内和室外。请先在户型编辑中检查墙线。':
     !d.moves.length?'在本次试摆范围内没有找到能增加可扫面积的单件调整。请检查门洞和通道。':
      d.moves.map((a,i)=>btn(a.next.k+"向"+a.dir+"移 "+num(a.step*m.unit*100)+" cm　<b>+"+areaText(a.gain)+"</b>",
      "selectedMove=selectedMove==="+i+"?-1:"+i+";score()","proposal"+(selectedMove===i?" active":""))).join("")+
      (move?'<p>可扫面积 '+areaText(g.total)+' → '+areaText(g.total+move.gain)+'<br><small>新增 '+areaText(move.added.length)+'，失去 '+areaText(move.lost.length)+'。请确认不影响日常通行。</small></p>'+
      btn(canRetest()?"应用并复测":"在编辑器试摆","applyMove()","green")+
      btn("看原图","selectedMove=-1;score()","link")+
      (!canRetest()?'<p><small>本轮含探索图或临时障碍，试摆后需重新设置实验。</small></p>':''):
      '<p><small>点选方案预览。每次只移动一件，数值为预计净增可扫面积，不能叠加。</small></p>'))+
    '</div></div>';
  $("inspect").value=inspectIndex;
  const canvas=$("problemMap"), plan=move?{...m,a:m.a.map((o,i)=>i===move.i?move.next:o)}:m;
  draw(canvas,plan,g,null,0,0,false,null);
  const c=canvas.getContext("2d");
  function shade(cells,color){
    c.fillStyle=color;
    for(const v of cells) c.fillRect(v%m.W,Math.floor(v/m.W),1,1);
  }
  if(move){
    shade(move.added,"#009774ce");
    shade(move.lost,"#c94a43c9");
    const old=m.a[move.i], next=move.next;
    c.lineWidth=.36;
    c.strokeStyle="#005e4b";
    c.strokeRect(next.x,next.y,next.w,next.h);
    c.setLineDash([.65,.45]);
    c.strokeStyle="#23303e";
    c.strokeRect(old.x,old.y,old.w,old.h);
  }else{
    shade(missedFloor(g,r.frames),"#f6a018df");
    if(d) shade(d.blind,"#cf4553ce");
  }
  return recommend;
}
function canRetest(){return !runs[0].settings && !runs[0].box && (!mode || source===-1)}
function applyMove(){
  const move=diagnosis.moves[selectedMove], rerun=canRetest();
  const record={before:runs.map(r=>r.frames.at(-1)[2]),total:g.total,
    title:move.next.k+"向"+move.dir+"移 "+num(move.step*m.unit*100)+" cm"};
  saveEdit();
  m.a[move.i]=move.next;
  reset();
  saveDraft();
  if(rerun){
    start();
    comparison=record;
    tab(2);
    msg("已应用试摆，正在复测。可在户型编辑中撤销。");
  }else{
    sel=m.a[move.i];
    tab(1);
    msg("已试摆，原有路线与探索图已清空。可点击撤销恢复家具位置。");
  }
}
