names.push("重污优先","智能复扫","清洁收益优先");
const insightCache=new WeakMap();
let proximity,sectionIndex=-1,sectionTrial=null,sectionFixture=-1;
function indexFurniture(){
  const nearest=new Int32Array(g.N).fill(-1),distance=new Float32Array(g.N).fill(Infinity),items=[];
  m.a.forEach((o,i)=>{
    if(!o.under||!Object.hasOwn(gaps,o.k))return;
    items.push(i);
    const range=Math.ceil(.6/g.unit+g.radius);
    for(let y=Math.max(0,o.y-range);y<Math.min(g.H,o.y+o.h+range);y++)
      for(let x=Math.max(0,o.x-range);x<Math.min(g.W,o.x+o.w+range);x++){
        const dx=Math.max(o.x-x-.5,x+.5-o.x-o.w),dy=Math.max(o.y-y-.5,y+.5-o.y-o.h);
        const d=Math.max(dx,dy)<0?Math.max(dx,dy):Math.hypot(Math.max(0,dx),Math.max(0,dy));
        const v=y*g.W+x;
        if(d<distance[v]&&d<=range){distance[v]=d;nearest[v]=i;}
      }
  });
  proximity={grid:g,nearest,distance,items};
  sectionIndex=sectionFixture=-1;sectionTrial=null;
}
function decisionEvents(r){
  if(insightCache.has(r))return insightCache.get(r);
  const events=[],seen=new Set();
  function add(t,text,key=text){
    if(!seen.has(key)){events.push({t,text});seen.add(key);}
  }
  const {nearest,distance}=proximity;
  for(const f of r.frames){
    const [p,t]=f,i=nearest[p],o=m.a[i];
    if(o&&!f[5]){
      if(distance[p]<0)add(t,"进入"+o.k+" #"+(i+1)+"底部");
      else if(clearance(o,m)<0 && distance[p]<=g.radius+1)add(t,o.k+" #"+(i+1)+" 净空不足");
    }
    if(f[10])add(t,f[10]);
    if(f[7]?.includes("等待"))add(t,"等待通道恢复");
    if(f[7]?.includes("复扫"))add(t,"返回残留区");
    if(f[7]==="返回充电座")add(t,"开始返航");
  }
  if(r.box&&r.detected>=0)add(r.frames[r.detected][1],"发现纸箱");
  for(const e of r.log||[])if(/发现|等待|规划/.test(e.text))add(e.t,e.text,e.t+e.text);
  add(r.frames.at(-1)[1],r.reason);
  events.sort((a,b)=>a.t-b.t);
  insightCache.set(r,events);
  return events;
}
function slowEvent(j){
  const r=runs[chosen];
  if(!r)return;
  const e=decisionEvents(r)[j];
  at=Math.max(0,e.t-1.5);
  $("speed").value="0.5×";
  sectionIndex=-1;sectionTrial=null;sectionFixture=-1;
  $("sectionSelect").value=-1;
  playing=true;
  controls();paint();
  $("maps").scrollIntoView({block:"center"});
}
function previewGap(value){
  const input=$("sectionGap");
  if(!input.checkValidity()||!input.value)return;
  playing=false;controls();
  sectionIndex=sectionFixture;
  $("sectionSelect").value=sectionIndex;
  sectionTrial=+value;
  paint();
}
function commitGap(){
  if(sectionTrial===null||!$("sectionGap").reportValidity())return;
  saveEdit();
  const o=m.a[sectionIndex];
  o.gap=sectionTrial;delete o.measured;
  const restart=!!runs.length;
  reset();saveDraft();tab(0);
  if(restart)start();
}
function renderInsight(r){
  const el=$("insight"),newGrid=proximity?.grid!==g;
  if(newGrid)indexFurniture();
  if(newGrid||el.run!==r){
    const open=el.querySelector("details")?.open;
    el.run=r;
    el.innerHTML='<div class="decisionGrid"><div id="profileArt"></div><div><small id="intentName"></small><div id="intentText"></div><div id="gapStatus"></div></div></div>'+
      '<details><summary>调整家具净空'+(r?" · 关键事件慢放":"")+'</summary><div class="profileTools"><select id="sectionSelect" aria-label="选择家具剖视" onchange="sectionIndex=+this.value;sectionTrial=null;sectionFixture=-1;paint()">'+opt("自动跟随机器人",-1)+proximity.items.map(i=>opt(m.a[i].k+" #"+(i+1),i)).join("")+'</select>'+
      '<label>净空 <input id="sectionGap" type="number" min="0" max="200" step=".1" required oninput="previewGap(this.value)"> cm</label>'+
      '<button id="applyGap" onclick="commitGap()">应用'+(r?"并重跑":"")+'</button>'+btn("还原预览","sectionTrial=null;sectionFixture=-1;paint()")+'</div>'+
      '<small>修改仅预览高度。应用后重建地图，清除原有探索图，可在编辑器撤销。</small>'+
      (r?'<p>点击从事件前 1.5 秒开始以 0.5× 播放</p><div class="lifeLog">'+decisionEvents(r).map((e,j)=>btn("<time>"+stamp(e.t)+"</time>"+e.text,"slowEvent("+j+")")).join("")+"</div>":"")+'</details>';
    $("sectionSelect").value=sectionIndex;
    el.querySelector("details").open=!!open;
    sectionFixture=-1;
  }
  const j=r?frame(r):0,f=r?.frames[j],p=f?.[0]??g.dock;
  const i=sectionIndex>=0?sectionIndex:proximity.nearest[p];
  const o=m.a[i],near=i>=0&&proximity.nearest[p]===i;
  const active=sceneAt(r,at);
  $("intentName").textContent=names[mode*3+chosen]+" · "+(r?stamp(at):"待启动");
  $("intentText").textContent=!r?"启动后查看实时决策":j===r.frames.length-1?r.reason:
    (f[10]||f[7]||"更新路线")+(active?" · "+active.label+"在场":"");
  const art=$("profileArt");
  art.hidden=!o;
  el.querySelector(".decisionGrid").classList.toggle("noProfile",!o);
  $("sectionGap").disabled=!o;
  $("applyGap").disabled=sectionTrial===null;
  if(!o){$("gapStatus").textContent=proximity.items.length?"靠近家具时自动显示侧面剖视，也可手动选择。":"当前户型没有四脚支撑家具。";sectionFixture=-1;$("sectionGap").value="";return;}
  const gap=sectionTrial??o.gap??gaps[o.k],h=m.height??9.5,margin=m.margin??.5;
  const diff=clearance({...o,gap},m);
  if(sectionFixture!==i){$("sectionGap").value=gap;sectionFixture=i;}
  const inside=near&&proximity.distance[p]<0;
  $("gapStatus").textContent=(sectionTrial!==null?"试调 · ":"")+o.k+" #"+(i+1)+" 净空 "+gap+" cm · 机高 "+h+" + 余量 "+margin+" cm · "+
    (diff<0?"差 "+Number((-diff).toFixed(2))+" cm":inside&&sectionTrial===null?"已进入":"高度满足，仍需避开支脚");
  const scale=Math.min(4,65/Math.max(gap,h+margin,1)),floor=87,top=floor-h*scale,y=floor-gap*scale;
  const pose=r?robotPose(r,j,at,g):{x:p%g.W+.5,y:Math.floor(p/g.W)+.5};
  const edge=Math.max(o.x-pose.x,pose.x-o.x-o.w,o.y-pose.y,pose.y-o.y-o.h);
  const x=diff<0?Math.max(3,Math.min(50,50-(edge-g.radius)*9)):near?Math.max(3,Math.min(132,80-edge*13)):99;
  const color=diff<0?"#b64c2b":"#137b67";
  const sofa=o.k==="沙发",bed=o.k==="床",cabinet=o.k.endsWith("柜");
  const furniture=sofa||bed?
    '<rect x="119" y="'+(y-10)+'" width="99" height="10" rx="3" fill="#426768"/><rect x="120" y="'+(y-17)+'" width="94" height="9" rx="4" fill="#86b2a5"/><rect x="196" y="'+(y-22)+'" width="22" height="17" rx="4" fill="#56867e"/>'+
    (sofa?'<rect x="119" y="'+(y-22)+'" width="13" height="18" rx="4" fill="#56867e"/>':'<rect x="172" y="'+(y-22)+'" width="24" height="6" rx="3" fill="#fdfdf7"/>'):
    '<rect x="119" y="'+(y-10)+'" width="99" height="10" rx="3" fill="#a37952"/><rect x="121" y="'+(y-9)+'" width="95" height="5" rx="2" fill="#d9b387"/>'+
    (cabinet?'<rect x="120" y="'+(y-22)+'" width="97" height="15" rx="2" fill="#bf966c"/><path d="M160 '+(y-15)+'h15" stroke="#614631" stroke-width="2"/>':"");
  const bodyHeight=h*scale;
  art.innerHTML='<svg viewBox="0 0 220 99" width="100%" role="img" aria-label="家具净空侧视示意，横向不按比例">'+
    furniture+'<path d="M211 '+y+'V87" stroke="#866244" stroke-width="6"/><path d="M1 88H218" stroke="#91aaa0" stroke-width="2"/>'+
    '<g transform="translate('+x+' '+top+') scale(1 '+bodyHeight/30+')">'+
    '<rect x="7" y="23" width="12" height="7" rx="3" fill="#213f40"/><rect x="45" y="23" width="12" height="7" rx="3" fill="#213f40"/>'+
    '<rect x="25" width="19" height="8" rx="3" fill="'+color+'"/><rect y="6" width="65" height="21" rx="6" fill="'+color+'"/>'+
    '<rect x="2" y="7" width="61" height="7" rx="3" fill="#fffdf1"/><rect x="42" y="16" width="19" height="6" rx="3" fill="#173237"/><circle cx="55" cy="19" r="1.8" fill="#87ebc9"/></g>'+
    '<path d="M'+x+' '+(top-margin*scale)+'h65" stroke="'+color+'" stroke-dasharray="3 2"/>'+
    '<path d="M115 '+y+'h-6v'+(gap*scale)+'h6" stroke="'+color+'" fill="none"/><text x="4" y="14" font-size="11" fill="'+color+'">侧视示意</text></svg>';
}
