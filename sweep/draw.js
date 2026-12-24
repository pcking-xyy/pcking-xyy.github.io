const mapBases=new WeakMap();
// Interpolate only between recorded neighbours. Turning precedes travel.
function robotPose(r,idx,time,g) {
  const frame=r.frames[idx], next=r.frames[idx+1], pos=frame[0];
  const sx=p=>g.shift?.[p]===1?.5:0,sy=p=>g.shift?.[p]===2?.5:0;
  let x=pos%g.W+.5+sx(pos), y=Math.floor(pos/g.W)+.5+sy(pos);
  let previous=0;
  for(let i=idx; i>0 && !previous; i--)
    previous=r.frames[i][0]-r.frames[i-1][0];
  const step=next?next[0]-pos:0;
  const angle=d=>Math.atan2(Math.trunc(d/g.W),d%g.W);
  const from=angle(previous||step||-g.W);
  if(!step) return {x,y,heading:from};
  const dx=step%g.W+sx(next[0])-sx(pos),dy=Math.trunc(step/g.W)+sy(next[0])-sy(pos);
  const duration=next[1]-frame[1], turn=Math.max(0,duration-Math.hypot(dx,dy)*g.unit/.3);
  const elapsed=Math.max(0,time-frame[1]);
  const progress=Math.min(1,Math.max(0,(elapsed-turn)/(duration-turn)));
  const arc=angle(step)-from;
  const rotation=turn>1e-6?Math.min(1,elapsed/turn):1;
  const heading=from+Math.atan2(Math.sin(arc),Math.cos(arc))*rotation;
  return {x:x+progress*dx,y:y+progress*dy,heading};
}
function draw(canvas, m, g, r, idx, view, edit, sel, time=at, resolution=15) {
  const c = canvas.getContext("2d"),
    { W, H, a } = m,
    k = Math.min(resolution, 1800 / W),
    u = Math.ceil(W * k),
    v = Math.ceil(H * k);
  if (canvas.width !== u || canvas.height !== v) {
    canvas.width = u;
    canvas.height = v;
  }
  c.setTransform(k, 0, 0, k, 0, 0);
  c.clearRect(0, 0, W, H);
  function rect(x, y, w, h, f, l = 0, s) {
    c.beginPath();
    c.roundRect(x, y, w, h, l);
    c.fillStyle = f;
    c.fill();
    if (s) {
      c.lineWidth = 0.13;
      c.strokeStyle = s;
      c.stroke();
    }
  }
  function dot(x, y, r, f, s) {
    rect(x - r, y - r, r * 2, r * 2, f, r, s);
  }
  function line(x, y, u, v, col, w = 0.1) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  }
  function txt(x, y, t, col, size = 1.74) {
    c.fillStyle = col;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "600 " + size + "px Microsoft YaHei,sans-serif";
    c.fillText(t, x, y);
  }
  const shadow = () => {
    c.shadowColor = "#34291347";
    c.shadowBlur = 0.48 * k;
    c.shadowOffsetY = k * 0.32;
    c.shadowOffsetX = k * 0.23;
  };
  const pose=r && robotPose(r,idx,time,g);
  const activeFurniture=pose&&a.find(o=>clearance(o,m)>=0 && pose.x>=o.x && pose.x<o.x+o.w && pose.y>=o.y && pose.y<o.y+o.h);
  const cached=r && mapBases.get(canvas);
  if(cached && cached.run===r && cached.activeFurniture===activeFurniture && cached.view===view){
    c.drawImage(cached.base,0,0,u/k,v/k);
  }else{
    const wood = "#d2a779",
      oak = "#f1d5ad",
      edge = "#9d866d",
      ivory = "#fffbf3",
      floor = ["#f3e8d6", "#efe3cf", "#eee1cc", "#f4ead8"];
    rect(0, 0, W, H, floor[0]);
    for (let j = 0; j < H; j += 2)
      for (let x = -((j * 3) % 15); x < W; x += 15)
        rect(x, j, 15, 2, floor[(Math.abs(x) + j * 7) % 4], 0, "#e8dac5");
    if (m.n >= 0) {
      for (let [x, y, w, h] of [
        [69, 40, 21, 24],
        [69, 2, 21, 19],
      ]) {
        rect(x, y, w, h, "#e5e8e5");
        for (let t = 0; t < w; t += 4) line(x + t, y, x + t, y + h, "#f9f9f6");
        for (let t = 0; t < h; t += 4) line(x, y + t, x + w, y + t, "#f9f9f6");
      }
    }
    if (edit && src && backdrop) {
      c.globalAlpha = 0.65;
      c.drawImage(src, 0, 0, W, H);
      c.globalAlpha = 1;
    }
    for (let o of a.filter((o) => o.k === "地毯")) {
      rect(o.x, o.y, o.w, o.h, "#aecbc2", 0.6);
      for(let row=1;row<o.h-1;row+=1.25)
        line(o.x+.8,o.y+row,o.x+o.w-.8,o.y+row,"#fff9dd50",.13);
      rect(o.x + 0.6, o.y + 0.6, o.w - 1.2, o.h - 1.2, "#c8dcd0", 0.5, "#fffdfa");
    }
    for (let o of a) {
      let { x, y, w, h, k: t, angle } = o;
      c.save();
      if(o===activeFurniture)c.globalAlpha=.36;
      c.translate(x + w / 2, y + h / 2);
      c.rotate((angle * Math.PI) / 180);
      if (angle % 180) [w, h] = [h, w];
      c.translate(-w / 2, -h / 2);
      shadow();
      const tile = (f, l = 0.35, s = edge) => {
        rect(0.06, 0.06, w - 0.12, h - 0.12, f, l, s);
        c.shadowColor = "transparent";
      };
      if(t==="门槛"){
        const pass=(o.rise??2)<=(m.climb??2);
        tile(pass?"#118862":"#c23c32",.1);
        for(let i=.35;i<w;i+=.7)line(i,.1,i-.2,h-.1,"#ffffffab",.12);
      }
      if (t === "墙体") {
        rect(0, 0, w, h, edit ? "#133b49c9" : "#374750", 0.04);
      }
      if (t === "床") {
        tile("#ae8668");
        rect(0.25, 0.55, w - 0.5, h - 0.8, ivory, 0.5);
        for (let i = 0; i < 2; i++)
          rect(
            0.7 + (i * w) / 2,
            1.1,
            w / 2 - 1.4,
            h * 0.18,
            "#fffdf7",
            0.55,
            "#d6ccbe",
          );
        rect(0.15, h * 0.31, w - 0.3, h * 0.67, "#90b1c7", 0.55);
        rect(0.15, h * 0.3, w - 0.3, 1.7, "#c6d9e6", 0.3);
        rect(0.15, h * 0.79, w - 0.3, 1.1, "#a9c3d5", 0.12);
        for(let i=1;i<5;i++) line(w*i/5,h*.41,w*i/5,h*.97,"#fffaf129",.12);
        rect(.38,h*.40,w-.76,h*.035,"#54758332",.12);
      }
      if (t === "沙发") {
        tile("#567d7c", 0.9, "#507271");
        for (let i = 0; i < 3; i++)
          rect(
            1.2,
            1.4 + ((h - 2.8) / 3) * i,
            w - 1.45,
            (h - 2.8) / 3 - 0.16,
            "#8bb3ac",
            0.55,
          );
        rect(0.3, 0.45, 1.1, h - 0.9, "#a6c6bc", 0.4);
        for (let j of [0.2, h - 1.45])
          rect(0.4, j, w - 0.65, 1.22, "#96bcb3", 0.45);
        rect(1.3, 2.1, 2.4, 2.7, "#ffe6b0", 0.54);
        if(h>12 && w>=5) {
          rect(1.6,h-5.3,2.6,2.7,"#f6ebe1",.55);
          line(2,h-4.4,3.8,h-4.4,"#efb38a",.22);
          line(2,h-3.8,3.8,h-3.8,"#efb38a",.22);
        }
      }
      if (["餐桌", "茶几", "书桌"].includes(t)) {
        tile(oak, 0.7);
        rect(0.43, 0.45, w - 0.86, h - 0.9, "#f5debb", 0.4, "#e7c79e");
        if (t === "餐桌") {
          rect(w / 2 - 1, 0, 2, h, "#d68559");
          dot(w / 2, h / 2, 1.2, ivory);
          dot(w / 2, h / 2, 0.72, "#83a779");
          if(w>=10 && h>=7)
            for(const px of [w*.23,w*.77]) for(const py of [h*.26,h*.74]){
              dot(px,py,1.12,"#fffdf2","#d6bb91");
              dot(px,py,.72,"#eee5d5");
              line(px+1.44,py-.7,px+1.44,py+.7,"#968f7c",.15);
            }
        }
        if (t === "书桌") {
          rect(3, 1, w - 6, 0.75, "#465760", 0.18);
          rect(4, 2.5, w - 8, 1.7, ivory, 0.25);
          dot(w - 1.6, 1.5, 0.69, "#799779");
        }
        if (t === "茶几") {
          rect(1, 2, 3.7, 3, "#789391", 0.15);
          dot(3, h - 2.5, 0.81, ivory);
          dot(3,h-2.5,.53,"#b67a4f");
          if(w>4 && h>6){
            rect(1.4,2.3,2.6,1.9,"#fff4d3",.06);
            line(1.8,2.8,3.6,2.8,"#d59153",.23);
          }
        }
      }
      if (t === "椅子") {
        tile("#ba9167", 0.65);
        rect(0.2, 0.33, w - 0.4, h - 0.77, ivory, 0.6);
        line(0.6, h - 0.48, w - 0.6, h - 0.48, wood, 0.4);
      }
      if (["衣柜", "电视柜", "橱柜"].includes(t)) {
        tile(t === "橱柜" ? "#ffffff" : wood, 0.2);
        for (let j = 0; j < Math.max(w, h); j += 5)
          if (w < h) line(0, j, w, j, edge);
          else line(j, 0, j, h, edge);
        if (t === "电视柜") rect(0.54, 0.9, 0.65, h - 1.8, "#364348");
        if (t === "橱柜" && w < h) {
          rect(1, 2, w - 2, 7, "#49555c");
          for (let j of [4, 7]) dot(w / 2, j, 1.16, "#293942", "#e7e7e7");
          rect(0.65, h - 8, w - 1.3, 6, "#a5b5bc", 0.5);
        }
      }
      if (t === "盆栽") {
        dot(w / 2, h / 2, Math.min(w, h) * 0.45, ivory);
        c.shadowColor = "transparent";
        c.translate(w / 2, h / 2);
        for (let j = 0; j < 9; j++) {
          c.rotate(2.4);
          rect(
            -w * 0.14,
            0,
            w * 0.28,
            h * 0.47,
            ["#47775c", "#81a458", "#619465"][j % 3],
            w * 0.14,
          );
        }
      }
      if(t==="拖鞋"){
        for(const dx of [.03,.54]){
          rect(w*dx,h*.04,w*.43,h*.92,"#265e79",w*.2);
          rect(w*(dx+.04),h*.12,w*.35,h*.72,"#a2d6e7",w*.18);
          rect(w*dx,h*.23,w*.43,h*.29,"#3883ad",w*.09);
        }
      }
      if(t==="电线"){
        c.shadowColor="transparent";
        line(0,h/2,w,h/2,"#36364d",Math.min(.38,h*.55));
        for(const dx of [0,.79])rect(w*dx,.1*h,w*.21,h*.8,"#45465d",.1);
        rect(.81*w,.2*h,.05*w,.6*h,"#ffb24b");
      }
      if(t==="玩具"){
        tile("#d85335",.24);
        for(const px of [.28,.72])for(const py of [.28,.72])
          dot(px*w,py*h,Math.min(w,h)*.135,"#ffbe65","#a94324");
      }
      if(t==="宠物碗"){
        const r=Math.min(w,h)/2;
        dot(w/2,h/2,r*.95,"#16968b","#165451");
        dot(w/2,h/2,r*.75,"#fff4d9");
        dot(w/2,h/2,r*.55,"#ad623e");
      }
      if(t==="垃圾桶"){
        tile("#516071",.65);
        rect(.09*w,.1*h,.82*w,.8*h,"#9baeb5",.4);
        rect(.28*w,.38*h,.44*w,.23*h,"#465965",.18);
        rect(.28*w,.87*h,.44*w,.13*h,"#263546",.1);
      }
      if (t === "纸箱") {
        tile("#c5894e", 0.12);
        rect(w * 0.4, 0, w * 0.2, h, "#ffe0aa");
        line(0, h * 0.5, w, h * 0.5, "#b47642");
      }
      if (t === "充电座") {
        rect(-0.55, 1, 4.1, 2.3, "#23343a", 0.45);
        rect(0.9, 2.6, 1.2, 0.26, "#34ffaa");
      }
      c.restore();
    }
    if(view===3 && !edit || edit && sel?.under){
      for(const o of a){
        if(!Object.hasOwn(gaps,o.k) || (edit && sel!==o))continue;
        const delta=clearance(o,m);
        const color=!o.under?"#34424a":delta<0?"#d55359":!canEnter(o,g)?"#ed8c32":delta<1?"#e8bb39":"#299e74";
        rect(o.x,o.y,o.w,o.h,color+"80",.15,color);
        if(o.under)for(const [x,y] of feet(o))rect(x,y,1,1,"#243940");
        if(o.w>=5 && o.h>=3)txt(o.x+o.w/2,o.y+o.h/2,o.under?o.gap+"":"封闭","#102d2c",1.55);
      }
    }
    if (edit && m.neural) {
      for (let o of m.windows) rect(o.x, o.y, o.w, o.h, "#39a3ecaa");
      for (let o of m.openings) rect(o.x, o.y, o.w, o.h, "#08b78b99");
      if (measure?.length) dot(measure[0], measure[1], 0.8, "#ec5620");
    }
    if (!edit || !src || (m.neural && !backdrop))
      for (let [t, x, y] of m.labels) {
        rect(x - 3, y - 1.43, 6, 2.86, "#ffffffc9", 1.43);
        txt(x, y, t, "#42504d", 1.45);
      }
    if (edit) {
      for (let i = 0; i < g.N; i++)
        if (!g.wall[i] && !g.target[i])
          rect(i % W, (i / W) | 0, 1, 1, "#d44a321c");
      if(g.total)for(const region of layoutAudit().isolated){
        for(const p of region){
          const x=p%W,y=Math.floor(p/W);
          rect(x,y,1,1,"#f097224d");
          if((x+y)%2===0)line(x,y+1,x+1,y,"#bb5c16ad",.16);
        }
      }
      if (sel) {
        c.strokeStyle = "#008465";
        c.lineWidth = 0.37;
        c.strokeRect(sel.x, sel.y, sel.w, sel.h);
      }
    }
    if(r){
      const base=document.createElement("canvas");
      base.width=u;
      base.height=v;
      base.getContext("2d").drawImage(canvas,0,0);
      mapBases.set(canvas,{base,run:r,activeFurniture,view});
    }
  }
  let bot = g.dock;
  if (r) {
    const ct = new Uint16Array(g.N),
      last = new Int32Array(g.N).fill(-2);
    for (let j = 0; j <= idx; j++) {
      let f = r.frames[j];
      bot = f[0];
      if (!f[5])
        for (let d of g.brush) {
          let i = bot + d;
          if(f[9]?.includes(i))continue;
          if (last[i] !== j - 1) ct[i]++;
          last[i] = j;
        }
    }
    if(view!==3)for (let i = 0; i < g.N; i++) {
      if (r.seenAt[i] === -1 || r.seenAt[i] > idx)
        rect(i % W, (i / W) | 0, 1, 1, "#33445266");
      else if (ct[i] && !g.wall[i])
        rect(
          i % W,
          (i / W) | 0,
          1,
          1,
          view === 1 && ct[i] > 1 ? "#ee8a35a8" : "#25b99352",
        );
      else if (view === 1 && g.target[i])
        rect(i % W, (i / W) | 0, 1, 1, "#ea524535");
    }
    if (!view) {
      c.beginPath();
      for (let j = 0; j <= idx; j++) {
        let v = r.frames[j][0];
        c.lineTo((v % W) + (g.shift[v]===1?1:.5), Math.floor(v / W) + (g.shift[v]===2?1:.5));
      }
      c.lineTo(pose.x,pose.y);
      c.lineJoin="round";
      c.lineCap="round";
      c.strokeStyle = ["#007e67", "#496abe", "#ac5a1b"][r.id % 3];
      c.lineWidth = 0.26;
      c.stroke();
    }
  }
  if(!edit && view===0 && m.dust && canvas.closest("#maps") && $("dustToggle").checked)
    drawDust(c,dustAt(m.dust,g,r,r?idx:-1,true).left,g.W);
  const box = r?.box || sceneAt(r,time);
  const present = box && time >= box.start && time < box.end;
  if (present && box.label) {
    const mid=box.pos??box.cells[box.cells.length>>1];
    let x=mid%W+.5,y=Math.floor(mid/W)+.5;
    for(const v of box.cells)rect(v%W,Math.floor(v/W),1,1,box.chair?"#dd7d403f":"#ce552eeb");
    if(box.chair){
      const q=box.chair;
      rect(q.x,q.y,q.w,q.h,"#cd673d",.55,"#873218");
      rect(q.x+.35,q.y+.35,q.w-.7,q.h-.7,"#ffca8f",.3);
      x=q.x+q.w/2;y=q.y+q.h/2;
    }
    if(box.label==="宠物"){
      dot(x,y+.43,.65,"white");
      for(const d of [-.77,0,.77])dot(x+d,y-.75+.5*Math.abs(d),.3,"white");
    }
    const lx=Math.max(4,Math.min(W-4,x)),ly=y<5?y+3.4:y-3.4;
    rect(lx-3.6,ly-1.25,7.2,2.5,"#92351c",.7);
    txt(lx,ly,box.label==="房门"?"关门":box.label,"white",1.55);
  } else if (present) {
    const corner = box.cells[0], width = Math.sqrt(box.cells.length);
    const left = corner % W, top = Math.floor(corner/W);
    rect(left,top,width,width,"#da5935",0.25,"#92351c");
    rect(left+width*0.38,top,width*0.24,width,"#ffce95");
  }
  if (bot != null) {
    let x = (bot % W) + 0.5,
      y = ((bot / W) | 0) + 0.5,
      rad = g.radius;
    if (!edit && view === 2) {
      const goal = r?.frames[idx][8];
      if (goal != null) {
        const gx=goal%W+0.5, gy=Math.floor(goal/W)+0.5;
        dot(gx,gy,1.25,"#ffffffcd","#04755b");
        dot(gx,gy,0.75,"#04755b");
        dot(gx,gy,0.3,"white");
      }
      for (const ray of sensorRays(m.unit, m.range)) {
        let endX=x, endY=y, hit=false;
        for (const [dx,dy] of ray) {
          endX=x+dx;
          endY=y+dy;
          if (endX<0 || endY<0 || endX>=W || endY>=H) break;
          const v=bot+dx+dy*W;
          if (g.wall[v] || (present && box.cells.includes(v))) {
            hit=true;
            break;
          }
        }
        line(x,y,endX,endY,"#00a9bd68",0.105);
        dot(endX,endY,hit?0.26:0.12,hit?"#08657e":"#00b7c9");
      }
    }
    if(pose && view!==2){
      x=pose.x;
      y=pose.y;
    }
    c.save();
    c.translate(x,y);
    c.rotate(pose?pose.heading:-Math.PI/2);
    if(r && idx<r.frames.length-1 && view!==2){
      const halo=rad*(1.85+.16*Math.sin(time*1.3));
      dot(0,0,halo,"#05a17a35","#06957698");
      dot(0,0,rad*1.4,"#00ae8033");
    }
    shadow();
    dot(0,0,rad,"#153d40");
    c.shadowColor = "transparent";
    const body=c.createLinearGradient(-rad,-rad,rad,rad);
    body.addColorStop(0,"#adcac9");
    body.addColorStop(.48,"#ffffff");
    body.addColorStop(1,"#f0f7ed");
    dot(0,0,rad*.87,body);
    dot(-rad*.12,0,rad*.45,"#233e44");
    dot(-rad*.12,0,rad*.28,"#56ceb4");
    c.beginPath();
    c.arc(0,0,rad*.69,-.72,.72);
    c.lineWidth=rad*.16;
    c.strokeStyle="#006a53";
    c.stroke();
    if(r && !r.frames[idx][5] && idx<r.frames.length-1){
      c.translate(.57*rad,.58*rad);
      c.rotate(time*5);
      for(let j=0;j<3;j++){
        c.rotate(Math.PI*2/3);
        line(0,0,.48*rad,0,"#365955",rad*.09);
      }
    }
    c.restore();
  }
}
