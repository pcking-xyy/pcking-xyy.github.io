importScripts("world.js?v=space35","diagnose.js?v=space35","scenes.js?v=life1","station.js?v=space35");
onmessage=({data:{plan,models,locked,maxMove=75,station}})=>{
  try{
    if(station)return postMessage({stations:stationSites(plan,station)});
    const base=raster(plan),choices=[],seen=new Set();
    const gaps=doorGaps(plan).flatMap(o=>o.cells.map(p=>({x:p%plan.W,y:Math.floor(p/plan.W),w:1,h:1})));
    const root={...plan,openings:[...(plan.openings||[]),...gaps]};
    function place(h,move){
      const a=h.a.slice();
      a[move.i]=move.next;
      return {...h,a};
    }
    function evaluate(h,moves){
      for(const model of [null,...models]){
        const variant=model?{...h,diameter:model.diameter,height:model.height}:h;
        const trial=raster(variant);
        if(!trial.total)continue;
        const key=JSON.stringify([model?.model,...moves.map(v=>[v.i,v.next.x,v.next.y])]);
        if(seen.has(key))continue;
        seen.add(key);
        choices.push({model,moves,total:trial.total,gain:trial.total-base.total,
          steps:moves.reduce((sum,o)=>sum+o.step,0)});
      }
    }
    evaluate(root,[]);
    // Search one and two successive improvements with the current and best alternative footprint.
    const alternative=choices.filter(x=>x.model).sort((a,b)=>b.gain-a.gain)[0]?.model;
    for(const model of [null,alternative]){
      if(model===undefined)continue;
      const house=model?{...root,diameter:model.diameter,height:model.height}:root;
      for(const first of diagnose(house,false,locked,maxMove).moves){
        const h=place(house,first);
        evaluate(place(root,first),[first]);
        for(const second of diagnose(h,false,[...locked,first.i],maxMove).moves)
          evaluate(place(place(root,first),second),[first,second]);
      }
    }
    choices.sort((a,b)=>b.total-a.total || a.moves.length-b.moves.length || a.steps-b.steps || !!a.model-!!b.model);
    const pick=f=>choices.find(x=>x.gain>0&&f(x));
    const single=choices.filter(x=>!x.model&&x.moves.length===1&&x.gain>0).sort((a,b)=>a.steps-b.steps||b.total-a.total)[0];
    postMessage({results:[single,pick(x=>!x.model),pick(x=>x.model&&!x.moves.length),pick(()=>true)]});
  }catch(e){postMessage({error:e.message});}
};
