// Conservative OCR for detached, horizontal millimetre labels.
// The user still chooses the matching endpoints and confirms the length.
function dimensionHints(bitmap) {
  const k = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement("canvas"),
    w = (c.width = Math.round(bitmap.width * k)),
    h = (c.height = Math.round(bitmap.height * k));
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  function ink(w, h) {
    const p = ctx.getImageData(0, 0, w, h).data;
    return Uint8Array.from(
      { length: w * h },
      (_, i) => +(p[4 * i] + p[4 * i + 1] + p[4 * i + 2] < 475),
    );
  }
  const blobs = components(ink(w, h), w, h).filter(
    (b) =>
      b.h >= 8 &&
      b.h <= 50 &&
      b.w >= 2 &&
      b.w < b.h &&
      b.w >= b.h * 0.13 &&
      b.q.length >= b.h,
  );
  if (!blobs.length || blobs.length > 1400) return [];
  function shape(b, stride) {
    let a = new Float32Array(60);
    for (let i of b.q) {
      let x = (i % stride) - b.x,
        y = ((i / stride) | 0) - b.y;
      a[
        Math.floor(((y + 0.5) * 10) / b.h) * 6 +
          Math.floor(((x + 0.5) * 6) / b.w)
      ]++;
    }
    let len = Math.hypot(...a);
    return a.map((v) => v / len);
  }
  c.width = c.height = 64;
  const templates = [];
  for (let font of ["Arial", "Microsoft YaHei", "Consolas"])
    for (let n of [14, 24, 38])
      for (let d = 0; d <= 9; d++) {
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, 64, 64);
        ctx.fillStyle = "black";
        ctx.font = n + "px " + font;
        ctx.fillText(String(d), 4, 50);
        let b = components(ink(64, 64), 64, 64).sort(
          (a, b) => b.q.length - a.q.length,
        )[0];
        if (b) templates.push([d, shape(b, 64)]);
      }
  const digits = [];
  for (let b of blobs) {
    let v = shape(b, w),
      best = 0.81,
      digit;
    for (let [d, u] of templates) {
      let cos = 0;
      for (let j = 0; j < 60; j++) cos += v[j] * u[j];
      if (cos > best) {
        best = cos;
        digit = d;
      }
    }
    if (digit != null) digits.push({ ...b, digit });
  }
  digits.sort((a, b) => a.x - b.x);
  const hints = new Set(),
    used = new Set();
  for (let b of digits) {
    if (used.has(b)) continue;
    let seq = "" + b.digit,
      t = b;
    while (true) {
      let next = digits.find(
        (p) =>
          !used.has(p) &&
          p.x >= t.x + t.w &&
          p.x <= t.x + t.w + b.h * 0.6 &&
          Math.abs(p.y - b.y) < b.h * 0.18 &&
          Math.abs(p.h - b.h) < b.h * 0.2,
      );
      if (!next) break;
      used.add(next);
      seq += next.digit;
      t = next;
    }
    if (+seq >= 500 && +seq <= 20000 && seq[0] !== "0") hints.add(+seq);
  }
  return Array.from(hints).slice(0, 8);
}
const auditCache=new WeakMap();
function layoutAudit(){
  if(!auditCache.has(g)) auditCache.set(g,auditLayout(m,g));
  return auditCache.get(g);
}
function connectivity(){
  const {isolated,open,invalid}=layoutAudit(), text=[];
  if(invalid) return '<p class="warning">充电座周围空间不足，请移动充电座或调整机身直径。</p>';
  if(open)text.push("充电座所在区域与图外相通，请核对外墙和起点");
  if(isolated.length)text.push("发现 "+isolated.length+" 处与起点不连通的空间，请核对门洞与家具");
  if(m.n<0 && !m.calibrated)text.push("比例待校准，面积和距离为估计值");
  return text.length ? '<div class="warning">'+text.join("。")+
    "。覆盖率仅计算起点可达范围。"+
    ((open || isolated.length) && page!==1 ? btn("去核对户型 →","tab(1)","link"):"")+
    (isolated.length && page===1 ? "橙色斜线标出机身能放下但无法从起点到达的区域。":"")+"</div>" : "";
}
