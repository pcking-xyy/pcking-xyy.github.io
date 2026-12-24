if (typeof importScripts === "function") importScripts("world.js?v=space35");
if (typeof require === "function") global.raster = require("./world.js").raster;
function run(m, id, seed, box = null, script = null, continuation = null) {
  const { N, W, H, unit, wall, dock, offset, brush, dirs, total, valid, shift } =
    raster(m);
  if (!total) throw Error("请把充电座移到有足够空间的地面");
  let known = seed ? Uint8Array.from(seed) : new Uint8Array(N),
    blocked = new Uint8Array(N),
    seenAt = new Int32Array(N).fill(-1),
    counts = continuation ? Uint16Array.from(continuation) : new Uint16Array(N),
    last = new Int32Array(N).fill(-2);
  let frames = [],
    events = [],
    p = dock,
    t = 0,
    turns = 0,
    area = continuation ? counts.reduce((n,x)=>n+Number(x>0),0) : 0,
    hits = 0,
    delta = 0,
    back = false,
    reason = "",
    action = "",
    route = [],
    previous = 0,
    energy = 0,
    home = 0;
  const rays = (typeof require === "function" ? require("./world.js").sensorRays : sensorRays)(unit, m.range),
    limit = 3600,
    step = unit / 0.3;
  // Temporary occupancy is separate from the persistent floor plan.
  let active = false, detected = -1, moves = 0, waiting = 0;
  const temporary = new Uint8Array(N), forbidden = new Uint8Array(N);
  let obstacle=box, cursor=0, noticed=false, replans=0;
  const log=[], timeline=[], discoveries=new Set();
  function record(text){log.push({t,text});}
  function install(obj){
    forbidden.fill(0);
    temporary.fill(0);
    if(obj)for (const v of obj.cells) {
      temporary[v] = 1;
      for (const d of offset) {
        forbidden[v+d]=1;
        if(shift[v+d-1]===1)forbidden[v+d-1]=1;
        if(shift[v+d-W]===2)forbidden[v+d-W]=1;
      }
    }
  }
  install(box);
  function updateScene(){
    while(script[cursor] && script[cursor].end<=t)cursor++;
    const next=script[cursor]?.start<=t?script[cursor]:null;
    if(next===obstacle)return;
    const old=obstacle;
    if(old){
      timeline.at(-1).end=t;
      if(old.k!==next?.k)record(old.label==="房门"?"房门打开":old.label==="餐椅"?"餐椅归位":old.label+"离开");
      if(noticed && !next){scanned.fill(0);oldKnown=0;}
    }
    obstacle=next;
    install(next);
    if(next && forbidden[p]){
      // Never place an object onto a robot. Retry at the following simulation step.
      obstacle=null;
      install(null);
      if(!old && log.at(-1)?.text!==next.label+"避让机器人")record(next.label+"避让机器人");
    }
    if(obstacle){
      timeline.push({...next,start:t});
      if(old?.k!==next.k)record(next.label==="房门"?"房门关闭":next.label==="餐椅"?"餐椅拉出":next.label+"出现");
    }
    noticed=false;
    active=!!obstacle;
  }
  function detectBox() {
    if (noticed) return;
    noticed=true;
    if(detected<0)detected=frames.length;
    if(script&&!discoveries.has(obstacle.k)){
      discoveries.add(obstacle.k);
      record("发现"+obstacle.label);
    }
    if (route.some(v => forbidden[v])) {
      if(script)record("原路线受阻，重新规划");
      replans++;
      route=[];
    }
  }
  function pauseForBox() {
    const seconds = Math.min(obstacle.end - t, limit - t);
    frames.at(-1)[7] = "通道受阻，等待恢复";
    if(script)record("等待通道恢复 "+seconds.toFixed(1)+" 秒");
    waiting += seconds;
    t += seconds;
    energy += seconds * 0.006;
    route = [];
  }
  function observe(v) {
    if (known[v]) return;
    known[v] = wall[v] ? 2 : 1;
    seenAt[v] = frames.length;
    delta++;
    if (wall[v]) for (let d of offset) if(!shift[v+d])blocked[v+d]=1;
  }
  for (let v = 0; v < N; v++)
    if (known[v]) {
      seenAt[v] = 0;
      if (known[v] === 2) for (let d of offset) if(!shift[v+d])blocked[v+d]=1;
    }
  let scanned = new Uint8Array(N);
  function sense() {
    delta = 0;
    if (scanned[p] && !active) return;
    scanned[p] = 1;
    const x = p % W,
      y = (p / W) | 0;
    for (let ray of rays)
      for (let [dx, dy] of ray) {
        let i = x + dx,
          j = y + dy;
        if (i < 0 || j < 0 || i >= W || j >= H) break;
        let v = i + j * W;
        if (active && temporary[v]) {
          detectBox();
          break;
        }
        observe(v);
        if (wall[v]) break;
      }
  }
  const dist = new Int32Array(N),
    prev = new Int32Array(N),
    queue = new Int32Array(N);
  function flood() {
    dist.fill(-1);
    dist[p] = 0;
    let n = 1;
    queue[0] = p;
    for (let i = 0; i < n; i++) {
      let v = queue[i];
      for (let d of dirs) {
        let u = v + d;
        if (
          known[u] === 1 &&
          !blocked[u] && !(active && noticed && forbidden[u]) &&
          dist[u] < 0 &&
          u % W > 0 &&
          u % W < W - 1 &&
          u >= W &&
          u < N - W
        ) {
          dist[u] = dist[v] + 1;
          prev[u] = v;
          queue[n++] = u;
        }
      }
    }
    return n;
  }
  function path(v) {
    let a = [];
    while (v !== p) {
      a.push(v);
      v = prev[v];
    }
    return a;
  }
  // A* connects the current cell to a selected sweep strip.
  function astar(goal) {
    let g = new Int32Array(N).fill(1e8),
      f = new Int32Array(N),
      open = new Set([p]);
    g[p] = 0;
    while (open.size) {
      let v = -1;
      for (let u of open) if (v < 0 || f[u] < f[v]) v = u;
      if (v === goal) return path(v);
      open.delete(v);
      for (let d of dirs) {
        let u = v + d;
        if (dist[u] >= 0 && g[u] > g[v] + 1) {
          prev[u] = v;
          g[u] = g[v] + 1;
          f[u] =
            g[u] +
            Math.abs((u % W) - (goal % W)) +
            Math.abs(((u / W) | 0) - ((goal / W) | 0));
          open.add(u);
        }
      }
    }
    return [];
  }
  const fresh = (v) => {
    let c = 0;
    for (let d of brush) if (known[v + d] === 1 && !counts[v + d]) c++;
    return c;
  };
  function gain(v) {
    let sum = 0;
    for (let i = 0; i < 72; i += 6) {
      for (let [dx, dy] of rays[i]) {
        let x = (v % W) + dx,
          y = ((v / W) | 0) + dy;
        if (x < 0 || y < 0 || x >= W || y >= H) break;
        let u = y * W + x;
        if (known[u] === 2) break;
        if (!known[u]) sum++;
      }
    }
    return sum;
  }
  const explored = new Uint8Array(N);
  function explore(n) {
    let best = -Infinity,
      to = -1;
    for (let i = 1; i < n; i++) {
      let v = queue[i];
      if (scanned[v] || explored[v]) continue;
      if (
        !dirs.some((d) => !known[v + d]) &&
        !dirs.some((d) => !known[v + 2 * d])
      )
        continue;
      let value = id === 0 ? -dist[v] : gain(v);
      if (id === 2) value = (value + fresh(v) * 3) / (5 + dist[v]);
      if (value > best) {
        best = value;
        to = v;
        if (!id) break;
      }
    }
    if (id === 2)
      for (let i = 1; i < Math.min(n, 250); i++) {
        let v = queue[i],
          a = fresh(v);
        if (a >= 4 && (a * 4) / (5 + dist[v]) > best) {
          best = (a * 4) / (5 + dist[v]);
          to = v;
        }
      }
    if (to > 0) {
      action = ["前往最近的未知边界","前往预计能探明更多区域的位置","平衡探测收益、漏扫与距离"][id];
      explored[to] = 1;
      return path(to);
    }
  }
  // Rooms are approximated by connected open cores separated at narrow doors.
  let zones = new Int32Array(N),
    longAxis = [],
    zone = 0,
    parity = 0;
  function partition(n) {
    zones.fill(0);
    longAxis = [1];
    let next = 0;
    const core = (v) =>
      dirs.every(
        (d) =>
          dist[v + d * 2] >= 0 && dist[v + d * 3] >= 0 && dist[v + d * 4] >= 0,
      );
    let all = [];
    for (let i = 0; i < n; i++) {
      let v = queue[i];
      if (zones[v] || !core(v)) continue;
      let list = [v],
        lo = W,
        hi = 0,
        top = H,
        end = 0;
      zones[v] = ++next;
      for (let u of list) {
        lo = Math.min(lo, u % W);
        hi = Math.max(hi, u % W);
        top = Math.min(top, (u / W) | 0);
        end = Math.max(end, (u / W) | 0);
        for (let d of dirs)
          if (dist[u + d] >= 0 && !zones[u + d] && core(u + d)) {
            zones[u + d] = next;
            list.push(u + d);
          }
      }
      longAxis[next] = hi - lo >= end - top ? 1 : W;
      all.push(...list);
    }
    for (let u of all)
      for (let d of dirs)
        if (dist[u + d] >= 0 && !zones[u + d]) {
          zones[u + d] = zones[u];
          all.push(u + d);
        }
  }
  let oldKnown = 0,
    found = 0;
  // Same independent-pass definition as the dust report. Known dust is supplied by the user.
  const soil=id>=6?Float64Array.from(m.dust||[]):null;
  function dirtPath(n){
    let target=-1,high=-1,repeat=false;
    const scores=new Float32Array(N),resweep=new Uint8Array(N);
    for(let v=0;v<soil.length;v++){
      if(!soil[v]||wall[v]||last[v]===frames.length-1||temporary[v]&&active&&noticed)continue;
      const again=counts[v]>0;
      if(again && (id===6 || soil[v]<(id===7 ? .3 : .5)))continue;
      // Prioritise the heaviest unswept cells, nearby dirty patches or removal per travel cost.
      const value=id===6?soil[v]**3:id===7&&again?soil[v]*6:soil[v];
      for(const d of brush){
        const u=v-d;
        if(dist[u]<=0)continue;
        scores[u]+=value;
        if(again)resweep[u]=1;
      }
    }
    for(let j=1;j<n;j++){
      const u=queue[j];
      if(!scores[u])continue;
      const distance=dist[u]*unit;
      const cost=id===6?1+.04*distance:id===7 ? .4+distance:
        .06+distance*(.13+.006/.3)+.045*(previous&&Math.abs(u%W-p%W)&&Math.floor(u/W)!==Math.floor(p/W)?1:0);
      const score=scores[u]/cost;
      if(score>high){high=score;target=u;repeat=!!resweep[u];}
    }
    if(target<0 && id===7){
      // Leave a final isolated dirty patch before returning, so it counts as a new pass.
      const residual=brush.find(d=>soil[p+d]>=.3 && last[p+d]===frames.length-1);
      if(residual!==undefined){
        for(let j=1;j<n;j++)if(!brush.includes(p+residual-queue[j])){
          action="移出刷头范围，准备复扫";
          return path(queue[j]);
        }
      }
    }
    if(target<0)return null;
    action=id===6?"优先前往高浓度积灰区":id===7?(repeat?"返回残留区进行复扫":"先清理附近的积灰区"):"比较预计除尘量与行驶能耗";
    return path(target);
  }
  function sweep(n) {
    if(soil){
      const pathToDust=dirtPath(n);
      if(pathToDust)return pathToDust;
    }
    if (id >= 4 && (!oldKnown || found - oldKnown > 50)) {
      partition(n);
      oldKnown = found + 1;
      zone = zones[p];
    }
    let high = -Infinity,
      from = -1,
      end = -1;
    const stride = Math.round(Math.sqrt(brush.length));
    for (let axis of [1, W]) {
      if (id < 4 && axis !== 1) continue;
      for (let j = 0; j < n; j++) {
        let v = queue[j],
          z = zones[v];
        if (id === 4 && longAxis[z] !== axis) continue;
        if (!fresh(v)) continue;
        if (dist[v - axis] >= 0 && zones[v - axis] === z && fresh(v - axis))
          continue;
        let u = v,
          len = 1;
        while (
          dist[u + axis] >= 0 &&
          zones[u + axis] === z &&
          fresh(u + axis)
        ) {
          u += axis;
          len++;
        }
        let line = axis === 1 ? (v / W) | 0 : v % W;
        let rev = id >= 5 ? dist[u] < dist[v] : parity % 2,
          start = rev ? u : v,
          stop = rev ? v : u;
        let score =
          -line * W * H - dist[start] - (line % stride === 0 ? 0 : 1e8);
        if (id === 4) score = (zone === z ? 1e7 : 0) - dist[start] * 10 + len;
        if (id >= 5) {
          let turn = previous && Math.abs(previous) !== axis ? 2 : 0;
          let returnDist =
            Math.abs((stop % W) - (dock % W)) +
            Math.abs(((stop / W) | 0) - ((dock / W) | 0));
          score =
            len / (len + dist[start] + turn + returnDist * 0.08 + 2) +
            (zone === z ? 0.1 : 0);
        }
        if (score > high && (len > 1 || dist[start] > 0)) {
          high = score;
          from = start;
          end = stop;
        }
      }
    }
    if (from < 0) return [];
    action = id < 3 ? "沿剩余条带补扫" : id === 3 ? "沿水平方向往返清扫" :
      id === 4 ? "用 A* 连接分区内的清扫条带" : "综合转向与返航成本选择条带";
    if(soil)action="补扫其余未覆盖地面";
    zone = zones[from];
    parity++;
    let a = id >= 4 ? astar(from) : path(from),
      d = Math.abs(from - end) >= W ? W : 1;
    d *= Math.sign(end - from);
    let line = [];
    for (let v = from; v !== end; ) {
      v += d;
      line.push(v);
    }
    return line.reverse().concat(a);
  }
  while (frames.length < 15000) {
    if(script)updateScene();
    else {
      const present = box && t >= box.start && t < box.end;
      if (active && !present) {
        route = [];
        scanned.fill(0);
        oldKnown = 0;
      }
      active = !!present;
      if (active && forbidden[p]) throw Error("纸箱与机身重叠，请换个时刻重试");
    }
    sense();
    found += delta;
    let skipped;
    if (!back)
      for (let d of brush) {
        let v = p + d;
        if (wall[v]) continue;
        if(active && temporary[v]){
          (skipped??=[]).push(v);
          continue;
        }
        observe(v);
        if (last[v] !== frames.length - 1) {
          if(soil)soil[v]*=.2;
          if (!counts[v]++) area++;
          hits++;
        }
        last[v] = frames.length;
      }
    if (delta > 10 && frames.length > 0 && id >= 3) {
      events.push(frames.length);
      if (!back) route = [];
    }
    frames.push([p, t, area, hits, energy, back ? 1 : 0, moves]);
    if(skipped)frames.at(-1)[9]=skipped;
    if (back && p === dock) break;
    if (t >= limit || energy >= 100) {
      reason = "预算耗尽";
      break;
    }
    if (route.some((v) => blocked[v])) route = [];
    if (!route.length || (!back && frames.length % 40 === 0)) {
      let n = flood();
      home = dist[dock];
      if (home < 0 && active) {
        pauseForBox();
        continue;
      }
      if (home < 0) {
        reason = "返航受阻";
        break;
      }
      if (
        !back &&
        (t + home * step * 1.4 + 10 >= limit ||
          energy + home * unit * 0.24 + 2 >= 100)
      )
        back = true;
      if(back && !frames.at(-1)[5])frames.at(-1)[10]="预留返航时间或电量";
      if (!back && !route.length) route = (id < 3 && explore(n)) || sweep(n);
      if (!back && !route.length && active && noticed) {
        pauseForBox();
        continue;
      }
      if (!route.length && !back){frames.at(-1)[10]="当前没有可继续清扫的路线";back=true;}
      if (back) {
        if (p === dock) break;
        route = path(dock);
      }
    }
    frames.at(-1)[7] = back ? "返回充电座" : action;
    frames.at(-1)[8] = route[0];
    let next = route.pop();
    if (next == null) break;
    if (active && forbidden[next]) {
      frames.at(-1)[10]="前方受阻，重新规划";
      route.push(next);
      detectBox();
      route = [];
      continue;
    }
    if (!valid[next] && !offset.some((d) => wall[next + d])) {
      blocked[next] = 1;
      route = [];
      continue;
    }
    let hit = shift[next]?undefined:offset.find((d) => wall[next + d]);
    if (hit !== undefined) {
      observe(next + hit);
      route = [];
      continue;
    }
    let diff = next - p,
      turn = previous && previous !== diff ? (previous === -diff ? 2 : 1) : 0;
    turns += turn;
    const length=shift[p]||shift[next]?Math.hypot(
      diff%W+.5*((shift[next]===1)-(shift[p]===1)),
      Math.trunc(diff/W)+.5*((shift[next]===2)-(shift[p]===2))):1;
    t += step*length + turn * 0.65;
    energy += unit*length * 0.13 + turn * 0.045 + (step*length + turn * 0.65) * 0.006;
    previous = diff;
    moves+=length;
    p = next;
  }
  return {
    id,
    frames,
    known: Array.from(known),
    seenAt,
    events,
    detected, waiting, box,
    ...(script?{timeline,log,replans,discoveries:discoveries.size}:{}),
    total,
    turns,
    home: p === dock,
    reason: reason || (p === dock ? "已返航" : "已停止"),
    limit,
  };
}
if (typeof module !== "undefined") module.exports = run;
else
  onmessage = (e) => {
    try {
      let { m, ids, seed, box } = e.data;
      for (let id of ids) postMessage(run(m, id, seed, box));
      postMessage("done");
    } catch (x) {
      postMessage({ error: x.message });
    }
  };
