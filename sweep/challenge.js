const quiz=$("challenge"), board=$("quizMap");
let game, quizWorker, replayFrame, resumeSweep;
function stopChallenge(){
  quizWorker?.terminate();
  cancelAnimationFrame(replayFrame);
}
quiz.onclose=()=>{
  stopChallenge();
  if(resumeSweep && !page && runs.length) playing=true;
  game=null;
};
function openChallenge(){
  resumeSweep=playing;
  playing=false;
  if(!page) controls();
  quiz.showModal();
  quizRound(structuredClone(m));
}
function quizRound(plan){
  stopChallenge();
  const q=game={plan,grid:raster(plan),moves:[],pick:-1,answer:-1,view:-1};
  $("quizHouse").textContent="挪一挪挑战　/　"+(plan.n<0?"我的户型":houses[plan.n]);
  $("quizActions").innerHTML=$("quizChoices").innerHTML="";
  $("quizStatus").textContent="正在寻找可以挪动的家具…";
  $("quizLegend").textContent="仅在户型副本中试摆，退出后保留原布局。";
  quizPaint();
  const w=quizWorker=new Worker("challenge-worker.js?v=space35");
  function fail(reason){
    if(game!==q) return;
    w.terminate();
    q.moves=[];
    quizPaint();
    $("quizStatus").textContent=reason;
    $("quizChoices").innerHTML="";
    $("quizActions").innerHTML=btn("换一套样板房","quizNext()","green");
  }
  w.onerror=()=>fail("本轮无法加载仿真引擎。");
  w.onmessage=({data})=>{
    if(game!==q) return;
    if(data.error) return fail(data.error);
    if(data.moves) q.moves=data.moves;
    if(data.results){
      w.terminate();
      q.results=data.results;
      q.best=Math.max(...q.results.slice(1).map(x=>x.area));
    }
    quizPanel();
    quizPaint();
  };
  w.postMessage(plan);
}
function quizNext(){
  const order=[4,2,5,1,3,0];
  quizRound(sample(order[(order.indexOf(game.plan.n)+1)%order.length]));
}
function quizArea(n){
  return (n*game.plan.unit**2).toFixed(2)+" m²";
}
function quizDelta(n){
  return (n>0?"+":"")+quizArea(n);
}
function quizPanel(){
  const q=game,done=q.answer>=0,base=q.results?.[0];
  const metric=q.plan.n<0&&!q.plan.calibrated?" · 比例待校准":"";
  const label=i=>"ABC"[i];
  const description="完整地图 · 方向与顺序优化 · "+(q.plan.diameter??35)+" cm"+metric;
  $("quizStatus").innerHTML=done?
    '<strong>'+(q.results[q.answer+1].area===q.best?"猜中了！":"再看看其他摆法")+'</strong><p>你选了 '+label(q.answer)+'，实扫变化 '+quizDelta(q.results[q.answer+1].area-base.area)+'。原布局扫过 '+quizArea(base.area)+'。'+(q.best<=base.area?'本组没有方案比原来扫得更多，建议保留原位。':'')+'</p>':
    '<strong>猜猜哪种摆法扫得最多</strong><p>点选家具，预览移动方向。每个方案都从原布局出发，以实扫面积决胜。</p>';
  $("quizChoices").innerHTML=q.moves.map((a,i)=>{
    const result=q.results?.[i+1],win=done&&result.area===q.best;
    const text=a.next.k+"向"+a.dir+"移 "+num(a.step*q.plan.unit*100)+" cm";
    return btn('<b>'+label(i)+'</b><span>'+text+(done?'<small>'+quizDelta(result.area-base.area)+(win?' · 本组最多':'')+(i===q.answer?' · 你的选择':'')+'</small>':'')+'</span>',
      "quizPick("+i+")", "quizOption"+((done?q.view:q.pick)===i?" active":""));
  }).join("");
  $("quizActions").innerHTML=(done?
    '<div class="row">'+btn("看原布局","quizPick(-1)")+btn("回放路线","quizReplay()")+'</div>'+btn("挑战下一套 →","quizNext()","green wide"):
    '<button class="green wide" onclick="quizReveal()" '+(q.pick<0||!q.results?'disabled':'')+'>'+(!q.results?"正在复测各方案…":q.pick<0?"请先选择家具":"确认选择，揭晓结果")+'</button>')+
    '<small>'+description+'</small>';
  $("quizLegend").textContent=done?"绿色为新增实扫，红色为减少实扫":"虚线为原位 · 实线为试摆位置";
}
function quizPick(i){
  cancelAnimationFrame(replayFrame);
  if(game.answer<0) game.pick=i;
  else game.view=i;
  quizPanel();
  quizPaint();
}
function quizReveal(){
  game.view=game.answer=game.pick;
  quizPanel();
  quizPaint();
}
function quizReplay(){
  cancelAnimationFrame(replayFrame);
  const start=performance.now();
  function tick(now){
    const t=Math.min(1,(now-start)/5200);
    quizPaint(t);
    if(t<1) replayFrame=requestAnimationFrame(tick);
  }
  replayFrame=requestAnimationFrame(tick);
}
function quizPaint(progress=1){
  const q=game,{plan,grid,moves}=q,{W,H}=plan;
  const done=q.answer>=0,index=done?q.view:q.pick,move=moves[index];
  const shown=move?{...plan,a:plan.a.map((o,i)=>i===move.i?move.next:o)}:plan;
  draw(board,shown,grid,null,0,0,false,null);
  const ctx=board.getContext("2d");
  if(done){
    const result=q.results[index+1],base=q.results[0],path=result.path;
    if(progress<1){
      const end=Math.floor(progress*(path.length-1));
      ctx.beginPath();
      for(let j=0;j<=end;j++){
        const v=path[j];
        ctx.lineTo(v%W+.5,Math.floor(v/W)+.5);
      }
      ctx.strokeStyle="#008267ad";ctx.lineWidth=.46;ctx.stroke();
      ctx.beginPath();ctx.arc(path[end]%W+.5,Math.floor(path[end]/W)+.5,grid.radius,0,Math.PI*2);
      ctx.fillStyle="#fff";ctx.fill();ctx.strokeStyle="#006e55";ctx.stroke();
      $("quizLegend").textContent="路线快放 · "+Math.floor(progress*100)+"%";
      return;
    }
    for(let v=0;v<grid.N;v++){
      const diff=result.cleaned[v]-base.cleaned[v];
      if(index<0?!result.cleaned[v]:!diff) continue;
      ctx.fillStyle=index<0?"#0dbe8c52":diff>0?"#00a577cc":"#e35347d9";
      ctx.fillRect(v%W,Math.floor(v/W),1,1);
    }
    $("quizLegend").textContent=(index<0?"原布局":("ABC"[index]+" 方案"))+" · 实扫 "+quizArea(result.area)+" · "+stamp(result.seconds)+(result.home?" · 已返航":" · 未返航")+(index<0?"":"　绿增 / 红减");
  }
  if(move){
    const old=plan.a[move.i],next=move.next;
    ctx.lineWidth=.35;ctx.strokeStyle="#006247";
    ctx.strokeRect(next.x,next.y,next.w,next.h);
    ctx.setLineDash([.7,.5]);ctx.strokeStyle="#344457";
    ctx.strokeRect(old.x,old.y,old.w,old.h);
    ctx.setLineDash([]);
  }
  if(done) return;
  q.tags=[];
  const rad=Math.max(W,H)/36;
  moves.forEach((a,i)=>{
    const o=plan.a[a.i],cx=o.x+o.w/2,cy=o.y+o.h/2;
    let x=cx,y=cy;
    for(const [dx,dy] of [[0,0],[0,-1],[0,1],[-1,0],[1,0],[-1,-1],[1,1]]){
      x=Math.min(W-rad,Math.max(rad,cx+dx*rad*2.4));
      y=Math.min(H-rad,Math.max(rad,cy+dy*rad*2.4));
      if(q.tags.every(p=>Math.hypot(p.x-x,p.y-y)>2.1*rad))break;
    }
    q.tags.push({x,y,rad,o});
    ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(x,y);ctx.strokeStyle="#162f35";ctx.stroke();
    ctx.beginPath();ctx.arc(x,y,rad,0,Math.PI*2);
    ctx.fillStyle=i===index?"#007857":"#233d42";ctx.fill();
    ctx.lineWidth=.32;ctx.strokeStyle="white";ctx.stroke();
    ctx.fillStyle="white";ctx.font="bold "+rad*1.2+"px Arial";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText("ABC"[i],x,y);
  });
}
board.onclick=e=>{
  if(!game || game.answer>=0 || !game.tags) return;
  const r=board.getBoundingClientRect(),{W,H}=game.plan;
  const scale=Math.min(r.width/W,r.height/H);
  const x=(e.clientX-r.left-r.width/2)/scale+W/2,y=(e.clientY-r.top-r.height/2)/scale+H/2;
  let index=game.tags.findIndex(p=>Math.hypot(x-p.x,y-p.y)<=p.rad);
  if(index<0) index=game.tags.findIndex(({o})=>x>=o.x&&x<o.x+o.w&&y>=o.y&&y<o.y+o.h);
  if(index>=0) quizPick(index);
};
