const $ = (s) => document.getElementById(s),
  colors = ["#138664", "#527bce", "#c68135"],
  desc = [
    "先去最近的未知边界",
    "优先发现更多新区域",
    "兼顾新区域、漏扫与路程",
    "沿固定方向逐行往返",
    "逐区清扫，规划连接路线",
    "比较转向与跨区成本",
    "优先处理高浓度积灰区",
    "残留较多时返回复扫",
    "权衡预计除尘量与行驶能耗",
  ];
let m = sample(),
  g = raster(m),
  src = null,
  sel = null,
  mode = 1,
  page = 0,
  source = -1,
  chosen = 0,
  group = false,
  view = 0,
  runs = [],
  seeds = [],
  playing = false,
  busy = false,
  at = 0,
  duration = 0,
  worker,
  weights = [40, 20, 15, 15, 10],
  gate = 90;
const opt = (label, i) => '<option value="' + i + '">' + label + "</option>",
  btn = (label, fn, cls = "") =>
    '<button class="' + cls + '" onclick="' + fn + '">' + label + "</button>",
  num = (x) => x.toFixed(1),
  stamp = (t) =>
    [Math.floor(t / 60), Math.floor(t % 60)]
      .map((x) => String(x).padStart(2, "0"))
      .join(":");
function msg(t = "") {
  $("notice").textContent = t;
}
function cancel() {
  clearDiagnosis();
  worker?.terminate();
  worker=null;
  busy = playing = false;
  runs = [];
  at = duration = 0;
}
function reset() {
  cancel();
  seeds = [];
  source = -1;
  sel = null;
  g = raster(m);
  msg();
}
$("house").onchange = (e) => {
  if((undoStack.length || draftActive) && !confirm("切换户型会清除当前编辑。确认切换吗？")){
    $("house").value=m.n;
    return;
  }
  stopScan();
  undoStack = [];
  layoutName="";draftActive=false;
  $("saveHint").textContent="Ctrl + S 保存到本机";
  m = sample(+e.target.value);
  src?.close();
  src = null;
  reset();
  tab(0);
};
function tab(n) {
  placement=null;
  wallMode=0;stroke=drag=null;measure=null;erase=false;
  if (document.body.classList.contains("cover")) {
    document.body.classList.remove("cover");
    stopDemo();
    window.scrollTo(0,0);
  }
  playing = false;
  page = n;
  msg();
  document
    .querySelectorAll("nav button")
    .forEach((b, i) => b.classList.toggle("active", i === n+1));
  $("workspace").className = n === 2 ? "off" : n ? "editing" : "";
  $("report").className = n === 2 ? "" : "off";
  $("stats").className = n ? "off" : "";
  $("title").textContent = ["扫地机器人仿真", "编辑我的户型", "清扫成绩对比"][
    n
  ];
  $("subtitle").textContent = [
    "导入自家户型，对比三种清扫路线，找出扫不到的角落。",
    "沿原图拖动画墙，点按开门。选中家具或充电座即可拖动。",
    "先看覆盖率，再按你的偏好给达标算法排名。",
  ][n];
  $("house").innerHTML =
    houses.map(opt).join("") +
    (m.n < 0 ? '<option disabled value="-1">我的户型图</option>' : "");
  $("house").value = m.n;
  if(layoutName)$("house").selectedOptions[0].textContent=layoutName;
  if (n === 2) return report();
  for (let id of ["layers", "transport"]) $(id).classList.toggle("off", !!n);
  if (n === 1) editor();
  else controls();
  rebuild();
}
let gearOpen=false, mapOpen=false;
function controls() {
  let a = mode * 3;
  $("panel").innerHTML =
    connectivity() +
    '<div class="row spread"><h2>仿真设置</h2><span class="badge">本机运行</span></div><h3>清扫模式</h3><div class="tabs">' +
    ["首次探索", "熟悉后清扫","灰尘策略"]
      .map((s, i) => btn(s, "setMode(" + i + ")", i === mode ? "active" : ""))
      .join("") +
    "</div>" +
    '<p class="runHint">一次计算三条路线，随时切换查看。</p>' +
    btn(
      busy
        ? "正在计算三条路线…"
        : playing
          ? "Ⅱ　暂停仿真"
          : at >= duration && duration
            ? "↻　重新播放"
            : at
              ? "▶　继续仿真"
              : "▶　开始仿真",
      "toggle()",
      "green wide",
    ) +
    '<details class="gear" ontoggle="mapOpen=this.open" '+(mapOpen||mode===2||source!==-1||(!mode&&runs.length&&!group)?"open":"")+'><summary>地图设置 · '+(mode===2?"灰尘分布":mode?(source===-1?"完整地图":"探索图"):"空白地图")+'</summary>'+
    (mode===2?'<small>完整地图 · 已知灰尘分布。三种实验策略共用每次清除 80% 的假设。</small>'+btn("绘制灰尘","openLab(1)","link"):mode
      ? '<select id="seed" aria-label="起始地图">' +
        opt("完整地图 · 已确认户型", -1) +
        seeds
          .map((_, i) =>
            opt("探索图 · " + (i === 3 ? partialLabel : names[i]), i),
          )
          .join("") +
        "</select><small>" +
        (seeds.length
          ? "三台机器人各自更新地图"
          : "完成首次探索后，可选用探索图") +
        "</small>"
      : "<p>从空白地图出发，边感知、边建图。</p>" +
        (runs.length && !group
          ? btn("用当前时刻的地图继续清扫 →", "captureMap()", "link")
          : "")) +
    '</details><div class="row spread"><h3>查看路线</h3>' +
    btn(
      group ? "单图查看" : "三图同屏",
      "group=!group;controls();rebuild()",
      "link",
    ) +
    "</div>" +
    [0, 1, 2]
      .map((i) =>
        btn(
          '<span class="bot" style="background:' +
            colors[i] +
            '">0' +
            (i + 1) +
            "</span><span><strong>" +
            names[a + i] +
            "</strong><small>" +
            desc[a + i] +
            "</small></span>",
          "choose(" + i + ")",
          "algo " + (!group && chosen === i ? "active" : ""),
        ),
      )
      .join("") +
    '<details class="gear" ontoggle="gearOpen=this.open" '+(gearOpen||view===3?"open":"")+'><summary>机身与生活场景 <small>'+(m.diameter??35)+' × '+(m.height??9.5)+' cm · '+sceneNames[lifeType]+'</small></summary>'+
    machineControls() + sceneControls() + '</details>'+
    '<div class="row spread">' +
    btn("编辑家具", "tab(1)", "link") +
    btn("成绩对比 →", "tab(2)", "link") +
    '</div><div class="labGroup row">'+btn("双机对比","openPicker(\'pair\')")+btn("专业实验室","openPicker(\'tools\')")+'</div>';
  $("diameter").value = m.diameter ?? 35;
  $("range").value = m.range ?? 1.45;
  if (mode===1) {
    $("seed").value = source;
    $("seed").onchange = (e) => {
      cancel();
      source = +e.target.value;
      tab(0);
    };
  }
}
function hardware(key,value) {
  if(m[key]===value)return;
  m[key] = value;
  if(key==="height"||key==="margin"||key==="climb"){seeds=[];source=-1;}
  saveDraft();
  cancel();
  g = raster(m);
  tab(0);
  msg(g.total ? "参数已更新，请重新仿真。净空条件改变时需重新探索。" : "机身空间不足，请移动充电座或缩小直径。");
}
function placeBox() {
  if (busy) return;
  const r = runs[chosen];
  if (!r) return msg("先开始仿真，再在想测试的时刻放入纸箱。");
  if (r.box) return start();
  const index = frame(r), p = r.frames[index][0];
  // All robots must be clear on both sides of the insertion instant.
  const occupied = new Set();
  for (const robot of runs) {
    const i = frame(robot);
    for (const [v] of robot.frames.slice(i,i+2))
      for (const d of g.offset) {
        occupied.add(v+d);
        // Match the worker's conservative envelope for half-cell waypoints.
        if(g.shift[v])occupied.add(v+d+(g.shift[v]===1?1:g.W));
      }
  }
  for (const [v,t] of r.frames.slice(index+1)) {
    if (t > at+25) break;
    const distance = Math.hypot(v%m.W-p%m.W, Math.floor(v/m.W)-Math.floor(p/m.W))*m.unit;
    if (distance < 1) continue;
    const cells = boxCells(g,v);
    if (cells.length && !cells.some(x=>occupied.has(x) || x===g.dock)) {
      start({cells,start:at,end:at+30});
      return;
    }
  }
  msg("前方没有合适的空地，请拖动时间轴换个时刻。");
}
function choose(i) {
  chosen = i;
  group = false;
  controls();
  rebuild();
}
let partialLabel = "";
function captureMap() {
  const r = runs[chosen],
    j = frame(r);
  seeds[3] = r.known.map((x, i) =>
    r.seenAt[i] >= 0 && r.seenAt[i] <= j ? x : 0,
  );
  partialLabel = names[chosen] + " " + stamp(at);
  cancel();
  source = 3;
  mode = 1;
  tab(0);
  msg("已取用 " + partialLabel + " 时刻的地图，三台机器人将从充电座重新出发。");
}
function setMode(i) {
  if (i !== mode) {
    cancel();
    mode = i;
    mapOpen = false;
    source = -1;
    tab(0);
  }
}
function layer(i) {
  view = i;
  controls();
  paint();
}
function rebuild() {
  $("maps").className = group && !page ? "multi" : "";
  $("maps").innerHTML = (group && !page ? [0, 1, 2] : [chosen])
    .map(
      (i) =>
        '<figure><canvas id="c' +
        i +
        '" aria-label="户型与轨迹"></canvas><figcaption id="cap' +
        i +
        '"></figcaption></figure>',
    )
    .join("");
  if (page === 1) bindCanvas();
  paint();
}
function frame(r, time = at) {
  let l = 0,
    h = r.frames.length;
  while (l + 1 < h) {
    let mid = (l + h) >> 1;
    if (r.frames[mid][1] <= time) l = mid;
    else h = mid;
  }
  return l;
}
function vals(r, j = r.frames.length - 1) {
  let [, t, c, h, e] = r.frames[j];
  return metricScores(c,r.total,t,r.limit,h,e,r.home);
}
function metricScores(c,total,t,limit,h,e,home){
  return [
    (100 * c) / total,
    Math.max(0, 100 - (t / limit) * 100),
    h ? (100 * c) / h : 0,
    Math.max(0, 100 - e),
    home ? 100 : 0,
  ];
}
function paint() {
  if (page === 2) return;
  $("mapTitle").textContent =
    (layoutName || (m.n < 0 ? "我的户型" : houses[m.n].split(" · ")[0])) +
    "　" +
    (page
      ? "平面编辑"
      : busy
        ? "计算中"
        : playing
          ? "清扫中"
          : duration && at >= duration
            ? "已完成"
            : at
              ? "已暂停"
              : "待清扫");
  $("legend").innerHTML = (
    page
      ? [
          ["#dba393", "家具"],
          ["#374750", "墙体"],
          ["#edbfb2", "不可清扫"],
          ...(layoutAudit().isolated.length ? [["#eead55","不连通"]] : []),
          ["#008465", "选中"],
        ]
      : view===3 ? [["#299e74","可进入"],["#e8bb39","余量不足 1 cm"],["#d55359","净空不足"],["#ed8c32","通道受限"],["#34424a","封闭 / 支脚"]] : [
          ["#14795a", "机器人"],
          ["#80ceb7", "已清扫"],
          [view === 1 ? "#e99541" : view === 2 ? "#00a9bd" : colors[chosen], ["清扫路径","重复清扫","探测射线"][view]],
          ["#929da0", "未探明"],
          ["#374750", "墙体"],
        ]
  )
    .map(
      ([v, l]) => '<span><i style="background:' + v + '"></i>' + l + "</span>",
    )
    .join("");
  for (let i of group && !page ? [0, 1, 2] : [chosen]) {
    let r = page ? null : runs[i],
      j = r ? frame(r) : 0;
    const preview=page===1&&placement?.preview.length?{...m,a:m.a.concat(placement.preview)}:m;
    draw($("c" + i), preview, g, r, j, view, page, sel);
    if(page===1&&placement)paintPlacement($("c"+i));
    const intent = r && (r.frames[j][7] || (j === r.frames.length-1 ? r.reason : "重新规划"));
    $("cap" + i).innerHTML =
      group && !page
        ? '<b style="color:' +
          colors[i] +
          '">' +
          names[mode * 3 + i] +
          "</b>" +
          (r
            ? "<br>覆盖 " +
              num(vals(r, j)[0]) +
              "% · " +
              num((r?.frames[j][6] || 0) * m.unit) +
              " m<br><small>剩余电量 " +
              num(vals(r, j)[3]) +
              "%　" +
              (j === r.frames.length - 1
                ? r.reason
                : r.frames[j][5]
                  ? "返航中"
                  : intent) +
              "</small>"
            : "")
        : !page && view===2 && intent ? '<small>'+names[r.id]+' · '+intent+(r.frames[j][8]!=null?'　◎ 当前目标':'')+'</small>' : "";
  }
  if (page) return;
  document
    .querySelectorAll("#layers button")
    .forEach((b, i) => b.classList.toggle("active", i === view));
  const current = runs[chosen], box = current?.box;
  $("box").textContent = box ? "撤去纸箱并重跑" : "前方放纸箱";
  $("box").disabled = busy || !current || !!lifeType;
  $("sensorInfo").textContent = box
    ? stamp(box.start)+" 放入 · "+stamp(box.end)+" 移走　"+runs.map((r,i)=>
      "0"+(i+1)+" "+(r.detected>=0 && r.frames[r.detected][1]<=at ? stamp(r.frames[r.detected][1])+" 发现" : "未发现")).join("　")
    : "360° 扫描 · 72 条射线　"+(current ? "按所选路线放置纸箱，三图同步测试" : "启动后可在机器人前方放置临时障碍");
  paintScene(current);
  renderInsight(current);
  $("dustLive").hidden=!m.dust;
  if(m.dust){
    const d=dustAt(m.dust,g,current,current?frame(current):-1,true);
    $("dustRate").textContent=d.initial?names[mode*3+chosen]+" · 已清除 "+num(100*d.clean/d.initial)+"%":"暂无可统计的灰尘";
  }
  $("clock").textContent = stamp(at);
  $("time").max = duration || 1;
  $("time").value = at;
  $("play").textContent = playing ? "Ⅱ" : "▶";
  $("play").setAttribute("aria-label",playing?"暂停仿真":at>=duration&&duration?"重新播放":at?"继续仿真":"开始仿真");
  let r = runs[chosen],
    j = r ? frame(r) : 0,
    v = r ? vals(r, j) : [0, 0, 100, 100],
    s = m.unit ** 2;
  $("stats").innerHTML = group
    ? ""
    : ["可清扫面积", "覆盖率", "移动距离", "重复清扫率", "剩余电量"]
        .map(
          (l, i) =>
            '<div class="card"><small>' +
            l +
            "</small><b>" +
            [
              num(s * g.total) + " m²",
              num(v[0]) + "%",
              num((r?.frames[j][6] || 0) * m.unit) + " m",
              num(100 - v[2]) + "%",
              num(v[3]) + "%",
            ][i] +
            "</b></div>",
        )
        .join("");
}
let trialPlanKey;
function start(box = null, script = null) {
  if(mode===2&&!m.dust?.some((v,i)=>v&&!g.wall[i])){openLab(1);return;}
  if (!g.total) return msg("起点无效，请编辑户型，将充电座移到空旷地面。");
  cancel();
  busy = true;
  msg();
  controls();
  paint();
  let pending = [];
  const job = worker = new Worker(lifeType ? "scene-worker.js?v=life36" : "engine.js?v=life36");
  worker.onerror = () => {
    if(job!==worker)return;
    cancel();
    msg("计算失败，请检查本地服务。");
    if(page===2)report();
    if (!page) controls();
  };
  worker.onmessage = ({ data }) => {
    if(job!==worker)return;
    if (data.error) {
      cancel();
      msg(data.error);
      if (!page) controls();
      if(page===2)report();
      return;
    }
    if (data !== "done") {
      pending.push(data);
      return;
    }
    worker.terminate();
    worker=null;
    busy = false;
    runs = pending;
    if (!mode) seeds = runs.map((r) => r.known);
    duration = Math.max(...runs.map((r) => r.frames.at(-1)[1]));
    playing = page === 0 && !box && !document.querySelector("dialog[open]") && !document.body.classList.contains("cover");
    if (box) {
      at = box.start;
      msg("已暂停在纸箱出现时。建议用 1× 或 10× 观察绕行，30 秒后移走纸箱。");
    }
    if (page === 2) {
      if(comparison) msg("复测完成。切换诊断算法可逐一查看变化，户型编辑中可撤销试摆。");
      report();
    }
    if (!page) {
      controls();
      paint();
    }
  };
  trialPlanKey=JSON.stringify(m);
  worker.postMessage({
    m, box, script, settings:{type:lifeType,level:lifeLevel,seed:lifeSeed},
    ids: [0, 1, 2].map((i) => mode * 3 + i),
    seed: !mode ? null : source < 0 ? g.wall.map((x) => x + 1) : seeds[source],
  });
}
function toggle() {
  if (busy) return;
  if (!runs.length) return start();
  if (at >= duration) at = 0;
  if (runs[0]?.box) msg();
  playing = !playing;
  controls();
  paint();
}
function rewind() {
  playing = false;
  at = 0;
  controls();
  paint();
}
function finish() {
  if (!runs.length) return msg("请先开始仿真");
  playing = false;
  at = duration;
  controls();
  paint();
}
$("time").oninput = (e) => {
  playing = false;
  at = duration ? +e.target.value : 0;
  controls();
  paint();
};
let lastTime = 0;
function loop(t) {
  if (t - lastTime > 30) {
    if (playing) {
      at = Math.min(
        duration,
        at + Math.min(0.2, (t - lastTime) / 1000) * parseFloat($("speed").value),
      );
      if (at >= duration) {
        playing = false;
        controls();
      }
      paint();
    }
    lastTime = t;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
function report() {
  if (!runs.length) {
    $("report").innerHTML =
      '<div class="card"><h2>' +
      (busy ? "正在计算三种算法…" : "还没有本轮成绩") +
      "</h2><p>开始仿真后，可随时查看三种算法的完整结果。</p>" +
      btn("返回清扫仿真", "tab(0)", "green") +
      "</div>";
    return;
  }
  beginDiagnosis();
  $("report").innerHTML =
    '<section class="card" id="overview"></section><section class="card" id="health"></section>'+sceneReport()+'<div class="card" id="scoreTable"><div class="row spread"><h2>' +
    (mode===2?"灰尘策略 · 完整地图":mode
      ? "熟悉后清扫 · " +
        (source < 0
          ? "完整地图"
          : (source === 3 ? partialLabel : names[source]) + "探索图")
      : "首次探索 · 空白地图") +
    "</h2>" +
    btn("三图回放", "group=true;at=0;tab(0);toggle()") +
    '</div><div id="result"></div></div><div class="analysis"><div class="card"><h2>调整排名规则</h2>' +
    ["最低覆盖率", "覆盖率", "用时", "减少重复", "节能", "返航"]
      .map(
        (x, i) =>
          "<label>" +
          x +
          '<input type="range" min="0" max="100" value="' +
          (i ? weights[i - 1] : gate) +
          '" oninput="adjust(' +
          i +
          ',+this.value)"><output id="o' +
          i +
          '"></output></label>' +
          (i ? "" : "<hr><small>相对权重 · 按总和自动换算</small>"),
      )
      .join("") +
    '</div><div class="card"><h2>五项得分</h2><div id="radar"></div></div></div>'+bookBanner()+labReport();
  score();
}
function replayRoute(i){
  group=false;
  chosen=i;
  at=0;
  view=0;
  tab(0);
  toggle();
  $("maps").scrollIntoView({block:"nearest"});
}
function jumpToWeights(){
  const slider=$("report").querySelector(".analysis input");
  slider.focus({preventScroll:true});
  slider.closest(".analysis").scrollIntoView({block:"start"});
}
function adjust(i, v) {
  if (i) weights[i - 1] = v;
  else gate = v;
  score();
}
function score() {
  let sum = weights.reduce((a, b) => a + b, 0);
  [gate, ...weights].forEach(
    (x, i) => ($("o" + i).textContent = x + (i ? "" : "%")),
  );
  let rows = runs.map((r, i) => {
    let v = vals(r),
      pts = v.reduce((s, x, k) => s + weights[k] * x, 0) / (sum || 1);
    return { r, i, v, pts: +pts.toFixed(2), ok: v[0] >= gate };
  });
  rows.sort((a, b) => b.ok - a.ok || b.pts - a.pts);
  const recommendation=renderDiagnosis(rows,sum);
  const canRank=sum>0&&!layoutAudit().open;
  $("overview").innerHTML=
    '<div class="row spread"><small>本轮结论 · '+(m.n<0?"导入户型":"样板房")+' · 最低覆盖率 '+gate+'%</small>'+
    btn("调整排名规则 ↓","jumpToWeights()","link")+
    '</div><h2>'+recommendation+'</h2><div class="routeSummary">'+
    rows.map(({r,v,i,pts,ok})=>{
      const top=canRank&&ok&&pts===rows[0].pts;
      const label=!ok?"未达标":!canRank?"暂不排名":pts.toFixed(2)+" 分";
      return '<button class="'+(top?"best":"")+'" onclick="replayRoute('+i+')">'+
        '<span class="row spread"><strong>'+names[r.id]+'</strong><b>'+label+'</b></span>'+
        '<span>覆盖 '+num(v[0])+'%　·　用时 '+stamp(r.frames.at(-1)[1])+'</span>'+
        '<small>实扫 '+areaText(r.frames.at(-1)[2])+'　回放 →</small></button>';
    }).join("")+'</div><small>同一机身下的路线对比 · 按达标后的加权得分排序</small>';

  $("result").innerHTML =
    "<p>" +
    (layoutAudit().open ? "请先核对外墙，暂不排名" : sum
      ? rows[0].ok
        ? "达标后按加权分数排序 · 电量为估算值"
        : "本组暂无达标机器人"
      : "请至少设置一项非零权重") +
    '</p><div class="scroll"><table><tr>' +
    [
      "排名",
      "算法",
      "覆盖率",
      "实扫面积",
      "重复率",
      "用时",
      "路程",
      "耗电",
      "转向次数",
      ...(runs[0].box ? ["发现纸箱","等待"] : []),
      "状态",
      "综合分",
      "回放",
    ]
      .map((x) => "<th>" + x + "</th>")
      .join("") +
    "</tr>" +
    rows
      .map(
        ({ r, i, v, pts, ok }) =>
          "<tr>" +
          [
            ok && canRank ? 1 + rows.findIndex((a) => a.ok && a.pts === pts) : "—",
            '<b style="color:' + colors[i] + '">' + names[r.id] + "</b>",
            num(v[0]) + "%",
            areaText(r.frames.at(-1)[2]),
            num(100 - v[2]) + "%",
            stamp(r.frames.at(-1)[1]),
            num(r.frames.at(-1)[6] * m.unit) + " m",
            num(100 - v[3]) + "%",
            r.turns,
            ...(r.box ? [r.detected < 0 ? "未发现" : stamp(r.frames[r.detected][1]),num(r.waiting)+" s"] : []),
            r.reason,
            ok ? (sum ? pts : "—") : gate-v[0]<0.05 ? "差不足 0.05 个百分点" : "差 " + num(gate - v[0]) + " 个百分点",
            btn("查看", "backTo(" + i + ")"),
          ]
            .map((x) => "<td>" + x + "</td>")
            .join("") +
          "</tr>",
      )
      .join("") +
    "</table></div>";
  function pt(i, v) {
    let a = (i * 2 * Math.PI) / 5;
    return [180 + Math.sin(a) * v, 137 - Math.cos(a) * v];
  }
  const poly = (vs, c) =>
    '<polygon points="' +
    vs.map((n, i) => pt(i, n).join(",")).join(" ") +
    '" fill="' +
    c +
    '18" stroke="' +
    c +
    '" stroke-width="1.7"/>';
  $("radar").innerHTML =
    '<svg viewBox="0 0 360 260">' +
    [25, 50, 75, 100].map((k) => poly(Array(5).fill(k), "#becdc9")).join("") +
    runs.map((r, i) => poly(vals(r), colors[i])).join("") +
    ["覆盖率", "用时", "减少重复", "节能", "返航"]
      .map(
        (s, i) =>
          '<text x="' +
          pt(i, 122)[0] +
          '" y="' +
          pt(i, 122)[1] +
          '" text-anchor="middle" font-size="13">' +
          s +
          "</text>",
      )
      .join("") +
    "</svg>";
  $("result").innerHTML +=
    "<details><summary>查看漏扫原因与补图记录</summary>" +
    runs
      .map((r, i) => {
        let miss = 0,
          newCells = 0;
        g.target.forEach((v, k) => {
          if (v && !r.known[k]) miss++;
          if (v && r.seenAt[k] > 0) newCells++;
        });
        let knownMiss = g.total - r.frames.at(-1)[2] - miss;
        return (
          "<p>" +
          names[r.id] +
          "　新探明 " +
          num(newCells * m.unit ** 2) +
          " m²　未发现 " +
          num(miss * m.unit ** 2) +
          " m²　已知漏扫 " +
          num(knownMiss * m.unit ** 2) +
          " m²　" +
          (r.events.length ? btn("回看新发现", "backTo(" + i + ")") : "") +
          "</p>"
        );
      })
      .join("") +
    "</details>";
}
function backTo(i) {
  group = false;
  chosen = i;
  at = runs[i].events.length
    ? runs[i].frames[runs[i].events.at(-1)][1]
    : duration;
  tab(0);
  layer(1);
}
