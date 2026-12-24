// Reuse the same planner and placement checks as the simulation and report.
importScripts("engine.js?v=space35", "diagnose.js?v=space35");
function trial(plan) {
  const grid = raster(plan);
  const result = run(plan, 5, grid.wall.map(v=>v+1));
  const cleaned = new Uint8Array(grid.N);
  for(const [p,,,,,back] of result.frames)
    if(!back) for(const d of grid.brush) if(!grid.wall[p+d]) cleaned[p+d]=1;
  const last=result.frames.at(-1);
  return {cleaned, area:last[2], home:result.home,
    path:result.frames.map(f=>f[0]), seconds:last[1]};
}
onmessage = ({data:plan})=>{
  try {
    const {moves,open}=diagnose(plan,true);
    if(!raster(plan).total || open || moves.length<2){
      postMessage({error:open?"外墙有缺口，请先检查墙线。":"这个户型没有足够的可比方案，请检查起点或换套户型。"});
      return;
    }
    for(let i=moves.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [moves[i],moves[j]]=[moves[j],moves[i]];
    }
    postMessage({moves});
    const results=[trial(plan)];
    for(const move of moves) {
      const a=plan.a.slice();
      a[move.i]=move.next;
      results.push(trial({...plan,a}));
    }
    postMessage({results});
  } catch(e) {
    postMessage({error:"本轮计算失败，请检查户型后再试。"});
  }
};
