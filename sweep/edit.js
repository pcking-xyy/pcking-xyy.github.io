let undoStack = [],
  temp,
  drag,
  threshold = 0.54;
function snapshot() {
  return JSON.stringify(m);
}
function saveEdit() {
  undoStack.push(snapshot());
  if (undoStack.length > 30) undoStack.shift();
}
function commit(keepPlacement=false) {
  if(!keepPlacement)placement=null;
  saveDraft();
  cancel();
  source = -1;
  seeds = [];
  g = raster(m);
  editor();
  rebuild();
  msg(g.total ? "" : "充电座位置不可通行，请将它拖到空旷处。");
}
const looseItems=["门槛","盆栽","纸箱","拖鞋","电线","玩具","宠物碗","垃圾桶"];
function furnitureButtons(keys){
  return keys.map(k=>btn(k,"addObject('"+k+"')")).join("");
}
function editor() {
  if(measure||sel||wallMode)placement=null;
  wallBar();
  $("panel").innerHTML =
    '<div class="row spread"><h2>布置户型</h2>' +
    btn("撤销", "undo()", "link") + '</div>'+
    (sel
      ? '<div class="selectedItem"><h3>已选 · ' +
        sel.k +
        "</h3>" +
        (sel.guess
          ? '<select aria-label="修正家具类型" onchange="changeGuess(this.value)">' +
            Object.keys(sizes)
              .filter((s) => s !== "充电座" && s !== "墙体")
              .map(
                (k) =>
                  "<option " +
                  (sel.k === k ? "selected" : "") +
                  ">" +
                  k +
                  "</option>",
              )
              .join("") +
            "</select>"
          : "") +
        (sel.k !== "充电座"
          ? '<div class="row">宽 <input type="number" min="1" max="' +
            m.W +
            '" value="' +
            sel.w +
            '" onchange="resizeObj(0,+this.value)">深 <input type="number" min="1" max="' +
            m.H +
            '" value="' +
            sel.h +
            '" onchange="resizeObj(1,+this.value)"></div><p>' +
            num(sel.w * m.unit) +
            " × " +
            num(sel.h * m.unit) +
            ' 米</p><div class="row">' +
            btn("旋转", "turnObj()") +
            btn("复制", "copySelected()") +
            btn("删除", "delObj()", "removeItem") +
            (sel.k === "墙体" &&
            Math.max(sel.w, sel.h) > Math.ceil(0.8 / m.unit) + 1
              ? btn("中间开门", "door()")
              : "") +
            "</div>" +
            furniturePanel()
          : "<p>请将起点放在空地上。</p>") + "</div>"
      : "") +
    (src ? reviewControls() : connectivity()) +
    '<div id="tools"><h3>家具</h3><div class="row">'+
    furnitureButtons(Object.keys(sizes).filter(k=>!["墙体","充电座",...looseItems].includes(k)))+
    '</div><div class="row spread"><h3>障碍物</h3>'+
    btn("连续放置 / 批量生成","openPlacement()","placementEntry")+
    '</div><div class="row">'+furnitureButtons(looseItems)+'</div></div>'+
    '<p>点按添加，拖动摆放。选中后按 Delete 删除。</p>'+
    '<div class="row editExtras">'+btn("选中充电座", "selectDock()")+btn("基站选址","openLab(2)")+
    (!src&&m.labels.length?btn("修改房间名","renameRooms()"):"")+
    '</div><details class="gear"><summary>编辑快捷键</summary><p>Delete / Backspace 删除 · R 旋转<br>Ctrl + D 复制 · Ctrl + Z 撤销<br>方向键移动一格 · Esc 取消选中<br>Mac 可用 ⌘ 代替 Ctrl。</p></details>'+
    '<details class="gear" '+(src&&!m.calibrated?"open":"")+'><summary>图纸比例'+(src?"与墙线识别":"")+' · 每格 '+(m.unit*100).toFixed(1)+' cm</summary>'+
    '<hr><label>图纸全宽（米） <input type="number" step=".1" value="' +
    (m.W * m.unit).toFixed(2) +
    '" onchange="calibrate(+this.value)"></label><p>每格 ' +
    (100 * m.unit).toFixed(1) +
    " cm · 粉色为不可清扫区域</p>" +
    (src
      ? '<label>墙线灵敏度 <input type="range" min="5" max="95" value="' +
        (100 - threshold) +
        '" onchange="rescan(this)"></label><p>重新识别会还原手动修改。请核实全宽并封闭外墙。</p>'
      : "") +
    "</details>"+btn("确认户型，开始体验", "confirmMap()", "green wide");
}
function confirmMap() {
  measure = null;
  erase = false;
  if (g.total) tab(0);
  else msg("请移动充电座");
}
function door() {
  const { x, y, w, h } = sel;
  saveEdit();
  m.a.splice(m.a.indexOf(sel), 1);
  let n = Math.floor((Math.max(w, h) - Math.ceil(0.8 / m.unit)) / 2);
  if (n > 0) {
    if (w >= h)
      m.a.push(item("墙体", x, y, n, h), item("墙体", x + w - n, y, n, h));
    else m.a.push(item("墙体", x, y, w, n), item("墙体", x, y + h - n, w, n));
  }
  sel = null;
  commit();
}
function selectDock() {
  setWallMode(0);
  sel = m.a.find((o) => o.k === "充电座");
  editor();
  paint();
}
function undo() {
  if (!undoStack.length) return;
  m = JSON.parse(undoStack.pop());
  sel = null;
  commit();
}
function clamp(o) {
  o.w = Math.min(m.W, Math.max(1, Math.round(o.w)));
  o.h = Math.min(m.H, Math.max(1, Math.round(o.h)));
  o.x = Math.min(m.W - o.w, Math.max(0, Math.round(o.x)));
  o.y = Math.min(m.H - o.h, Math.max(0, Math.round(o.y)));
}
function addObject(k) {
  if(k==="墙体")return setWallMode(1);
  setWallMode(0);
  saveEdit();
  sel = item(k, Math.floor(m.W * 0.4), Math.floor(m.H * 0.5));
  clamp(sel);
  if(k==="门槛"){
    sel.rise=2;
    const door=doorGaps(m).find(({cells})=>!m.a.some(o=>o.k==="门槛"&&cells.some(p=>p%m.W>=o.x&&p%m.W<o.x+o.w&&Math.floor(p/m.W)>=o.y&&Math.floor(p/m.W)<o.y+o.h)));
    if(door){
      const p=door.cells[0],wide=door.cells[1]===p+1;
      Object.assign(sel,{x:p%m.W,y:Math.floor(p/m.W),w:wide?door.cells.length:1,h:wide?1:door.cells.length});
      m.a.push(sel);commit();return;
    }
  }
  const spot=nearestFree(sel);
  if(spot)Object.assign(sel,spot);
  m.a.push(sel);
  commit();
  if(!spot)msg("没有找到足够的空地，已选中新物件，请拖动调整。");
}
function nearestFree(o){
  const mask=placementMask(m,g), bounds={x:0,y:0,w:m.W,h:m.H};
  if(o.k==="地毯")for(const rug of m.a.filter(a=>a.k==="地毯"))
    mask.mark(rug.x,rug.y,rug.w,rug.h);
  let best=Infinity,spot;
  for(let y=0;y<=m.H-o.h;y++)for(let x=0;x<=m.W-o.w;x++){
    const distance=(x-o.x)**2+(y-o.y)**2;
    if(distance>=best||!fitsPlacement({x,y,w:o.w,h:o.h},mask,bounds))continue;
    best=distance;
    spot={x,y};
    if(!best)return spot;
  }
  return spot;
}
function resizeObj(i, x) {
  saveEdit();
  sel[i ? "h" : "w"] = x;
  clamp(sel);
  if(sel.inset)sel.inset=Math.min(sel.inset,Math.floor((Math.min(sel.w,sel.h)-1)/2));
  commit();
}
function copySelected() {
  const spot=nearestFree(sel);
  if(!spot)return msg("没有足够的空地放置副本。");
  const copy={...sel,...spot};
  delete copy.guess;
  saveEdit();
  m.a.push(copy);
  sel = copy;
  commit();
}
const arrows = {ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0]};
document.addEventListener("keydown", e => {
  if(page===1 && placement && e.key==="Escape" && !document.querySelector("dialog[open]")){e.preventDefault();setWallMode(0);return;}
  if (page !== 1 || document.body.classList.contains("cover") || drag ||
      document.querySelector("dialog[open]") || e.defaultPrevented || e.isComposing ||
      e.altKey || e.shiftKey || e.target.isContentEditable ||
      e.target.closest("input,textarea,select")) return;
  const key = e.key.toLowerCase();
  const modified = e.ctrlKey || e.metaKey;
  if (!modified && key === "escape") {
    placement=null;wallMode=0;stroke=null;
    sel = measure = null;
    erase = false;
    msg();
    editor();
    paint();
    return;
  }
  if(!modified && ["w","b","d","e"].includes(key)){
    if(!e.repeat)setWallMode(["","w","b","d","e"].indexOf(key));
    return;
  }
  if (measure || erase || stroke) return;
  if (modified && key === "s") {
    e.preventDefault();
    if(!e.repeat)saveLayout();
    return;
  }
  if (modified && key === "z") {
    e.preventDefault();
    if (!e.repeat) undo();
    return;
  }
  if (!sel || !m.a.includes(sel)) return;
  if (!modified && Object.hasOwn(arrows, e.key)) {
    e.preventDefault();
    const [dx,dy] = arrows[e.key];
    const x = sel.x + dx, y = sel.y + dy;
    if (x<0 || y<0 || x+sel.w>m.W || y+sel.h>m.H) return;
    saveEdit();
    sel.x=x;
    sel.y=y;
    commit();
    return;
  }
  const action = modified ? (key === "d" && copySelected) :
    key === "r" ? turnObj : (key === "delete" || key === "backspace") && delObj;
  if (!action) return;
  e.preventDefault();
  if (!e.repeat && sel.k !== "充电座") action();
});
function delObj() {
  saveEdit();
  m.a.splice(m.a.indexOf(sel), 1);
  sel = null;
  commit();
}
function turnObj() {
  saveEdit();
  let { w, h } = sel;
  sel.x += (w - h) / 2;
  sel.y += (h - w) / 2;
  sel.w = h;
  sel.h = w;
  sel.angle = (sel.angle + 90) % 360;
  clamp(sel);
  commit();
}
function calibrate(w) {
  if (!Number.isFinite(w) || w / m.W < 0.07 || w / m.W > 0.17) {
    editor();
    return msg(
      "当前网格允许的全宽为 " +
        num(0.07 * m.W) +
        " 到 " +
        num(0.17 * m.W) +
        " 米，请裁剪或调整图纸。",
    );
  }
  saveEdit();
  m.unit = w / m.W;
  m.calibrated = true;
  commit();
}
function bindCanvas() {
  const cv = $("c" + chosen);
  function point(e) {
    let b = cv.getBoundingClientRect();
    return [
      ((e.clientX - b.left) / b.width) * m.W,
      ((e.clientY - b.top) / b.height) * m.H,
    ];
  }
  cv.onpointerdown = (e) => {
    let [x, y] = point(e);
    if (!e.isPrimary || e.button!==0)return;
    if (measure) return measurePoint(x, y);
    if(placement)return placementDown(cv,e,x,y);
    if(wallMode){
      const start=wallPoint([x,y]);
      stroke={start,end:start};
      cv.setPointerCapture(e.pointerId);
      return wallPreview(cv);
    }
    sel = m.a
      .slice()
      .reverse()
      .find((o) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h);
    if (sel) {
      drag = { x: x - sel.x, y: y - sel.y, origin:[sel.x,sel.y], grid:g, old:snapshot() };
      cv.setPointerCapture(e.pointerId);
    }
    editor();
    paint();
  };
  cv.onpointerleave=()=>{if(placement?.hover){placement.hover=null;paint();}};
  cv.onpointermove = (e) => {
    if(!e.isPrimary)return;
    if(placement)return placementMove(cv,point(e));
    if(stroke){
      stroke.end=wallPoint(point(e));
      return wallPreview(cv);
    }
    if (!drag || !sel) return;
    let [x, y] = point(e);
    sel.x = x - drag.x;
    sel.y = y - drag.y;
    clamp(sel);
    g = raster(m);
    paint();
  };
  cv.onpointerup = cv.onpointercancel = (e) => {
    if(!e.isPrimary)return;
    if(placement)return placementUp(e,point(e));
    if(stroke){
      if(e.type==="pointercancel"){stroke=null;return paint();}
      stroke.end=wallPoint(point(e));
      return finishWall();
    }
    if (drag && drag.old !== snapshot()) {
      if(e.type==="pointercancel"){
        [sel.x,sel.y]=drag.origin;
        g=drag.grid;
        drag=null;
        editor();paint();
        return;
      }
      undoStack.push(drag.old);
      if(undoStack.length>30)undoStack.shift();
      commit();
    }
    drag = null;
  };
}
function recognize() {
  if (!src) return;
  let c = document.createElement("canvas"),
    w = (c.width = Math.round(
      (112 * src.width) / Math.max(src.width, src.height),
    )),
    h = (c.height = Math.round(
      (112 * src.height) / Math.max(src.width, src.height),
    ));
  let ctx = c.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(src, 0, 0, w, h);
  let pix = ctx.getImageData(0, 0, w, h).data,
    mask = new Uint8Array(w * h),
    v = mask.map(
      (_, i) =>
        0.299 * pix[i * 4] + 0.587 * pix[i * 4 + 1] + 0.114 * pix[i * 4 + 2],
    );
  // The fallback classifier expects dark strokes on a light background.
  if(v.reduce((n,x)=>n+(x<100),0)>w*h*.62){
    for(let i=0;i<v.length;i++)v[i]=255-Math.min(255,Math.max(0,(v[i]-20)*2));
  }
  for (let i = 0; i < v.length; i++) {
    let x = i % w,
      y = (i / w) | 0,
      dx = 0,
      dy = 0,
      s = 0;
    for (let j = -8; j <= 8; j++) {
      if (x + j >= 0 && x + j < w && v[i + j] < 135) dx++;
      if (v[i + j * w] < 135) dy++;
    }
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) if (v[i + a * w + b] < 135) s++;
    let f = [v[i], dx, dy, s],
      node = model;
    while (Array.isArray(node)) node = node[f[node[0]] <= node[1] ? 2 : 3];
    mask[i] = node >= threshold ? 1 : 0;
  }
  let a = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; ) {
      if (!mask[x + y * w]) {
        x++;
        continue;
      }
      let z = x;
      while (x < w && mask[x + y * w]) x++;
      let above = a.find((o) => o.x === z && o.w === x - z && o.y + o.h === y);
      if (above) above.h++;
      else a.push(item("墙体", z, y, x - z, 1));
    }
  if(mask.reduce((sum,x)=>sum+x,0)<w+h){
    const pairs=doubleLines(src,w,h);
    if(pairs.length)a=pairs;
  }
  m = { W: w, H: h, n: -1, unit: 0.125, a, labels: [] };
  let dock = item("充电座", Math.floor(w / 2), Math.floor(h / 2));
  m.a.push(dock);
  let { valid } = raster(m),
    best = Infinity;
  valid.forEach((yes, i) => {
    let x = i % w,
      y = (i / w) | 0,
      d = Math.hypot(x - w / 2, y - h / 2);
    if (yes && d < best) {
      best = d;
      dock.x = x - 1;
      dock.y = y - 1;
    }
  });
  undoStack = [];
  reset();
  layoutName="";saveDraft();
  tab(1);
  msg("已识别墙线候选。请检查外墙、门洞和比例，补放家具。");
}
$("file").onchange = async (e) => {
  let f = e.target.files[0];
  if (!f) return;
  if(document.body.classList.contains("cover")) tab(0);
  e.target.value = "";
  if(undoStack.length && !confirm("成功导入后将替换当前编辑。继续吗？"))return;
  if($("loadingPlan").open)cancelImport();
  const ticket=++importVersion;
  playing=false;
  if(!page)controls();
  showImport();
  try {
    const im=await createImageBitmap(f);
    if(ticket!==importVersion){im.close();return;}
    if(Math.min(im.width,im.height)/Math.max(im.width,im.height)<.25){
      im.close();
      throw Error();
    }
    parseImage(im);
  } catch {
    if(ticket!==importVersion)return;
    cancelImport();
    msg("无法读取图纸，原户型已保留。请选用宽高比在 1:4 到 4:1 之间的 PNG 或 JPEG。");
  }
};
