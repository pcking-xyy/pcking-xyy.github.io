let wallMode=0, stroke=null;
const wallTools=["选择","直线墙","框房间","开门","橡皮擦"];
function wallBar(){
  $("wallBar").innerHTML='<div class="row">'+wallTools.map((label,i)=>
    btn(label,"setWallMode("+i+")",wallMode===i&&!measure&&!placement?"green":"")).join("")+
    btn("＋ 快速布置","openPlacement()",placement?"green":"placementEntry")+
    btn("↶ 撤销","undo()")+(src?btn("提取双线墙","traceWalls()"):"")+btn("清空墙线","clearWalls()","link")+
    "</div><small>"+(measure?"点选标定线两端": [
      "W 画墙 · B 框房间 · D 开门 · E 擦墙 · Esc 返回选择",
      "拖动画水平或竖直墙，松手后可继续画。端点自动贴近已有墙线。",
      "从一个角拖到对角，一次画出四面墙。可沿原图框出外墙。",
      "点墙开约 0.8 米的门，也可以沿墙拖出需要的宽度。",
      "沿墙拖动擦除，保留家具。Ctrl + Z 撤销上一步。"
    ][wallMode])+"</small>";
  renderPlacement();
}
function setWallMode(i){
  placement=null;
  wallMode=i;
  stroke=sel=measure=drag=null;
  erase=false;
  editor();
  paint();
}
function clearWalls(){
  if(!confirm("清空墙线，保留原图和家具？此操作可撤销。"))return;
  saveEdit();
  m.a=m.a.filter(o=>o.k!=="墙体");
  setWallMode(2);
  commit();
}
function wallPoint([x,y]){
  x=Math.min(m.W-1,Math.max(0,Math.floor(x)));
  y=Math.min(m.H-1,Math.max(0,Math.floor(y)));
  if(wallMode<=2){
    let sx=x,sy=y,bx=2,by=2;
    for(const o of m.a){
      if(o.k!=="墙体")continue;
      if(y>=o.y-2 && y<=o.y+o.h+1 && o.w<=3 && Math.abs(o.x-x)<bx){
        bx=Math.abs(o.x-x);sx=o.x;
      }
      if(x>=o.x-2 && x<=o.x+o.w+1 && o.h<=3 && Math.abs(o.y-y)<by){
        by=Math.abs(o.y-y);sy=o.y;
      }
    }
    return [sx,sy];
  }
  return [x,y];
}
function wallRects(){
  let [x,y]=stroke.start,[u,v]=stroke.end;
  const left=Math.min(x,u),top=Math.min(y,v),w=Math.abs(x-u)+1,h=Math.abs(y-v)+1;
  if(wallMode===2)return [[left,top,w,1],[left,top+h-1,w,1],[left,top,1,h],[left+w-1,top,1,h]];
  if(wallMode===1)return [w>=h?[left,y,w,1]:[x,top,1,h]];
  const r=wallMode===3 && Math.max(w,h)<=2?Math.round(.4/m.unit):1;
  return [[left-r,top-r,w+2*r,h+2*r]];
}
function wallPreview(cv){
  paint();
  const c=cv.getContext("2d");
  c.fillStyle=wallMode<3?"#03946acc":"#e04f42b3";
  for(const rect of wallRects())c.fillRect(...rect);
}
function finishWall(){
  const parts=wallRects();
  stroke=null;
  if(wallMode===2 && (parts[0][2]<3 || parts[2][3]<3))return paint();
  let next=m.a.slice();
  if(wallMode<3){
    for(const rect of parts) next.push(item("墙体",...rect));
  }else{
    const [x,y,w,h]=parts[0];
    next=[];
    for(const o of m.a){
      const l=Math.max(o.x,x),r=Math.min(o.x+o.w,x+w),t=Math.max(o.y,y),b=Math.min(o.y+o.h,y+h);
      if(o.k!=="墙体" || l>=r || t>=b){next.push(o);continue;}
      for(const rect of [[o.x,o.y,o.w,t-o.y],[o.x,b,o.w,o.y+o.h-b],[o.x,t,l-o.x,b-t],[r,t,o.x+o.w-r,b-t]])
        if(rect[2] && rect[3])next.push(item("墙体",...rect));
    }
    if(next.every((o,i)=>o===m.a[i]) && next.length===m.a.length)return paint();
  }
  saveEdit();
  m.a=next;
  commit();
}

