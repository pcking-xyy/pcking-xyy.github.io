// Event generation uses only the house and a fixed seed, never an algorithm's route.
const sceneNames=["普通家庭","养宠家庭","儿童玩具","地面杂物","用餐拉椅","房门开合"];
function doorGaps(m){
  const {W,H}=m, mask=new Uint8Array(W*H),result=[];
  for(const o of m.a)if(o.k==="墙体")
    for(let y=o.y;y<o.y+o.h;y++)mask.fill(1,y*W+o.x,y*W+o.x+o.w);
  for(const d of [1,W])for(let p=0;p<mask.length;p++){
    if(!mask[p]||!mask[p-d]||mask[p+d])continue;
    let n=1;
    while(n<=Math.ceil(1.7/m.unit)&&mask[p+n*d]===0)n++;
    if(!mask[p+n*d]||!mask[p+(n+1)*d]||(n-1)*m.unit<.45||
       (n-1)*m.unit>1.7 || (d===1&&p%W+n>=W))continue;
    const cells=Array.from({length:n-1},(_,i)=>p+(i+1)*d);
    const mid=cells[cells.length>>1];
    if(!result.some(o=>Math.abs(o.mid%W-mid%W)+Math.abs(Math.floor(o.mid/W)-Math.floor(mid/W))<=2))
      result.push({cells,mid});
  }
  return result;
}
function makeScene(m,grid,settings){
  const {type,level,seed}=settings,{W,H,wall,reach,dock,unit}=grid;
  let state=seed>>>0;
  const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const pick=list=>list[Math.floor(rand()*list.length)];
  const places=[],events=[];
  const free=v=>v>=0&&v<W*H&&!wall[v]&&!grid.beneath[v]&&v!==dock;
  const square=(v,r)=>{
    const cells=[];
    for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
      const p=v+dx+dy*W;
      if(p%W!==v%W+dx||!free(p))return [];
      cells.push(p);
    }
    return cells;
  };
  for(let v=0;v<reach.length;v++)if(reach[v]&&square(v,1).length)places.push(v);
  let options=[];
  if(type===5){
    options=doorGaps(m).filter(o=>o.cells.some(v=>reach[v])&&!o.cells.includes(dock));
    if(!options.length)throw Error("没有找到可通过的直线门洞，请先在内墙开门。");
  }else if(type===4){
    for(const o of m.a.filter(o=>o.k==="椅子")){
      for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
        const distance=Math.max(1,Math.round(.48/unit)),cells=new Set();
        let ok=true;
        for(let step=0;step<=distance;step++)
          for(let y=o.y;y<o.y+o.h;y++)for(let x=o.x;x<o.x+o.w;x++){
            const i=x+step*dx,j=y+step*dy,v=j*W+i;
            if(i<0||i>=W||j<0||j>=H||v===dock||
              m.a.some(a=>a!==o && a.k!=="地毯" && i>=a.x&&i<a.x+a.w&&j>=a.y&&j<a.y+a.h))ok=false;
            cells.add(v);
          }
        if(ok&&[...cells].some(v=>reach[v]))options.push({cells:[...cells],chair:{x:o.x+distance*dx,y:o.y+distance*dy,w:o.w,h:o.h,ox:o.x,oy:o.y}});
      }
    }
    if(!options.length)throw Error("找不到可向外拉动约 0.5 米的椅子，请先添加椅子或留出空位。");
  }else if(!places.length) throw Error("空地不足，请检查起点、家具和通道。");
  const count=[0,3,6,10][level],duration=[0,35,65,90][level];
  for(let k=0;k<count;k++){
    let start=10+k*125,end=start+duration;
    if(type===1){
      let pos=pick(places),dir=pick(grid.dirs);
      for(let t=start;t<end;t+=1.5){
        const cells=square(pos,1);
        events.push({start:t,end:Math.min(t+1.5,end),cells,k,label:"宠物",pos});
        const choices=grid.dirs.filter(d=>reach[pos+d]&&square(pos+d,1).length);
        if(choices.length){
          if(!choices.includes(dir)||rand()<.22)dir=pick(choices);
          if(rand()>.12)pos+=dir;
        }
      }
    }else if(type>=4){
      events.push({...pick(options),start,end,k,label:type===4?"餐椅":"房门"});
    }else{
      const pos=pick(places),label=type===2?pick(["积木","玩具车"]):["拖鞋","电线","纸箱"][k%3];
      let cells=square(pos,1);
      if(label==="电线")cells=[-3,-2,-1,0,1,2,3].map(d=>pos+d).filter(v=>free(v)&&Math.floor(v/W)===Math.floor(pos/W));
      if(label==="积木")cells=[pos];
      events.push({start,end,k,label,cells,pos});
    }
  }
  return events;
}
if(typeof module!=="undefined")module.exports={makeScene,doorGaps};
