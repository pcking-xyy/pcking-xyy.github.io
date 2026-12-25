// Probabilities are kept separate from editable geometry. Never send a floorplan off device.
let parser = null,
  scan = null,
  backdrop = true,
  measure = null,
  erase = false;
function components(mask, w, h, val = 1) {
  const used = new Uint8Array(mask.length),
    groups = [];
  for (let i = 0; i < mask.length; i++)
    if (mask[i] === val && !used[i]) {
      let q = [i],
        l = w,
        r = 0,
        t = h,
        b = 0;
      used[i] = 1;
      for (let j of q) {
        let x = j % w,
          y = (j / w) | 0;
        l = Math.min(x, l);
        r = Math.max(r, x);
        t = Math.min(t, y);
        b = Math.max(b, y);
        for (let v of [x ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w])
          if (!used[v] && mask[v] === val) {
            used[v] = 1;
            q.push(v);
          }
      }
      groups.push({ q, x: l, y: t, w: r - l + 1, h: b - t + 1 });
    }
  return groups;
}
function pack(mask, w, h, kind) {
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
      else a.push(item(kind, z, y, x - z, 1));
    }
  return a;
}
let pendingImage=null, importVersion=0, scanTimer;
function showImport(){
  $("loadStatus").textContent="正在读取图片…";
  $("loadMeter").removeAttribute("value");
  $("quickPlan").disabled=true;
  $("quickPlan").onclick=null;
  $("loadingPlan").showModal();
  scanTimer=setTimeout(()=>{
    cancelImport();
    msg("读取图片超时，已保留原户型。请尝试尺寸小一些的图片。");
  },20000);
}
function cancelImport(){
  $("quickPlan").onclick=null;
  importVersion++;
  clearTimeout(scanTimer);
  parser?.terminate();
  parser=null;
  if(pendingImage && pendingImage!==src) pendingImage.close();
  pendingImage=null;
  $("loadingPlan").close();
  msg("已取消导入，原户型已保留。");
}
$("loadingPlan").oncancel=e=>{e.preventDefault();cancelImport();};
function stopScan() {
  if($("loadingPlan").open)cancelImport();
  parser?.terminate();
  parser = null;
  measure = null;
  erase = false;
  scan = null;
  backdrop = true;
}
// CAD exports often use a distinct colour for swinging doors and furniture.
// Only trust long neutral strokes when they form a coherent orthogonal plan.
function cadLines(data,sw,sh,w,h){
  const light=new Uint8Array(sw*sh),mask=new Uint8Array(w*h);
  let colour=0;
  for(let i=0;i<light.length;i++){
    const r=data[i*4],g=data[i*4+1],b=data[i*4+2];
    const hi=Math.max(r,g,b),lo=Math.min(r,g,b);
    if(hi-lo>42) colour++;
    if(lo>=115 && hi-lo<28) light[i]=1;
  }
  if(colour<light.length*.004)return null;
  for(const d of [1,sw]) {
    for(let i=0;i<light.length;i++){
      if(!light[i] || (light[i-d] && (d===sw || i%sw))) continue;
      let n=0;
      while(light[i+n*d] && (d===sw || i%sw+n<sw)) n++;
      if(n<Math.min(sw,sh)*.045)continue;
      for(let j=i;j<i+n*d;j+=d)
        mask[Math.floor(Math.floor(j/sw)*h/sh)*w+Math.floor((j%sw)*w/sw)]=1;
    }
  }
  const main=components(mask,w,h).sort((a,b)=>b.q.length-a.q.length)[0];
  if(!main || main.w<w*.55 || main.h<h*.55 || main.q.length<w+h)return null;
  return mask;
}
// Enhance the inference copy only. Keep the original bitmap for manual review.
function prepareInk(data,W,H){
  const N=W*H,lum=new Uint8Array(N),hist=new Uint32Array(256),notes=[];
  for(let i=0;i<N;i++){
    const j=4*i;
    lum[i]=(data[j]*77+data[j+1]*150+data[j+2]*29)>>8;
    hist[lum[i]]++;
  }
  function percentile(f){
    let count=0;
    for(let i=0;i<256;i++)if((count+=hist[i])>=N*f)return i;
    return 255;
  }
  const ink=percentile(.012),paper=percentile(.9);
  if(ink>85&&paper>165&&paper-ink>=24){
    const scale=Math.min(5,215/(paper-ink));
    for(let i=0;i<N;i++){
      const j=i*4,v=Math.min(255,Math.max(0,Math.round(250-(paper-lum[i])*scale)));
      lum[i]=data[j]=data[j+1]=data[j+2]=v;
    }
    notes.push("浅色线稿增强");
  }
  // A significant solid-ink core means a furnished or filled drawing.
  // Never flood pairs on such plans: furniture edges may block a doorway.
  let solid=0,dark=0;
  for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){
    const i=y*W+x;
    if(lum[i]>=170)continue;
    dark++;
    let core=true;
    for(let j=-2;j<=2&&core;j++)for(let k=-2;k<=2;k++)
      if(lum[i+j*W+k]>=170){core=false;break;}
    if(core)solid++;
  }
  if(!dark||solid>.06*dark)return notes;
  // Match long parallel edges, requiring a pale interior and both orientations.
  const fill=new Uint8Array(N);
  let axes=0;
  for(const stride of [1,W]){
    const across=stride===1?W:1,L=stride===1?W:H,D=stride===1?H:W;
    let support=0;
    for(let y=0;y<D-4;y++){
      let start=-1,prev=-1,last=-1;
      for(let x=0;x<=L;x++){
        const p=x*stride+y*across;
        let gap=0;
        if(x<L&&lum[p]<170&&lum[p+across]>195){
          gap=2;
          while(gap<=16&&y+gap<D&&lum[p+gap*across]>185)gap++;
          if(gap>16||gap<4||y+gap>=D||lum[p+gap*across]>=170)gap=0;
        }
        if(start>=0&&(x===L||x-last>2||(gap&&Math.abs(gap-prev)>1))){
          if(last-start>=16){
            support+=last-start;
            for(let u=Math.max(0,start-1);u<=Math.min(L-1,last+1);u++)
              for(let k=0;k<=prev;k++)fill[u*stride+(y+k)*across]=1;
          }
          start=-1;
        }
        if(gap){if(start<0){start=x;prev=gap;}last=x;}
      }
    }
    if(support>L*.65)axes++;
  }
  if(axes===2){
    // At corners the paired edges stop. Only extend into enclosed light
    // components for which most pixels already have parallel-edge support.
    const pale=Uint8Array.from(lum,v=>+(v>166));
    for(const {q,x,y,w,h} of components(pale,W,H)){
      if(!x||!y||x+w===W||y+h===H||q.length<40)continue;
      if(q.reduce((n,i)=>n+fill[i],0)>.52*q.length)
        for(const i of q)fill[i]=1;
    }
    for(let i=0;i<N;i++)if(fill[i])data[4*i]=data[4*i+1]=data[4*i+2]=42;
    notes.push("双线墙增强");
  }
  return notes;
}
function parseImage(bitmap=src) {
  pendingImage=bitmap;
  if(!$("loadingPlan").open)showImport();
  clearTimeout(scanTimer);
  const
    w = Math.round((112 * bitmap.width) / Math.max(bitmap.width, bitmap.height)),
    h = Math.round((112 * bitmap.height) / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const cx = c.getContext("2d", { willReadFrequently: true }),
    sw = Math.round((512 * w) / 112),
    sh = Math.round((512 * h) / 112),
    left = Math.floor((512 - sw) / 2),
    top = Math.floor((512 - sh) / 2);
  cx.fillStyle = "white";
  cx.fillRect(0, 0, 512, 512);
  cx.drawImage(bitmap, left, top, sw, sh);
  // Convert dark CAD exports to dark ink on white before ImageNet normalization.
  const input = cx.getImageData(left, top, sw, sh),
    data = input.data;
  let lo=765,hi=0;
  for(let i=0;i<data.length;i+=4){
    const v=data[i]+data[i+1]+data[i+2];
    lo=Math.min(lo,v);hi=Math.max(hi,v);
  }
  if(hi-lo<60){
    cancelImport();
    msg("图像空白或对比度过低，已保留原户型。请换用墙线清晰的户型图。");
    return;
  }
  let dark = 0;
  for (let i = 0; i < data.length; i += 4)
    if (data[i] + data[i + 1] + data[i + 2] < 300) dark++;
  const invert = dark > sw * sh * 0.62;
  const lines=invert ? cadLines(data,sw,sh,w,h) : null;
  if (invert) {
    for (let i = 0; i < data.length; i += 4) {
      const v =
        255 -
        Math.max(
          0,
          Math.min(
            255,
            (Math.max(data[i], data[i + 1], data[i + 2]) - 55) * 1.5,
          ),
        );
      data[i] = data[i + 1] = data[i + 2] = v;
    }
    cx.putImageData(input, left, top);
  }
  const raw = cx.getImageData(left, top, sw, sh).data;
  const notes=invert?["深色底图转换"]:prepareInk(data,sw,sh);
  if(notes.length)cx.putImageData(input,left,top);
  const pixels = cx.getImageData(0, 0, 512, 512).data;
  msg();
  $("loadStatus").textContent="正在连接模型服务，可随时切换到轻量墙线识别。";
  const task = (parser = new Worker("segment.mjs?v=load2", { type: "module" }));
  const finish = ({ rows, error, reason }) => {
    if (task !== parser || bitmap !== pendingImage) return;
    clearTimeout(scanTimer);
    $("quickPlan").onclick=null;
    $("loadingPlan").close();
    if(src && src!==bitmap)src.close();
    src=bitmap;
    pendingImage=null;
    scan=null;
    threshold=.54;
    measure=null;
    erase=false;
    backdrop=true;
    task.terminate();
    parser = null;
    if (!rows) {
      if(error) console.warn(error);
      recognize();
      return msg((reason ?? "深度识别不可用，已改用轻量墙线识别。")+"请核对墙线与门洞，或点击「深度识别」重试。");
    }
    scan = { w, h, rows, raw, sw, sh, invert, lines, notes };
    threshold = 0.36;
    buildPlan();
  };
  const watch=(ms,reason)=>{
    clearTimeout(scanTimer);
    scanTimer=setTimeout(()=>finish({reason}),ms);
  };
  const stalled="加载连续 15 秒没有进展，已改用轻量墙线识别。";
  $("quickPlan").disabled=false;
  $("quickPlan").onclick=()=>finish({reason:"已使用轻量墙线识别。"});
  task.onmessage=({data})=>{
    if(task!==parser)return;
    if(!data.stage)return finish(data);
    const meter=$("loadMeter");
    if(data.stage==="download"){
      meter.max=data.total;
      meter.value=data.loaded;
      $("loadStatus").textContent="加载模型和运行组件　"+(data.loaded/1e6).toFixed(1)+" / "+(data.total/1e6).toFixed(1)+" MB";
      watch(15000,stalled);
    }else{
      meter.removeAttribute("value");
      $("loadStatus").textContent=data.stage==="init"?"加载完成，正在启动模型…":"正在本机识别墙体、门窗和房间…";
      watch(30000,"本机处理超时，已改用轻量墙线识别。");
    }
  };
  task.onerror = (e) => finish({ error: e.message });
  watch(15000,stalled);
  task.postMessage({ pixels, w, h }, [pixels.buffer]);
}
function buildPlan() {
  const {
    w,
    h,
    rows: [wall, doors, windows],
  } = scan;
  let mask = Uint8Array.from(
    wall,
    (x, i) => +(x + windows[i] >= threshold && doors[i] < 0.5),
  );
  for (let { q } of components(mask, w, h))
    if (q.length < 20) for (let p of q) mask[p] = 0;
  for (let { q } of components(mask, w, h))
    for (let p of q)
      if (windows[p] > 0.3 && wall[p] < 0.2) {
        let axis = [1, w].some(
          (d) =>
            [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].some(
              (j) => wall[p + j * d] > 0.38,
            ) &&
            [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].some(
              (j) => wall[p - j * d] > 0.38,
            ),
        );
        if (!axis) mask[p] = 0;
      }
  if (mask.reduce((s, x) => s + x, 0) < w) {
    recognize();
    scan = null;
    return msg("墙体信息不足，已切换到线稿识别。请核对墙体并补全外墙。");
  }
  // Seal aligned short gaps temporarily to label enclosed rooms. Interior gaps remain open for motion.
  for (let { q } of components(mask, w, h))
    if (q.length < 16) for (let p of q) mask[p] = 0;
  // Thin straight CAD strokes can disappear after downsampling.
  if (scan.invert) {
    const { sw, sh, raw } = scan;
    for (let d of [1, sw])
      for (let p = 0; p < sw * sh; p++) {
        if (raw[p * 4] > 95 || (p >= d && raw[(p - d) * 4] <= 95)) continue;
        let n = 0;
        while (raw[(p + n * d) * 4] <= 95 && (d === sw || (p % sw) + n < sw))
          n++;
        if (n < Math.min(sw, sh) * 0.34) continue;
        for (let j = 0; j < n; j++) {
          let t = p + d * j;
          mask[
            Math.floor(((t / sw) * h) / sh) * w +
              Math.floor(((t % sw) * w) / sw)
          ] = 1;
        }
      }
  }
  // Recover only internal breaks supported on both ends by the CAD layer.
  if(scan.lines){
    const strokes=scan.lines;
    for(let i=0;i<mask.length;i++) if(strokes[i])mask[i]=1;
    for(const axis of [1,w]){
      const cross=axis===1?w:1;
      for(let i=0;i<mask.length;i++){
        if(!strokes[i] || !strokes[i-axis] || strokes[i+axis])continue;
        let n=1;
        while(n<=12 && strokes[i+n*axis]===0)n++;
        if(n<4 || n>12 || !strokes[i+(n+1)*axis] || (axis===1 && i%w+n>=w))continue;
        for(let j=1;j<n;j++){
          const v=i+j*axis;
          for(let k=-1;k<=1;k++)if(!strokes[v+k*cross])mask[v+k*cross]=0;
        }
      }
    }
  }
  const closed = mask.slice(),
    gaps = [];
  for (let d of [1, w])
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i] || !mask[i - d] || mask[i + d]) continue;
      let n = 1;
      while (n <= 12 && mask[i + n * d] === 0) n++;
      if (
        n > 12 ||
        !mask[i + n * d] ||
        !mask[i + (n + 1) * d] ||
        (d === 1 && (i % w) + n >= w)
      )
        continue;
      const q = Array.from({ length: n - 1 }, (_, k) => i + (k + 1) * d);
      for (let k of q) closed[k] = 1;
      gaps.push({ q, d });
    }
  const pieces = components(closed, w, h, 0),
    outside = new Uint8Array(w * h),
    roomID = new Int16Array(w * h);
  let rooms = [];
  for (let region of pieces) {
    if (
      region.x === 0 ||
      region.y === 0 ||
      region.x + region.w === w ||
      region.y + region.h === h
    ) {
      for (let p of region.q) outside[p] = 1;
    } else if (region.q.length >= 65) {
      rooms.push(region);
      for (let p of region.q) roomID[p] = rooms.length;
    }
  }
  let portals = new Uint8Array(w * h),
    win = new Uint8Array(w * h);
  for (let { q, d } of gaps) {
    const mid = q[q.length >> 1],
      s = d === 1 ? w : 1;
    let ext = false;
    for (let j = 1; j <= 3; j++)
      if (outside[mid + j * s] || outside[mid - j * s]) ext = true;
    for (let v of q)
      if (q.length < 3 || ext) mask[v] = 1;
      else portals[v] = 1;
  }
  for (let i = 0; i < mask.length; i++) {
    if (windows[i] > 0.35 && mask[i]) win[i] = 1;
    if (doors[i] > 0.3 && !mask[i] && !outside[i]) portals[i] = 1;
  }
  const doorGroups = components(portals, w, h).filter(
    (o) =>
      o.q.length >= 3 &&
      o.q.some((v) => {
        const d = o.w > o.h ? w : 1;
        return [1, 2, 3].some(
          (j) =>
            roomID[v - j * d] &&
            roomID[v + j * d] &&
            roomID[v - j * d] !== roomID[v + j * d],
        );
      }),
  );
  const windowGroups = components(win, w, h).filter((o) => o.q.length >= 3);
  let a = pack(mask, w, h, "墙体");
  let candidates = furniture(scan, roomID, mask).filter(
    (o) =>
      !doorGroups.some(
        (d) =>
          o.x < d.x + d.w + 3 &&
          o.x + o.w > d.x - 3 &&
          o.y < d.y + d.h + 4 &&
          o.y + o.h > d.y - 4,
      ),
  );
  for (let o of candidates) a.push(o);
  const labels = rooms.map((o, i) => {
    let x = o.x + o.w / 2,
      y = o.y + o.h / 2;
    let near = candidates.filter(
      (f) =>
        roomID[Math.floor(f.y + f.h / 2) * w + Math.floor(f.x + f.w / 2)] ===
        i + 1,
    );
    const title = near.some((f) => f.k === "床")
      ? "卧室"
      : near.some((f) => f.k === "沙发")
        ? "客厅"
        : near.some((f) => f.k === "餐桌")
          ? "餐厅"
          : "房间" + (i + 1);
    let best = Infinity;
    for (let p of o.q) {
      let u = p % w,
        v = (p / w) | 0;
      let cost =
        Math.hypot(u - o.x - o.w / 2, v - o.y - o.h / 2) +
        (near.some(
          (f) =>
            u > f.x - 3 &&
            u < f.x + f.w + 3 &&
            v > f.y - 2 &&
            v < f.y + f.h + 2,
        )
          ? 100
          : 0);
      if (cost < best) {
        best = cost;
        x = u;
        y = v;
      }
    }
    return [title, x, y];
  });
  let dock = item("充电座", Math.floor(w / 2), Math.floor(h / 2));
  a.push(dock);
  const box = ({ x, y, w, h }) => ({ x, y, w, h });
  m = {
    W: w,
    H: h,
    n: -1,
    unit: 0.125,
    a,
    labels,
    openings: doorGroups.map(box),
    windows: windowGroups.map(box),
    neural: true,
  };
  // Parallel lines near the outside of a wall often indicate glazing.
  const { sw, sh, raw } = scan;
  const glazing = new Uint8Array(mask.length);
  for (let v = 0; v < mask.length; v++)
    if (mask[v]) {
      for (let d of [1, w]) {
        if (!outside[v - 3 * d] && !outside[v + 3 * d]) continue;
        let n = 0,
          ink = false;
        let cx = Math.floor((((v % w) + 0.5) * sw) / w),
          cy = Math.floor(((((v / w) | 0) + 0.5) * sh) / h);
        for (let j = -8; j <= 8; j++) {
          let p = cy * sw + cx + j * (d === 1 ? 1 : sw);
          let mark = raw[p * 4] < 195;
          if (mark && !ink) n++;
          ink = mark;
        }
        if (n > 1) glazing[v] = 1;
      }
    }
  for (let o of components(glazing, w, h))
    if (
      Math.max(o.w, o.h) >= 5 &&
      Math.min(o.w, o.h) <= 4 &&
      !m.windows.some((q) => Math.abs(q.x - o.x) + Math.abs(q.y - o.y) < 5)
    )
      m.windows.push(box(o));
  m.hints = scan.hints ??= dimensionHints(src);
  let { valid } = raster(m),
    best = Infinity;
  valid.forEach((yes, i) => {
    if (!yes) return;
    let x = i % w,
      y = (i / w) | 0,
      score =
        Math.hypot(x - w / 2, y - h / 2) -
        (roomID[i] ? rooms[roomID[i] - 1].q.length : 0);
    if (score < best) {
      best = score;
      dock.x = x - 1;
      dock.y = y - 1;
    }
  });
  undoStack = [];
  reset();
  layoutName="";saveDraft();
  tab(1);
  msg(
    rooms.length
      ? "已完成本机分割。请核对门洞、家具候选和比例后再仿真。"
      : "未识别到闭合房间，请检查外墙是否断开或改用线稿识别。",
  );
}
// Furniture proposals from enclosed contours at source resolution. Names are editable guesses.
function furniture({ sw, sh, raw, w, h }, rooms, mask) {
  const ink = Uint8Array.from(
    { length: sw * sh },
    (_, i) => +(raw[i * 4] + raw[i * 4 + 1] + raw[i * 4 + 2] < 635),
  );
  let out = [];
  const all = [...components(ink, sw, sh), ...components(ink, sw, sh, 0)]
    .filter((g) => g.w >= 18 && g.h >= 18 && g.w < sw * 0.35 && g.h < sh * 0.42)
    .sort((a, b) => b.w * b.h - a.w * a.h);
  for (let g of all) {
    let x = Math.round((g.x * w) / sw),
      y = Math.round((g.y * h) / sh),
      a = Math.round((g.w * w) / sw),
      b = Math.round((g.h * h) / sh);
    if (
      !rooms[(y + (b >> 1)) * w + x + (a >> 1)] ||
      Math.min(a, b) < 4 ||
      Math.max(a, b) > 26
    )
      continue;
    if (
      out.some(
        (o) => o.x < x + a && x < o.x + o.w && o.y < y + b && y < o.y + o.h,
      )
    )
      continue;
    let border = g.q.filter(
      (p) =>
        Math.min(
          (p % sw) - g.x,
          g.x + g.w - 1 - (p % sw),
          ((p / sw) | 0) - g.y,
          g.y + g.h - 1 - ((p / sw) | 0),
        ) <= 2,
    ).length;
    if (border < (g.w + g.h) * 1.15) continue;
    let overlap = 0;
    for (let j = y; j < y + b; j++)
      for (let i = x; i < x + a; i++) overlap += mask[j * w + i];
    if (overlap > a * b * 0.08) continue;
    let hi = Math.max(a, b),
      lo = Math.min(a, b);
    const interior = g.q.filter(
      (p) =>
        Math.min(
          (p % sw) - g.x,
          g.x + g.w - 1 - (p % sw),
          ((p / sw) | 0) - g.y,
          g.y + g.h - 1 - ((p / sw) | 0),
        ) > 3,
    ).length;
    let k =
      hi >= 12 && lo >= 10
        ? "床"
        : hi >= 13 && lo >= 7 && interior > g.w * g.h * 0.1
          ? "沙发"
          : hi >= 12
            ? "衣柜"
            : hi >= 9
              ? "餐桌"
              : "椅子";
    let o = item(k, x, y, a, b);
    o.guess = true;
    if (["床", "沙发", "衣柜"].includes(k) && a > b) o.angle = 90;
    out.push(o);
    if (out.length >= 32) break;
  }
  return out;
}
function reviewControls() {
  let guesses = m.a.filter((o) => o.guess);
  return (
    '<div class="review"><div class="row spread"><h3>' +
    (m.neural ? "AI 户型解析" : "轻量墙线识别") +
    "</h3>" +
    btn(
      backdrop ? "隐藏原图" : "叠加原图",
      "backdrop=!backdrop;editor();paint()",
      "link",
    ) +
    "</div>" +
    (m.neural&&m.openings.length===0?'<p class="warning">未检测到室内门洞。请叠加原图核对隔墙，用「开门」补齐通道。深底或褪色双线图建议换成浅底实墙图。</p>':"")+
    (m.neural&&scan?.notes?.length?'<small>图像处理 · '+scan.notes.join("、")+'</small>':"")+
    (m.neural
      ? "<p>初始识别 · " +
        m.labels.length +
        " 个房间　" +
        m.openings.length +
        " 处门洞　" +
        m.windows.length +
        ' 处窗</p><small>绿色门洞 · 蓝色窗 · 标记仅供核对</small><div class="row">' +
        btn("修改房间名", "renameRooms()") +
        btn("清除候选家具", "removeGuesses()") +
        "</div><p>家具候选 " +
        guesses.length +
        ' 件，点击可修正。</p><div class="row">' +
        guesses
          .map((o, i) =>
            btn(
              o.k + (i + 1),
              "wallMode=0;sel=m.a[" + m.a.indexOf(o) + "];editor();paint()",
            ),
          )
          .join("") +
        "</div>"
      : "") +
    connectivity() +
    (m.hints?.length
      ? '<small>可能的标注（毫米）· 请核对原图</small><div class="row">' +
        m.hints.map((n) => btn(n, "pickDimension(" + n + ")")).join("") +
        "</div>"
      : "") +
    '<div class="row">' +
    btn(
      wallMode===4 ? "退出擦墙" : "局部擦墙",
      "setWallMode(wallMode===4?0:4)",
    ) +
    btn(
      measure ? "取消标定" : "两点标定",
      "measure=measure?null:[];wallMode=0;erase=false;editor();paint()",
    ) +
    btn(m.neural ? "切换线稿" : "深度识别", "switchModel()") +
    "</div><p>" +
    (wallMode===4
      ? "沿墙拖动擦除，按 Esc 退出。"
      : measure
        ? "在图上点选一段已知长度的两个端点。"
        : "若家具被误识别，选中后可直接删除。") +
    "</p></div><hr>"
  );
}
function pickDimension(n) {
  wallMode=0;
  measure = [];
  measure.len = n / 1000;
  erase = false;
  editor();
  paint();
  msg("选中 " + n + " 毫米，请点击对应线段的两个端点。");
}
function changeGuess(k) {
  saveEdit();
  sel.k = k;
  sel.under = gaps[k]>0;
  sel.gap=gaps[k];
  sel.inset=0;
  commit();
}
function removeGuesses() {
  saveEdit();
  sel = null;
  m.a = m.a.filter((o) => !o.guess);
  commit();
}
function renameRooms() {
  backdrop = false;
  paint();
  let names = prompt(
    "依次输入房间名称，用逗号隔开",
    m.labels.map((l) => l[0]).join("，"),
  );
  if (names) {
    saveEdit();
    names.split(/[,，]/).forEach((s, i) => {
      if (m.labels[i] && s.trim()) m.labels[i][0] = s.trim().slice(0, 4);
    });
    saveDraft();
  }
  editor();
  paint();
}
function switchModel() {
  if (!confirm("重新分析会清除当前地图修改，继续吗？")) return;
  measure = null;
  erase = false;
  if (m.neural) {
    threshold = 0.54;
    recognize();
  } else parseImage();
}
function rescan(el) {
  if (!confirm("重新识别将清除当前户型修改，继续吗？")) {
    editor();
    return;
  }
  threshold = (100 - el.value) / 100;
  measure = null;
  erase = false;
  if (m.neural) buildPlan();
  else recognize();
}
function measurePoint(x, y) {
  if (!measure.length) {
    measure.push(x, y);
    paint();
    msg("请点选第二个端点。");
    return;
  }
  let suggested = measure.len;
  let d = Math.hypot(x - measure[0], y - measure[1]);
  measure = null;
  editor();
  paint();
  msg();
  if (d < 3) return msg("标定线太短，请选择一段较长的墙。");
  let len = prompt("两点间的实际长度（米）", suggested || num(d * m.unit));
  if (len) calibrate((Number(len) / d) * m.W);
}
