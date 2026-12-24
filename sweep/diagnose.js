if (typeof importScripts === "function" && typeof raster === "undefined") importScripts("world.js?v=space35");
const exterior=typeof require==="function" ? require("./world").exteriorCells : exteriorCells;
const buildGrid = typeof require === "function" ? require("./world").raster : raster;

function diagnose(plan, challenge=false, locked=[],maxMove=75) {
  const base = buildGrid(plan), { W, H, unit, N } = base;
  const outside=exterior(plan);
  const blind=[], moves=[];
  if(outside[base.dock]) return {open:true,blind,moves};
  for(let i=0;i<N;i++)
    if(!outside[i] && !base.wall[i] && !base.target[i]) blind.push(i);
  if (!blind.length && !challenge) return {blind,moves};
  const overlap=(a,b)=>a.x<b.x+b.w && b.x<a.x+a.w && a.y<b.y+b.h && b.y<a.y+a.h;
  const types=["椅子","纸箱","盆栽","茶几","沙发","餐桌","书桌","床"];
  const candidates=plan.a.map((o,i)=>({o,i})).filter(({o,i})=>types.includes(o.k)&&!locked.includes(i))
    .sort((a,b)=>types.indexOf(a.o.k)-types.indexOf(b.o.k)).slice(0,24);
  for(const {o,i} of candidates) {
    let best=null, alternative=null;
    for(const [dx,dy,dir] of [[1,0,"右"],[-1,0,"左"],[0,1,"下"],[0,-1,"上"]]) {
      for(let step=1;step*unit<=maxMove/100+.00001;step++) {
        const next={...o,x:o.x+dx*step,y:o.y+dy*step};
        if(next.x<0 || next.y<0 || next.x+o.w>W || next.y+o.h>H ||
           outside[next.x+next.y*W] ||
           plan.a.some(b=>b!==o && b.k!=="地毯" && overlap(next,b)) ||
           plan.openings?.some(b=>overlap(next,b))) break;
        const a=plan.a.slice();
        a[i]=next;
        const trial=buildGrid({...plan,a});
        const gain=trial.total-base.total;
        if(challenge && trial.total && gain<=0 && (!alternative || gain<alternative.gain))
          alternative={i,next,gain,step,dir};
        if(gain<=0 || (best && (gain<best.gain || (gain===best.gain && step>=best.step)))) continue;
        const added=[],lost=[];
        for(let v=0;v<N;v++) {
          if(trial.target[v] && !base.target[v]) added.push(v);
          if(!trial.target[v] && base.target[v]) lost.push(v);
        }
        best={i,next,gain,step,dir,added,lost};
      }
    }
    if(best) moves.push(best);
    else if(alternative) moves.push(alternative);
  }
  moves.sort((a,b)=>b.gain-a.gain || a.step-b.step);
  return {blind,moves:moves.slice(0,3)};
}
if(typeof module!=="undefined") module.exports=diagnose;
else onmessage=e=>postMessage(diagnose(e.data));
