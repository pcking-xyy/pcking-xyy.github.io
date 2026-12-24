if (typeof importScripts === "function") importScripts("world.js?v=h21");
if (typeof require === "function") global.raster = require("./world.js").raster;
function run(m, id, seed, box = null) {
  const { N, W, H, unit, wall, dock, offset, brush, dirs, total, valid } =
    raster(m);
  if (!total) throw Error("请把充电座移到有足够空间的地面");
  let known = seed ? Uint8Array.from(seed) : new Uint8Array(N),
    blocked = new Uint8Array(N),
    seenAt = new Int32Array(N).fill(-1),
    counts = new Uint16Array(N),
    last = new Int32Array(N).fill(-2);
  let frames = [],
    events = [],
    p = dock,
    t = 0,
    turns = 0,
    area = 0,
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
  if (box) for (const v of box.cells) {
    temporary[v] = 1;
    for (const d of offset) forbidden[v + d] = 1;
  }
  function detectBox() {
    if (detected >= 0) return;
    detected = frames.length;
    if (route.some(v => forbidden[v])) route = [];
  }
  function pauseForBox() {
    const seconds = Math.min(box.end - t, limit - t);
    frames.at(-1)[7] = "通道受阻，等待纸箱移走";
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
    if (wall[v]) for (let d of offset) blocked[v + d] = 1;
  }
  for (let v = 0; v < N; v++)
    if (known[v]) {
      seenAt[v] = 0;
      if (known[v] === 2) for (let d of offset) blocked[v + d] = 1;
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
          !blocked[u] && !(active && detected >= 0 && forbidden[u]) &&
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
  function sweep(n) {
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
        let rev = id === 5 ? dist[u] < dist[v] : parity % 2,
          start = rev ? u : v,
          stop = rev ? v : u;
        let score =
          -line * W * H - dist[start] - (line % stride === 0 ? 0 : 1e8);
        if (id === 4) score = (zone === z ? 1e7 : 0) - dist[start] * 10 + len;
        if (id === 5) {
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
    const present = box && t >= box.start && t < box.end;
    if (active && !present) {
      route = [];
      scanned.fill(0);
      oldKnown = 0;
    }
    active = !!present;
    if (active && forbidden[p]) throw Error("纸箱与机身重叠，请换个时刻重试");
    sense();
    found += delta;
    if (!back)
      for (let d of brush) {
        let v = p + d;
        if (wall[v]) continue;
        observe(v);
        if (last[v] !== frames.length - 1) {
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
      if (!back && !route.length) route = (id < 3 && explore(n)) || sweep(n);
      if (!back && !route.length && active && detected >= 0) {
        pauseForBox();
        continue;
      }
      if (!route.length) back = true;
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
      detectBox();
      route = [];
      continue;
    }
    if (!valid[next] && !offset.some((d) => wall[next + d])) {
      blocked[next] = 1;
      route = [];
      continue;
    }
    let hit = offset.find((d) => wall[next + d]);
    if (hit !== undefined) {
      observe(next + hit);
      route = [];
      continue;
    }
    let diff = next - p,
      turn = previous && previous !== diff ? (previous === -diff ? 2 : 1) : 0;
    turns += turn;
    t += step + turn * 0.65;
    energy += unit * 0.13 + turn * 0.045 + (step + turn * 0.65) * 0.006;
    previous = diff;
    moves++;
    p = next;
  }
  return {
    id,
    frames,
    known: Array.from(known),
    seenAt,
    events,
    detected, waiting, box,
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
