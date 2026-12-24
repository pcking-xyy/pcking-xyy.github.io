let placement=null;
const clutterTypes=["纸箱","拖鞋","电线","玩具","宠物碗","垃圾桶","盆栽","椅子"];
function openPlacement(){
  wallMode=0;stroke=sel=measure=drag=null;erase=false;
  placement={mode:0,type:"纸箱",quantity:10,density:8,byArea:false,preview:[],placed:0};
  editor();paint();
  if($("placementBar").getBoundingClientRect().top<0)$("placementBar").scrollIntoView({block:"start"});
}
function placementMask(plan,grid){
  const {W,H}=plan,blocked=exteriorCells(plan),open=!!blocked[grid.dock];
  if(open)blocked.fill(0);
  function mark(x,y,w,h){
    for(let j=Math.max(y,0);j<Math.min(H,y+h);j++)
      for(let i=Math.max(x,0);i<Math.min(W,x+w);i++)blocked[j*W+i]=1;
  }
  for(const o of plan.a){
    if(o.k==="地毯")continue;
    const pad=o.k==="充电座"?Math.ceil(grid.radius)+1:0;
    mark(o.x-pad,o.y-pad,o.w+2*pad,o.h+2*pad);
  }
  for(const o of plan.openings||[])mark(o.x,o.y,o.w,o.h);
  for(const gap of doorGaps(plan))for(const p of gap.cells)mark(p%W-1,Math.floor(p/W)-1,3,3);
  return {blocked,open,mark};
}
function fitsPlacement(o,mask,b){
  if(o.x<b.x||o.y<b.y||o.x+o.w>b.x+b.w||o.y+o.h>b.y+b.h)return false;
  for(let j=o.y;j<o.y+o.h;j++)for(let i=o.x;i<o.x+o.w;i++)
    if(mask.blocked[j*m.W+i])return false;
  return true;
}
function placementRegion(){
  return placement.mode===2?placement.region:{x:0,y:0,w:m.W,h:m.H};
}
function scatterItems(){
  const s=placement,b=placementRegion();
  s.preview=[];s.hover=null;s.start=null;
  if(!b||!s.mode)return;
  const mask=placementMask(m,g);
  if(mask.open&&s.mode===1){s.info="外墙未封闭，请先补墙，或使用框选限定范围。";return;}
  const spots=[];
  for(let y=b.y;y<b.y+b.h;y++)for(let x=b.x;x<b.x+b.w;x++)
    if(!mask.blocked[y*m.W+x])spots.push([x,y]);
  const types=s.type==="混合"?clutterTypes:[s.type],limit=Math.min(100,6500-m.a.length);
  const available=spots.length;
  const goal=s.byArea?Math.max(1,Math.round(available*s.density/100)):s.quantity;
  let area=0;
  while(spots.length && s.preview.length<limit && (s.byArea?area:s.preview.length)<goal){
    const n=Math.floor(Math.random()*spots.length),[x,y]=spots[n];
    spots[n]=spots.at(-1);spots.pop();
    if(mask.blocked[y*m.W+x])continue;
    const first=Math.floor(Math.random()*types.length);
    for(let i=0;i<types.length;i++){
      const o=item(types[(first+i)%types.length],x,y);
      if(o.w!==o.h&&Math.random()<.5){[o.w,o.h]=[o.h,o.w];o.angle=90;}
      if(!fitsPlacement(o,mask,b))continue;
      s.preview.push(o);area+=o.w*o.h;mask.mark(x,y,o.w,o.h);
      break;
    }
  }
  s.info=(mask.open?"外墙未封闭，请核对范围。":"")+"预览 "+s.preview.length+" 件 · 占可布置空地 "+num(available?100*area/available:0)+"%"+
    ((s.byArea?area:s.preview.length)<goal?" · 已达到空间或数量限制":"")+" · 确认后写入户型";
}
function refreshPlacement(){
  scatterItems();renderPlacement();paint();
}
function choosePlacement(n){
  placement.mode=n;
  if(n!==2)placement.region=null;
  refreshPlacement();
}
function renderPlacement(){
  const bar=$("placementBar"),s=placement;
  bar.hidden=!s;
  if(!s){bar.innerHTML="";return;}
  const list=["连续放置","全屋随机","框选随机"];
  bar.innerHTML='<div class="row"><select aria-label="布置物品" id="placeType" onchange="placement.type=this.value;refreshPlacement()">'+
    [...clutterTypes,"混合"].map(t=>opt(t,t)).join("")+'</select>'+
    list.map((t,i)=>btn(t,"choosePlacement("+i+")",s.mode===i?"green":"")).join("")+
    btn("退出","setWallMode(0)","link")+'</div>'+
    (s.mode?'<div class="row placeCount"><label>数量 <input id="placeCount" type="number" min="1" max="100" value="'+s.quantity+'" onchange="if(this.value&&this.checkValidity()){placement.quantity=+this.value;placement.byArea=false;refreshPlacement()}else this.value=placement.quantity"></label>'+
      [5,10,20].map(n=>btn(n+" 件","placement.quantity="+n+";placement.byArea=false;refreshPlacement()",!s.byArea&&s.quantity===n?"picked":"")).join("")+
      '<label class="density">按密度 <input type="range" id="placeDensity" min="1" max="25" value="'+s.density+'" oninput="updateDensity(this.value)"><output id="densityValue">'+(s.byArea?s.density+"%":"关闭")+'</output></label></div>':"")+
    '<div class="row spread"><small id="placeInfo" role="status"></small>'+
    (s.mode?'<div class="row">'+btn("换一批","refreshPlacement()")+'<button id="placeApply" class="green" onclick="applyBatch()">确认添加</button></div>':"")+'</div>';
  $("placeType").value=s.type;
  placementStatus();
}
function placementStatus(){
  const s=placement;
  $("placeInfo").textContent=!s.mode?"点击地图连续放置，Esc 退出 · 本次已放 "+s.placed+" 件":
    placementRegion()?s.info:"在地图上按住并拖出矩形，松开后预览。";
  if(s.mode){
    $("placeApply").disabled=!s.preview.length;
    if(s.byArea)$("placeCount").value=s.preview.length||"";
  }
}
function updateDensity(value){
  placement.byArea=true;placement.density=+value;
  $("densityValue").textContent=value+"%";
  document.querySelectorAll(".placeCount .picked").forEach(b=>b.classList.remove("picked"));
  scatterItems();placementStatus();paint();
}
function applyBatch(){
  if(!placement?.preview.length)return;
  const a=placement.preview;
  saveEdit();m.a.push(...a);commit();
  msg("已添加 "+a.length+" 件障碍物，可按 Ctrl + Z 一次撤销整批。");
}
function placeAt(x,y){
  const s=placement;
  const type=s.type==="混合"?(s.random??=clutterTypes[Math.floor(Math.random()*clutterTypes.length)]):s.type;
  const o=item(type,0,0);
  o.x=Math.round(x-o.w/2);o.y=Math.round(y-o.h/2);
  const mask=s.mask??=placementMask(m,g);
  return {o,ok:fitsPlacement(o,mask,placementRegion())};
}
function placementDown(cv,e,x,y){
  const s=placement;
  if(s.mode===1)return;
  if(s.mode===2){
    s.start=wallPoint([x,y]);s.preview=[];s.region=null;
    cv.setPointerCapture(e.pointerId);placementStatus();paint();return;
  }
  const {o,ok}=placeAt(x,y);
  if(m.a.length>=6500){$("placeInfo").textContent="户型已达物品数量上限。";return;}
  if(!ok){$("placeInfo").textContent="位置不够，请避开家具、墙体、门洞和充电座。";return;}
  saveEdit();m.a.push(o);s.placed++;s.mask=s.random=s.hover=null;commit(true);
}
function placementMove(cv,point){
  const s=placement;
  if(s.start){
    const [x,y]=s.start,[u,v]=wallPoint(point);
    s.region={x:Math.min(x,u),y:Math.min(y,v),w:Math.abs(x-u)+1,h:Math.abs(y-v)+1};
  }else if(!s.mode)s.hover=placeAt(...point);
  else return;
  paint();
}
function placementUp(e,point){
  if(!placement.start)return;
  if(e.type==="pointercancel")placement.region=null;
  else placementMove(e.currentTarget,point);
  refreshPlacement();
}
function paintPlacement(cv){
  const c=cv.getContext("2d"),s=placement;
  c.save();
  c.setTransform(cv.width/m.W,0,0,cv.height/m.H,0,0);
  function outline(o,color,shade){
    c.strokeStyle=color;c.lineWidth=.26;
    if(shade){c.fillStyle=shade;c.fillRect(o.x,o.y,o.w,o.h);}
    c.strokeRect(o.x,o.y,o.w,o.h);
  }
  if(s.region){
    c.setLineDash([.65,.35]);outline(s.region,"#0b8063","#13876118");c.setLineDash([]);
  }
  for(const o of s.preview)outline(o,"#06845b");
  if(s.hover)outline(s.hover.o,s.hover.ok?"#087457":"#b33523",s.hover.ok?"#27997666":"#dc452966");
  c.restore();
}
