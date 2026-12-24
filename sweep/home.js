const demoPlan=sample(0), demoGrid=raster(demoPlan);
const lowMotion=matchMedia("(prefers-reduced-motion: reduce)");
let demoRun, demoWorker, demoAnimation, demoAt=0, demoMoving=!lowMotion.matches;
function stopDemo(){
  cancelAnimationFrame(demoAnimation);
  demoWorker?.terminate();
  demoWorker=null;
}
function previewFrame(){
  if(!demoRun) return;
  const j=frame(demoRun,demoAt), f=demoRun.frames[j];
  draw($("demoMap"),demoPlan,demoGrid,demoRun,j,0,false,null,demoAt);
  const ratio=100*f[2]/demoRun.total;
  $("demoPercent").textContent=num(ratio)+"%";
  $("demoFill").style.width=ratio+"%";
  $("demoTime").textContent=stamp(demoAt);
}
function animateDemo(){
  cancelAnimationFrame(demoAnimation);
  $("demoPlay").textContent=demoMoving?"Ⅱ":"▶";
  $("demoPlay").setAttribute("aria-label",demoMoving?"暂停演示":"播放演示");
  previewFrame();
  if(!demoRun || !demoMoving) return;
  let last=performance.now();
  function step(now){
    if(now-last>=38){
      if(!$("picker").open && !$("book").open && !quiz.open && !$("help").open){
        demoAt+=Math.min(now-last,1000)*0.010;
        if(demoAt>demoRun.frames.at(-1)[1]) demoAt=0;
        previewFrame();
      }
      last=now;
    }
    demoAnimation=requestAnimationFrame(step);
  }
  demoAnimation=requestAnimationFrame(step);
}
function toggleDemo(){
  demoMoving=!demoMoving;
  animateDemo();
}
function showHome(){
  stopDemo();
  playing=false;
  document.body.classList.add("cover");
  document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("active",b.id==="homeTab"));
  $("activePlan").textContent=pickPlan();
  $("launch").textContent=m.n<0 || runs.length || undoStack.length ? "继续当前仿真　→":"用样板房体验　→";
  window.scrollTo(0,0);
  animateDemo();
  if(demoRun) return;
  draw($("demoMap"),demoPlan,demoGrid,null,0,0,false,null);
  const w=demoWorker=new Worker("engine.js?v=space35");
  w.onmessage=({data})=>{
    if(w!==demoWorker || data==="done")return;
    if(!data.frames) return w.onerror();
    demoRun=data;
    demoAt=data.frames.at(-1)[1]*.23;
    w.terminate();
    demoWorker=null;
    animateDemo();
  };
  w.onerror=()=>{
    w.terminate();
    $("demoPercent").textContent="预览不可用";
    $("demoPlay").disabled=true;
  };
  w.postMessage({m:demoPlan,ids:[3],seed:demoGrid.wall.map(v=>v+1)});
}
function useSample(n){
  if(m.n<0 && !draftActive && !undoStack.length && !confirm("切换样板房将清除当前户型编辑。继续吗？"))return;
  $("house").value=n;
  $("house").dispatchEvent(new Event("change"));
}
function listSamples(){
  houses.forEach((title,i)=>{
    const plan=sample(i), grid=raster(plan);
    const entry=document.createElement("button");
    const [name,kind]=title.split(" · ");
    entry.innerHTML='<canvas aria-hidden="true"></canvas><span><strong>'+name+'</strong> '+kind+'</span><small>可扫 '+num(grid.total*plan.unit**2)+' m²</small>';
    entry.onclick=()=>useSample(i);
    $("samples").append(entry);
    draw(entry.firstChild,plan,grid,null,0,0,false,null,0,4);
  });
}
tab(0);
showHome();
listSamples();
