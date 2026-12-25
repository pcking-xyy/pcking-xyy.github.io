const demoPlan=sample(0), demoGrid=raster(demoPlan);
const lowMotion=matchMedia("(prefers-reduced-motion: reduce)");
let demoRun, demoWorker, demoAnimation, demoAt=0, demoMoving=!lowMotion.matches;
function stopDemo(){
  cancelAnimationFrame(demoAnimation);
  demoWorker?.terminate();
  demoWorker=null;
}
let demoCase=0;
function showCase(which){
  demoCase=which;
  document.querySelectorAll(".storySwitch button").forEach((el,i)=>el.setAttribute("aria-pressed",String(i===which)));
  const result=$("caseResult"),canvas=$("demoMap");
  result.hidden=!which;
  document.querySelector(".demoBar").hidden=!!which;
  if(!which){
    $("demoMode").textContent="弓字形覆盖 · 10×";
    canvas.setAttribute("aria-label","样板房清扫路线演示");
    draw(canvas,demoPlan,demoGrid,null,0,0,false,null,0);
    animateDemo();
    return;
  }
  cancelAnimationFrame(demoAnimation);
  const bed=demoPlan.a.find(o=>o.k==="床");
  const plan={...demoPlan,diameter:35,height:which===1?10:9,margin:.5},grid=raster(plan);
  const pass=clearance(bed,plan)>=0;
  $("demoMode").textContent="主卧 · 床底净高 "+bed.gap+" cm";
  draw(canvas,plan,grid,null,0,0,false,null,0);
  const ctx=canvas.getContext("2d");
  ctx.setTransform(canvas.width/plan.W,0,0,canvas.height/plan.H,0,0);
  ctx.fillStyle=pass?"#00976bc4":"#d33c35aa";
  let count=0;
  for(let y=bed.y;y<bed.y+bed.h;y++)for(let x=bed.x;x<bed.x+bed.w;x++){
    if(grid.target[y*grid.W+x])count++;
    else if(pass)continue;
    ctx.fillRect(x,y,1,1);
  }
  ctx.lineWidth=.45;ctx.strokeStyle=pass?"#08664d":"#b02b25";
  ctx.strokeRect(bed.x,bed.y,bed.w,bed.h);
  const area=(count*plan.unit**2).toFixed(2);
  const title=pass?"床底可扫 "+area+" ㎡":"还差 0.5 cm，进不了床底";
  const reason="机身高 "+plan.height+" cm + 余量 0.5 cm "+(pass?"≤":"＞")+" 净高 "+bed.gap+" cm";
  result.innerHTML="<strong>"+title+"</strong><span>"+reason+"</span>";
  canvas.setAttribute("aria-label",title+"。"+reason);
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
  if(demoCase)return;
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
  if(demoCase)showCase(0);else animateDemo();
  if(demoRun) return;
  draw($("demoMap"),demoPlan,demoGrid,null,0,0,false,null);
  const w=demoWorker=new Worker("engine.js?v=life36");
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
