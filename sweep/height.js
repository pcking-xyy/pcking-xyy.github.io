function gapField(title,key,value,min,max,step,handler){
  return '<label>'+title+'<input id="'+key+'" type="number" value="'+value+'" min="'+min+'" max="'+max+'" step="'+step+'" onchange="if(this.value && this.checkValidity()){'+handler+'}else{this.value=this.defaultValue}"></label>';
}
function thresholdPanel(){
  const rise=sel.rise??2,cap=m.climb??2,doors=doorGaps(m);
  const test=raster({...m,a:m.a.filter(o=>o!==sel)});
  const gain=Math.max(0,test.total-g.total);
  return '<div class="hardware">'+
    gapField("门槛高度 (cm)","rise",rise,0,30,.1,"saveEdit();sel.rise=+this.value;commit()")+
    gapField("越障上限 (cm)","editClimb",cap,0,10,.1,"saveEdit();m.climb=+this.value;commit()")+
    '</div><p>'+(rise>cap?"红色 · 还差 "+num(rise-cap)+" cm。仅打通此处预计新增 "+areaText(gain):"绿色 · 高度达标，仍需检查门宽和两侧空间。")+'</p>'+
    (doors.length?'<select aria-label="贴合门洞" onchange="if(this.value!==&quot;&quot;)snapSill(+this.value)"><option value="">贴合指定门洞…</option>'+
      doors.map(({mid,cells},i)=>opt("门洞 "+(i+1)+" · "+(mid%m.W<m.W/2?"左":"右")+(Math.floor(mid/m.W)<m.H/2?"上":"下")+" · "+num(cells.length*m.unit*100)+" cm",i)).join("")+'</select>':"")+
    '<small>越障上限为全户型统一假设。仅模拟单级直角门槛。</small>';
}
function snapSill(i){
  const {cells}=doorGaps(m)[i],p=cells[0],wide=cells[1]===p+1;
  saveEdit();
  Object.assign(sel,{x:p%m.W,y:Math.floor(p/m.W),angle:0,w:wide?cells.length:1,h:wide?1:cells.length});
  commit();
}
function furniturePanel(){
  if(sel?.k==="门槛")return thresholdPanel();
  if(!sel||!Object.hasOwn(gaps,sel.k))return "";
  const o=sel,headroom=clearance(o,m),maxInset=Math.floor((Math.min(o.w,o.h)-1)/2);
  const status=!o.under?"全封闭底座，无法进入":headroom<0?"净空还差 "+num(-headroom)+" cm":
    canEnter(o,g)?"可进入，扣除安全余量后剩 "+num(headroom)+" cm":"净空足够，但机身无法从起点进入";
  return '<div class="clearance"><h3>家具底部</h3>'+
    '<label>支撑结构<select id="support" onchange="saveEdit();sel.under=this.value===&quot;legs&quot;;commit()">'+
    '<option value="legs" '+(o.under?"selected":"")+'>四脚支撑</option><option value="solid" '+(!o.under?"selected":"")+'>全封闭底座</option></select></label>'+
    (o.under?'<div class="hardware">'+gapField("净空 (cm)","gap",o.gap??gaps[o.k],0,200,.1,"saveEdit();sel.gap=+this.value;delete sel.measured;commit()")+
    gapField("四脚内缩 (格)","inset",Math.min(maxInset,o.inset||0),0,maxInset,1,"saveEdit();sel.inset=+this.value;commit()")+'</div>':"")+
    '<p>机身 '+(m.height??9.5)+' cm ＋ 安全余量 '+(m.margin??.5)+' cm</p><b>'+status+'</b><br><small>默认净空为示例，请从地面量到家具底部最低处。</small></div>';
}
function canEnter(o,grid){
  for(let y=o.y;y<o.y+o.h;y++)for(let x=o.x;x<o.x+o.w;x++)
    if(grid.reach[y*grid.W+x])return true;
  return false;
}
function machineControls(){
  const field=(title,key,value,min,max)=>gapField(title,key,value,min,max,key==="height" ? .01 : .1,"hardware(this.id,+this.value)");
  return btn("智能选购 →","openGuide()","link")+btn("真实机型库 →","openCatalog()","link")+'<div class="hardware">'+field("机身直径 (cm)","diameter",m.diameter??35,25,50)+
    '<label>探测距离<select id="range" onchange="hardware(this.id,+this.value)">'+[.8,1.45,2.5].map(x=>opt(x+" m",x)).join("")+'</select></label>'+
    field("机身高度 (cm)","height",m.height??9.5,4,25)+field("安全余量 (cm)","margin",m.margin??.5,0,5)+field("越障上限 (cm)","climb",m.climb??2,0,10)+'</div><small>越障上限为统一假设，在户型编辑中添加门槛。</small>' +
    (view===3?heightPanel():'<div class="row spread"><small>最低净空 '+Number(((m.height??9.5)+(m.margin??.5)).toFixed(2))+' cm</small>'+btn("比较高度","layer(3)","link")+'</div>');
}
function heightPanel(){
  const rows=[...new Set([8,9.5,11,m.height??9.5])].sort((a,b)=>a-b).map(height=>{
    const grid=raster({...m,height});
    const area=grid.target.reduce((n,x,i)=>n+x*grid.beneath[i],0);
    return btn('<span>'+height+' cm</span><b>'+areaText(grid.total)+'</b><span>'+areaText(area)+'</span>',"hardware('height',"+height+")","heightPick"+(height===(m.height??9.5)?" active":""));
  });
  return '<div class="clearance"><b>净空至少 '+Number(((m.height??9.5)+(m.margin??.5)).toFixed(2))+' cm</b>'+
    '<div class="heightPick"><small>机身高度</small><small>可扫面积</small><small>家具下可扫</small></div>'+rows.join("")+
    '<small>点选高度重新计算。面积为理论上限，家具净空需实测。</small></div>';
}
