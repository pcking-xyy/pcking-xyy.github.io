// Coordinates in grid cells. The sample grid uses 12.5 cm per cell.
const names = [
  "最近前沿",
  "最大信息增益",
  "探索与补扫",
  "弓字形覆盖",
  "分区覆盖 + A*",
  "方向与顺序优化",
];
const houses = [
  "晴川 · 两室一厅",
  "青禾 · 开放公寓",
  "木棉 · 长廊住宅",
  "云栖 · 狭长两居",
  "松间 · 多家具",
  "春晓 · 紧凑三居",
];
const sizes = {
  墙体: [12, 2],
  床: [13, 16],
  衣柜: [5, 13],
  沙发: [7, 19],
  茶几: [6, 10],
  餐桌: [13, 8],
  椅子: [4, 4],
  书桌: [14, 6],
  电视柜: [3, 16],
  盆栽: [5, 5],
  纸箱: [5, 5],
  拖鞋: [2, 3],
  电线: [6, 1],
  玩具: [2, 2],
  宠物碗: [2, 2],
  垃圾桶: [3, 3],
  门槛: [7, 1],
  地毯: [19, 24],
  橱柜: [7, 18],
  充电座: [3, 3],
};
const gaps={床:10,沙发:12,茶几:25,餐桌:70,椅子:40,电视柜:8,衣柜:0,橱柜:0,书桌:65};
function clearance(o,plan){
  if(!o.under)return -Infinity;
  return Math.round(((o.gap??gaps[o.k]??0)-(plan.height??9.5)-(plan.margin??.5))*100)/100;
}
function feet(o){
  const inset=Math.min(o.inset||0,Math.floor((Math.min(o.w,o.h)-1)/2));
  return [o.x+inset,o.x+o.w-1-inset].flatMap(x=>
    [o.y+inset,o.y+o.h-1-inset].map(y=>[x,y]));
}
function item(k, x, y, w = sizes[k][0], h = sizes[k][1]) {
  return { k, x, y, w, h, angle: 0, under: gaps[k]>0, gap:gaps[k] };
}
function sample(n = 0) {
  let W = 92,
    H = 66,
    a = [],
    labels = [];
  const add = (...v) => a.push(item(...v)),
    wall = (x, y, w, h) => add("墙体", x, y, w, h);
  let split = [32, 25, 27, 30, 36, 27][n],
    s = split;
  wall(0, 0, W, 2);
  wall(0, H - 2, W, 2);
  wall(0, 2, 2, H - 4);
  wall(W - 2, 2, 2, H - 4);
  if (n !== 1) {
    wall(s, 2, 2, 19);
    wall(s, 29, 2, 15);
    wall(s, 52, 2, 12);
    wall(2, 32, s - 2, 2);
  }
  if (n === 1) wall(2, 32, 15, 2);
  if (n !== 1) {
    wall(67, 2, 2, 19);
    wall(67, 21, 6, 2);
    wall(81, 21, 9, 2);
  }
  if (n === 2 || n === 3) {
    wall(s + 2, 32, n === 2 ? 39 : 31, 2);
    wall(82, 32, 8, 2);
  }
  if (n === 4 || n === 5) {
    wall(67, 40, 2, 24);
    wall(67, 39, 6, 2);
    wall(81, 39, 9, 2);
  }
  add("床", 6, 3, 14, 17);
  add("衣柜", s - 5, 2, 5, 15);
  add("盆栽", 3, 25);
  add("地毯", 3, 38, 19, 23);
  add("沙发", 3, 39);
  add("茶几", 14, 44);
  add("电视柜", s - 3, 35, 3, 8);
  add("盆栽", s - 7, 58);
  add("书桌", 71, 2, 15, 6);
  add("椅子", 76, 9);
  add("盆栽", 85, 15, 4, 4);
  add("餐桌", 44, 11);
  for (let x of [45, 52]) for (let y of [6, 20]) add("椅子", x, y);
  add("橱柜", 84, 41, 6, 23);
  add("橱柜", 70, 58, 14, 6);
  add("纸箱", 59, 39);
  add("盆栽", 37, 3);
  if (n === 3) wall(42, 40, 2, 24);
  if (n >= 4) {
    add("茶几", 70, 44);
    add("椅子", 78, 46);
    add("纸箱", 49, 51);
    add("盆栽", 60, 57);
    add("纸箱", 40, 43);
  }
  if (n === 5) {
    add("床", 45, 2, 12, 15);
    a = a.filter((o) => !["餐桌", "椅子"].includes(o.k) || o.x > 65);
    wall(58, 2, 2, 24);
    wall(s + 2, 24, 12, 2);
    wall(50, 24, 8, 2);
  }
  add("充电座", 51, 60);
  labels = [
    ["主卧", 16, 25],
    ["客厅", 15, 58],
    ["书房", 76, 17],
    [n === 5 ? "次卧" : "餐厅", 48, n === 5 ? 20 : 28],
    ["厨房", 76, 55],
  ];
  return { W, H, a, labels, n, unit: 0.125 };
}
// In an even-width gap the centreline lies between cells. Keep the original
// cell IDs for sensing and cleaning, and move only the physical waypoint.
// Check the entire segment to every valid neighbour before adding a waypoint.
function fitLanes(W,H,wall,valid,dock,r,dirs){
  const shift=new Uint8Array(W*H);
  if(Math.ceil(2*r-1e-8)%2)return shift;
  function clear(x,y,u,v){
    if(Math.min(x,y,W-x,H-y)<r-1e-8)return false;
    const dx=u-x,dy=v-y,len=dx*dx+dy*dy;
    for(let j=Math.max(0,Math.floor(Math.min(y,v)-r));j<Math.min(H,Math.max(y,v)+r);j++)
      for(let i=Math.max(0,Math.floor(Math.min(x,u)-r));i<Math.min(W,Math.max(x,u)+r);i++){
        if(!wall[j*W+i])continue;
        const a=Math.max(i-x,0,x-i-1),b=Math.max(j-y,0,y-j-1);
        if(a*a+b*b<r*r-1e-8)return false;
        if(!len)continue;
        // The other endpoint is already valid. A closer interior point
        // must project onto a corner of this unit obstacle.
        for(let h=j;h<=j+1;h++)for(let k=i;k<=i+1;k++){
          const t=((k-x)*dx+(h-y)*dy)/len;
          if(t>0&&t<1&&(x+t*dx-k)**2+(y+t*dy-h)**2<r*r-1e-8)return false;
        }
      }
    return true;
  }
  const original=valid.slice();
  for(let p=W+1;p<valid.length-W-1;p++){
    if(original[p]||wall[p]||p===dock||p%W===0||p%W===W-1)continue;
    for(const axis of [1,2]){
      const d=axis===1?1:W;
      if(original[p+d]||wall[p+d])continue;
      const x=p%W+.5+(axis===1?.5:0),y=Math.floor(p/W)+.5+(axis===2?.5:0);
      if(!clear(x,y,x,y))continue;
      if(dirs.some(step=>{
        const q=p+step;
        return valid[q]&&!clear(x,y,q%W+.5+(shift[q]===1?.5:0),Math.floor(q/W)+.5+(shift[q]===2?.5:0));
      }))continue;
      valid[p]=1;shift[p]=axis;break;
    }
  }
  return shift;
}
function raster(m) {
  let { W, H, a, unit } = m,
    N = W * H,
    wall = new Uint8Array(N),
    dock;
  function fill(x, y, w, h, circle = false) {
    for (let j = Math.max(0, y); j < Math.min(y + h, H); j++)
      for (let i = Math.max(0, x); i < Math.min(x + w, W); i++)
        if (
          !circle ||
          ((i + 0.5 - x) / w - 0.5) ** 2 + ((j + 0.5 - y) / h - 0.5) ** 2 <=
            0.25
        )
          wall[j * W + i] = 1;
  }
  const beneath=new Uint8Array(N);
  for (const o of a) {
    const {x,y,w,h,k}=o;
    if (k === "充电座") {
      dock = (y + 1) * W + x + 1;
      continue;
    }
    if (k === "地毯" || (k==="门槛" && (o.rise??2)<=(m.climb??2))) continue;
    if (clearance(o,m)>=0) {
      for(let j=y;j<y+h;j++)beneath.fill(1,j*W+x,j*W+x+w);
      for(const [i,j] of feet(o)) fill(i,j,1,1);
    } else fill(x, y, w, h, k === "盆栽");
  }
  const r = (m.diameter ?? 35) / 200 / unit,
    offset = [],
    brush = [];
  for (let y = -Math.ceil(r); y <= Math.ceil(r); y++)
    for (let x = -Math.ceil(r); x <= Math.ceil(r); x++) {
      if (
        Math.hypot(
          Math.max(0, Math.abs(x) - 0.5),
          Math.max(0, Math.abs(y) - 0.5),
        ) < r
      )
        offset.push(y * W + x);
      if (
        Math.max(Math.abs(x), Math.abs(y)) <=
        Math.min(Math.floor(0.1875 / unit), Math.ceil(r - 0.5))
      )
        brush.push(y * W + x);
    }
  let valid = new Uint8Array(N),
    reach = new Uint8Array(N),
    target = new Uint8Array(N),
    dirs = [1, W, -1, -W];
  for (let p = 0; p < N; p++)
    if (
      (p % W) + 0.5 >= r &&
      W - (p % W) - 0.5 >= r &&
      Math.floor(p / W) + 0.5 >= r &&
      H - Math.floor(p / W) - 0.5 >= r &&
      !offset.some((d) => wall[p + d])
    )
      valid[p] = 1;
  const shift=fitLanes(W,H,wall,valid,dock,r,dirs);
  let q = valid[dock] ? [dock] : [];
  if (q.length) reach[dock] = 1;
  for (let i = 0; i < q.length; i++) {
    let p = q[i];
    for (let d of brush) if (!wall[p + d]) target[p + d] = 1;
    for (let d of dirs)
      if (valid[p + d] && !reach[p + d]) {
        reach[p + d] = 1;
        q.push(p + d);
      }
  }
  return {
    W,
    H,
    N,
    unit,
    wall,
    dock,
    beneath,
    shift,
    radius: r,
    offset,
    brush,
    valid,
    reach,
    target,
    dirs,
    total: target.reduce((s, x) => s + x, 0),
  };
}
function sensorRays(unit, range = 1.45) {
  const rays = [],
    R = Math.ceil(range / unit);
  for (let i = 0; i < 72; i++) {
    let ray = [];
    for (let j = 1; j <= R; j++) {
      let a = (i * Math.PI) / 36;
      ray.push([Math.round(Math.cos(a) * j), Math.round(Math.sin(a) * j)]);
    }
    rays.push(ray);
  }
  return rays;
}
function boxCells(g, center) {
  const half = Math.max(1, Math.round((0.38 / g.unit - 1) / 2)), cells = [];
  for (let y = -half; y <= half; y++)
    for (let x = -half; x <= half; x++) {
      const v = center + x + y * g.W;
      if (v < 0 || v >= g.N || v % g.W !== center % g.W + x || g.wall[v]) return [];
      cells.push(v);
    }
  return cells;
}
function exteriorCells(plan){
  const {W,H}=plan,N=W*H;
  // Trace the exterior using structural walls only, ignoring movable objects.
  const walls = raster({...plan,a:plan.a.filter(o=>o.k==="墙体")}).wall;
  const outside = new Uint8Array(N), queue = [];
  function add(v) {
    if (v>=0 && v<N && !outside[v] && !walls[v]) {
      outside[v]=1;
      queue.push(v);
    }
  }
  for(let x=0;x<W;x++){add(x);add(N-W+x);}
  for(let y=0;y<H;y++){add(y*W);add(y*W+W-1);}
  for(const v of queue) {
    if(v%W) add(v-1);
    if(v%W<W-1) add(v+1);
    add(v-W);add(v+W);
  }
  return outside;
}
function auditLayout(plan,grid){
  const {W,H,valid,reach,dock,unit,dirs}=grid;
  const out=exteriorCells(plan), visited=out.slice(), isolated=[];
  for(let v=0;v<valid.length;v++){
    if(!valid[v] || reach[v] || visited[v]) continue;
    const cells=[v];
    visited[v]=1;
    for(const p of cells) for(const d of dirs){
      const u=p+d;
      if(valid[u] && !visited[u]){
        cells.push(u);
        visited[u]=1;
      }
    }
    if(cells.length*unit*unit>=.5)isolated.push(cells);
  }
  isolated.sort((a,b)=>b.length-a.length);
  return {isolated,open:!!out[dock],invalid:!grid.total};
}
if (typeof module !== "undefined")
  module.exports = { sample, raster, houses, names, sensorRays, boxCells, exteriorCells, auditLayout, clearance, feet, item };