// Detect two parallel strokes before downsampling the source to the navigation grid.
function doubleLines(image,W,H){
  const c=document.createElement("canvas"),s=8;
  c.width=W*s;c.height=H*s;
  const ctx=c.getContext("2d");
  ctx.fillStyle="white";ctx.fillRect(0,0,c.width,c.height);
  ctx.drawImage(image,0,0,c.width,c.height);
  const rgb=ctx.getImageData(0,0,c.width,c.height).data;
  const lum=Uint8Array.from({length:c.width*c.height},(_,i)=>
    (rgb[i*4]+rgb[i*4+1]+rgb[i*4+2])/3);
  const walls=[];
  for(const vertical of [false,true]){
    const length=vertical?c.height:c.width, depth=vertical?c.width:c.height;
    const at=(x,y)=>lum[vertical?x*c.width+y:y*c.width+x];
    const runs=[];
    for(let y=1;y<depth-1;y++){
      let start=-1,last=-1;
      for(let x=0;x<length+3;x++){
        if(x<length && at(x,y)<213){
          if(start<0)start=x;
          last=x;
        }else if(start>=0 && x-last>=3){
          if(last-start>=32)runs.push({start,last,y});
          start=-1;
        }
      }
    }
    for(let i=0;i<runs.length;i++){
      const a=runs[i];
      for(let j=i+1;j<runs.length;j++){
        const b=runs[j],gap=b.y-a.y;
        if(gap>11)break;
        if(gap<5)continue;
        const from=Math.max(a.start,b.start),to=Math.min(a.last,b.last);
        if(to-from<32)continue;
        let evidence=0;
        for(let x=from;x<=to;x++){
          if(at(x,Math.floor((a.y+b.y)/2))>Math.max(at(x,a.y),at(x,b.y))+14)evidence++;
        }
        if(evidence<(to-from)*.60)continue;
        const pos=Math.floor((a.y+b.y)/2/s);
        const start=Math.max(0,Math.floor(from/s)-1),end=Math.min(length/s-1,Math.floor(to/s)+1);
        const other=walls.find(o=>o.vertical===vertical && Math.abs(o.pos-pos)<=1 && start<=o.end+1 && end>=o.start-1);
        if(other){other.start=Math.min(start,other.start);other.end=Math.max(end,other.end);}
        else walls.push({vertical,pos,start,end});
      }
    }
  }
  if(walls.filter(o=>o.vertical).length<2 || walls.filter(o=>!o.vertical).length<2)return [];
  // Close window breaks only when four long sides support a rectangular envelope.
  const sides=walls.filter(o=>o.vertical && o.end-o.start>H*.42).sort((a,b)=>a.pos-b.pos);
  const left=sides[0],right=sides.at(-1);
  if(left && right.pos-left.pos>W*.45 && Math.abs(left.start-right.start)<=2 &&
     Math.abs(left.end-right.end)<=2){
    for(const y of [left.start,left.end]){
      const level=walls.filter(o=>!o.vertical && Math.abs(o.pos-y)<=2);
      if(level.some(o=>o.start<=left.pos+2) && level.some(o=>o.end>=right.pos-2)){
        level[0].start=left.pos;
        level[0].end=right.pos;
      }
    }
  }
  for(let i=walls.length-1;i>=0;i--){
    const a=walls[i];
    const other=walls.find((b,j)=>j<i && b.vertical===a.vertical && b.pos===a.pos &&
      a.start<=b.end+1 && a.end>=b.start-1);
    if(other){
      other.start=Math.min(other.start,a.start);
      other.end=Math.max(other.end,a.end);
      walls.splice(i,1);
    }
  }
  // Ignore short duplicate edges alongside an existing longer wall.
  const clean=walls.filter(a=>!walls.some(b=>b!==a && a.vertical===b.vertical &&
    Math.abs(a.pos-b.pos)<=2 && b.end-b.start>2*(a.end-a.start) &&
    b.start<=a.start && b.end>=a.end));
  for(const a of clean){
    for(const b of clean){
      if(a.vertical===b.vertical || a.pos<b.start-1 || a.pos>b.end+1)continue;
      if(Math.abs(b.pos-a.start)<=1)a.start=b.pos;
      if(Math.abs(b.pos-a.end)<=1)a.end=b.pos;
    }
  }
  return clean.map(({vertical,pos,start,end})=>vertical?
    item("墙体",pos,start,1,end-start+1):item("墙体",start,pos,end-start+1,1));
}
function traceWalls(){
  const walls=doubleLines(src,m.W,m.H);
  if(!walls.length)return msg("未找到足够的平行线，请用框房间和直线墙描图。");
  if(!confirm("用双线识别结果替换墙线？家具和原图保留，可撤销。"))return;
  saveEdit();
  m.a=[...walls,...m.a.filter(o=>o.k!=="墙体")];
  setWallMode(0);
  commit();
  msg("已提取双线墙。请核对外墙、窗户和门洞，按 Ctrl + Z 可撤销。");
}
