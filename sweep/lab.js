let labMode,labWorker,labLocks,labOptions,labSelected,labDust,labPen,labView,labUndo,labOutside;
function labLinks(){
  return '<div class="labLinks">'+btn("布局优化","openLab(0)")+btn("灰尘仿真","openLab(1)")+btn("一周模拟","openWeek()")+'</div>';
}
function closeLab(){
  labWorker?.terminate();labWorker=null;
  $("lab").close();
}
function openLab(n){
  if(busy)return msg("请等本轮计算完成后再打开实验室。");
  playing=false;
  if(!page)controls();
  if(!$("lab").open){
    labLocks=new Set();
    labDust=m.dust?.slice()||Array(g.N).fill(0);
    labOutside=exteriorCells(m);
    labUndo=[];
    labPen=3;
    $("lab").showModal();
  }
  labWorker?.terminate();labWorker=null;
  $("lab").oncancel=e=>{e.preventDefault();closeLab();};
  $("lab").scrollTop=0;
  labMode=n;labView=-1;labSelected=null;
  $("labTitle").textContent=n===2?"充电座放在哪里？":n?"灰尘集中在哪里？":"挪家具，还是换机身？";
  document.querySelectorAll("#lab .tabs button").forEach((el,i)=>el.classList.toggle("active",i===n));
  const canvas=$("labMap");
  canvas.classList.toggle("paintDust",n===1);
  canvas.onclick=canvas.onpointerdown=canvas.onpointerup=canvas.onpointermove=canvas.onpointercancel=null;
  if(n===2)return stationTools();
  if(n&&labOutside[g.dock]){
    labCanvas();
    $("labKey").textContent="未能区分室内与室外。";
    $("labSide").innerHTML='<p>请先封闭外墙并确认充电座位于室内，再标记灰尘。</p>'+btn("检查户型","closeLab();tab(1)","green");
  }else if(n)dustTools();
  else layoutTools();
}
function labPoint(e){
  const b=$("labMap").getBoundingClientRect();
  return [Math.floor((e.clientX-b.left)*g.W/b.width),Math.floor((e.clientY-b.top)*g.H/b.height)];
}
function labCanvas(plan=m,grid=g){
  const cv=$("labMap");
  draw(cv,plan,grid,null,0,0,false,null,0,10);
  const c=cv.getContext("2d");
  c.setTransform(cv.width/g.W,0,0,cv.height/g.H,0,0);
  return c;
}
let moveBudget=75;
function layoutTools(){
  labSelected=null;
  $("labSide").innerHTML='<h3>先锁定不想移动的家具</h3><p>点地图上的家具锁定，再点解锁。墙体、柜体与充电座固定。按可扫面积比较改造前后。</p><label>每件最多平移 <select id="moveLimit" onchange="moveBudget=+this.value;labWorker?.terminate();labWorker=null;layoutTools()"><option value="25">25 cm</option><option value="50">50 cm</option><option value="75">75 cm</option></select></label><div id="lockInfo"></div><div class="labTools">'+btn("比较布局方案","findLayouts()","green")+btn("解除锁定","labWorker?.terminate();labWorker=null;labLocks.clear();layoutTools()")+'</div><div id="layoutChoices"></div>';
  $("moveLimit").value=moveBudget;
  $("lockInfo").textContent="已锁定 "+labLocks.size+" 件";
  $("labMap").onclick=e=>{
    const [x,y]=labPoint(e);
    const i=m.a.findIndex(o=>["椅子","纸箱","盆栽","茶几","沙发","餐桌","书桌","床"].includes(o.k)&&x>=o.x&&x<o.x+o.w&&y>=o.y&&y<o.y+o.h);
    if(i<0)return;
    labWorker?.terminate();labWorker=null;
    if(labLocks.has(i))labLocks.delete(i);else labLocks.add(i);
    layoutTools();
  };
  showLayout(null);
}
function layoutVariant(choice){
  const plan={...m,a:m.a.slice()};
  if(choice?.model)Object.assign(plan,{diameter:choice.model.diameter,height:choice.model.height});
  for(const move of choice?.moves||[])plan.a[move.i]=move.next;
  return plan;
}
function showLayout(i){
  labSelected=i===null?null:labOptions[i];
  const plan=layoutVariant(labSelected),grid=raster(plan),c=labCanvas(plan,grid);
  let added=0,lost=0;
  for(let p=0;p<g.N;p++)if(g.target[p]!==grid.target[p]){
    if(grid.target[p])added++;else lost++;
    c.fillStyle=grid.target[p]?"#039961bc":"#d34941b8";
    c.fillRect(p%g.W,Math.floor(p/g.W),1,1);
  }
  c.lineWidth=.34;
  for(const j of labLocks){
    const o=m.a[j];c.strokeStyle="#325cbf";c.strokeRect(o.x,o.y,o.w,o.h);
    c.fillStyle="#325cbf";c.fillRect(o.x,o.y,1.4,1.4);
  }
  for(const move of labSelected?.moves||[]){
    const o=m.a[move.i],b=move.next;
    c.strokeStyle="#874412";c.setLineDash([.6,.4]);c.strokeRect(o.x,o.y,o.w,o.h);
    c.setLineDash([]);c.strokeRect(b.x,b.y,b.w,b.h);
  }
  $("labKey").textContent="可扫 "+areaText(grid.total)+" · 蓝框为锁定家具"+(labSelected?" · 绿色新增 "+areaText(added)+" · 红色失去 "+areaText(lost)+" · 虚线为原位":"");
  document.querySelectorAll("#layoutChoices .labChoice").forEach(el=>el.classList.toggle("active",Number(el.dataset.i)===i));
  if($("applyLayout"))$("applyLayout").disabled=!labSelected;
}
function findLayouts(){
  const box=$("layoutChoices");
  if(layoutAudit().open||!g.total){box.textContent="请先检查外墙和充电座位置。";return;}
  labWorker?.terminate();showLayout(null);
  box.textContent="正在逐件试摆，并对比机型库…";
  const worker=labWorker=new Worker("lab-worker.js?v=life36");
  worker.onerror=()=>{if(worker===labWorker)box.textContent="计算失败，请重新比较。";};
  worker.onmessage=({data})=>{
    if(worker!==labWorker)return;
    worker.terminate();labWorker=null;
    if(data.error){box.textContent=data.error;return;}
    labOptions=data.results;
    const first=labOptions.findIndex(Boolean);
    const labels=["仅挪一件","保留机身","只换机身","最大可扫面积"];
    box.innerHTML=labOptions.map((v,i)=>{
      if(!v)return '<p>'+labels[i]+' · 未找到增益</p>';
      const changes=[v.steps?"共移动 "+num(v.steps*m.unit*100)+" cm":"无需移动家具",v.model?.name,...v.moves.map(o=>o.next.k+" #"+(o.i+1)+" 向"+o.dir+"移 "+num(o.step*m.unit*100)+" cm")].filter(Boolean);
      return '<button class="labChoice" data-i="'+i+'" onclick="showLayout('+i+')"><b>+'+areaText(v.gain)+'</b>'+labels[i]+'<small>'+changes.join(" · ")+'</small></button>';
    }).join("")+
      '<p>从最多 24 件家具中逐步试摆至多两件，再比较机型库尺寸。仅估算可扫面积，方案可能相同。请核对门扇和日常通道。</p>'+
      (first<0?"":'<div class="labTools">'+btn("看原图","showLayout(null)")+'<button class="green" id="applyLayout" onclick="applyLayout()">应用并重新仿真</button></div><small>将重建地图，保留探测距离。可在编辑器撤销。</small>');
    if(first>=0)showLayout(first);
  };
  worker.postMessage({plan:m,maxMove:moveBudget,models:catalog,locked:[...labLocks]});
}
function applyLayout(){
  if(!labSelected)return;
  saveEdit();m=layoutVariant(labSelected);
  closeLab();reset();saveDraft();tab(0);start();
}
// Treat adjacent brush frames as one pass; returning across the same cell starts another.
const dustCache=new WeakMap();
function dustAt(dust,grid,r,end,live=false){
  let state=live&&r?dustCache.get(r):null;
  if(!state||state.dust!==dust||state.end>end){
    const left=Float64Array.from(dust,(x,p)=>grid.wall[p]?0:x);
    state={left,dust,end:-1,last:new Int32Array(grid.N).fill(-2),initial:left.reduce((s,v)=>s+v,0),clean:0};
    if(live&&r)dustCache.set(r,state);
  }
  const {left,last}=state;
  for(let j=state.end+1;j<=end;j++){
    const [p,,,,,back,,,,skip]=r.frames[j];
    if(back)continue;
    for(const d of grid.brush){
      const v=p+d;
      if(!left[v]||skip?.includes(v))continue;
      if(last[v]!==j-1){state.clean+=.8*left[v];left[v]*=.2;}
      last[v]=j;
    }
  }
  state.end=end;
  return state;
}
function drawDust(c,left,width){
  left.forEach((v,p)=>{
    if(v<.01)return;
    c.fillStyle=v>=2.9?"#b32c21db":v>=1.9?"#ee6a23d9":v>=.99?"#ffb91bbd":v>=.2?"#ffb91b66":"#ffb91b33";
    c.fillRect(p%width,Math.floor(p/width),1,1);
  });
}
function dustScore(dust,grid,r){
  const {left,initial}=dustAt(dust,grid,r,r?r.frames.length-1:-1);
  let rest=0,heavy=0,hit=0;
  left.forEach((x,i)=>{
    rest+=x;
    if(dust[i]===3&&!grid.wall[i]){heavy++;if(x<3)hit++;}
  });
  return {left,initial,rest,rate:initial?100*(initial-rest)/initial:0,focus:heavy?num(100*hit/heavy)+"%":"—"};
}
function dustReportRows(){
  return runs.map((r,i)=>{
    const d=dustScore(m.dust,g,r),energy=r.frames.at(-1)[4];
    const early=mode===2?dustAt(m.dust,g,r,frame(r,300)):null;
    const speed=early&&early.initial?"前 5 分钟清除 "+num(100*early.clean/early.initial)+"% · ":"";
    return '<button class="labChoice" onclick="openLab(1);showDust('+i+')"><b>清除 '+num(d.rate)+'%</b>'+names[r.id]+'<small>'+speed+'重尘区覆盖 '+d.focus+' · 残留 '+num(d.rest)+' 单位 · 每 1% 模拟电量清除 '+(energy?num((d.initial-d.rest)/energy):"—")+' 单位 · 查看残留图 →</small></button>';
  }).join("");
}
function labReport(){
  const has=m.dust&&dustScore(m.dust,g).initial;
  return '<section class="card labReport"><div class="row spread"><h2>'+(has?"模拟污物清除率":"家庭实验室")+'</h2>'+labLinks()+'</div>'+
    (has?dustReportRows()+'<small>每次独立经过假设清除 80% 剩余灰尘。按仿真路径估算，不计入下方路线综合评分。</small>':'<small>试着调整两件家具，或画出容易积灰的地方，比较三条路线实际扫过哪些重点区域。</small>')+'</section>';
}
function dustTools(){
  $("labSide").innerHTML='<h3>在地图上涂出积灰区域</h3><div class="labTools" id="pens">'+["橡皮","轻尘","普通","重尘"].map((x,i)=>btn(x,"labPen="+i+";showDust(-1)")).join("")+'</div>'+
    '<div class="labTools">'+btn("餐桌碎屑","dustPreset(1)")+btn("沙发毛发","dustPreset(2)")+btn("全屋浮尘","dustPreset(3)")+btn("撤销","undoDust()")+btn("清空","dustPreset(0)")+'</div>'+
    '<p>预设可以叠加，灰尘量从轻到重为 1、2、3 单位。假设每次独立经过清除剩余量的 80%，折返充电途中不清扫。</p>'+
    '<div id="dustChoices"></div><div class="labTools">'+btn("查看初始分布","showDust(-1)")+
    btn(mode===2?"保存并重跑灰尘策略":runs.length?"保存并查看成绩":"保存并开始仿真","applyDust()","green")+'</div><small>灰尘跟随地面位置，不改变规划路线。墙体和封闭家具占用的区域不计入统计。关闭将放弃未保存的涂画。</small>';
  const cv=$("labMap");
  let last=null;
  function mark(e){
    const [x,y]=labPoint(e),[a,b]=last||[x,y],n=Math.max(1,Math.abs(x-a),Math.abs(y-b));
    if(x<0||y<0||x>=g.W||y>=g.H){last=null;return;}
    for(let i=1;i<=n;i++)dustCircle(Math.round(a+(x-a)*i/n),Math.round(b+(y-b)*i/n),Math.max(1,Math.round(.38/m.unit)),labPen);
    last=[x,y];
    showDust(-1,false);
  }
  cv.onpointerdown=e=>{
    if(!e.isPrimary)return;
    cv.setPointerCapture(e.pointerId);dustSnapshot();last=null;mark(e);
  };
  cv.onpointermove=e=>{if(cv.hasPointerCapture(e.pointerId))mark(e);};
  cv.onpointerup=cv.onpointercancel=()=>{last=null;showDust(-1);};
  showDust(-1);
}
function dustSnapshot(){
  labUndo.push(labDust.slice());
  if(labUndo.length>30)labUndo.shift();
}
function undoDust(){
  if(labUndo.length)labDust=labUndo.pop();
  showDust(-1);
}
function dustCircle(x,y,r,w){
  for(let j=Math.max(0,y-r);j<=Math.min(g.H-1,y+r);j++)
    for(let i=Math.max(0,x-r);i<=Math.min(g.W-1,x+r);i++){
      const p=j*g.W+i;
      if(!g.wall[p]&&!labOutside[p]&&Math.hypot(i-x,j-y)<=r)labDust[p]=w;
    }
}
function dustPreset(i){
  const objects=m.a.filter(o=>o.k===(i===1?"餐桌":"沙发"));
  if((i===1||i===2)&&!objects.length){$("labKey").textContent="户型中没有对应家具，请手动涂画。";return;}
  dustSnapshot();
  if(!i)labDust.fill(0);
  else if(i===3)labDust=labDust.map((w,p)=>g.wall[p]||labOutside[p]?0:Math.max(w,1));
  else for(const o of objects)
    for(let x=o.x;x<o.x+o.w;x++)for(let y=o.y;y<o.y+o.h;y++)
      dustCircle(x,y,Math.max(1,Math.round(.55/m.unit)),3);
  showDust(-1);
}
function showDust(i,refresh=true){
  labView=i;
  const c=labCanvas(),d=dustScore(labDust,g,runs[i]);
  drawDust(c,d.left,g.W);
  $("labKey").textContent=(i<0?"初始灰尘 "+num(d.initial)+" 单位":names[runs[i].id]+" · 剩余 "+num(d.rest)+" 单位")+"　深红为重尘，浅黄为轻尘或少量残留";
  document.querySelectorAll("#pens button").forEach((el,j)=>el.classList.toggle("active",j===labPen));
  if(refresh)$("dustChoices").innerHTML=mode===2&&(!runs.length||labDust.some((v,p)=>v!==m.dust?.[p]))?"保存后将按照新灰尘分布重新规划。":!runs.length?"":!d.initial?"请先添加灰尘。":runs.map((r,j)=>{
    const score=dustScore(labDust,g,r);
    return btn("<b>"+num(score.rate)+"%</b>"+names[r.id]+"<small>重尘覆盖 "+score.focus+" · 查看残留图</small>","showDust("+j+")","labChoice"+(i===j?" active":""));
  }).join("");
}
function applyDust(){
  if(labDust.some(Boolean))m.dust=labDust.slice();else delete m.dust;
  $("dustToggle").checked=true;
  saveDraft();closeLab();
  if(mode===2){cancel();tab(0);if(m.dust?.some((v,i)=>v&&!g.wall[i]))start();else msg("请先绘制灰尘。");}
  else if(runs.length)tab(2);
  else{tab(0);start();}
}
