// Rank wall-backed positions within the current reachable component.
// The station envelope is an installation check, not a new floor obstacle.
function stationSites(plan,settings){
  const g=raster(plan),{W,H,N,unit,reach,dirs}=g;
  const blocked=exteriorCells(plan),walls=new Uint8Array(N);
  if(!g.total||blocked[g.dock])return [];
  for(const o of [...plan.a,...(plan.openings||[])]){
    if(o.k==="充电座")continue;
    for(let y=o.y;y<o.y+o.h;y++)for(let x=o.x;x<o.x+o.w;x++){
      const p=y*W+x;
      blocked[p]=1;
      if(o.k==="墙体")walls[p]=1;
    }
  }
  for(const gap of doorGaps(plan))for(const p of gap.cells){
    // Reserve the doorway approaches as well as the wall opening.
    const across=gap.cells[1]-gap.cells[0]===1?W:1;
    for(let i=-Math.ceil(.6/unit);i<=Math.ceil(.6/unit);i++){
      const q=p+i*across;
      if(across===W||Math.floor(q/W)===Math.floor(p/W))blocked[q]=1;
    }
  }
  const cells=cm=>Math.ceil(cm/(100*unit)-1e-8);
  const half=Math.ceil((cells(Math.max(settings.width,plan.diameter??35))-1)/2);
  const depth=Math.max(cells(settings.depth),Math.ceil(g.radius+.5));
  const front=cells(settings.front);
  const candidates=[],dist=new Int32Array(N),q=new Int32Array(N);
  function average(p){
    let sum=0,n=1;
    dist.fill(-1);dist[p]=0;q[0]=p;
    for(let i=0;i<n;i++)for(const d of dirs){
      const v=q[i]+d;
      if(reach[v]&&dist[v]===-1){
        dist[v]=dist[q[i]]+1;sum+=dist[v];q[n++]=v;
      }
    }
    return sum*unit/n;
  }
  for(let root=0;root<N;root++){
    if(blocked[root])continue;
    direction:for(const [dx,dy,face] of [[1,0,"右"],[-1,0,"左"],[0,1,"下"],[0,-1,"上"]]){
      const d=dx+dy*W,cross=dy+dx*W,p=root+(depth-1)*d;
      if(!walls[root-d]||!reach[p]||g.shift[p]||p===g.dock)continue;
      for(let t=-1;t<depth+front;t++)for(let u=-half;u<=half;u++){
        const x=root%W+t*dx+u*dy,y=Math.floor(root/W)+t*dy+u*dx;
        if(x<0||x>=W||y<0||y>=H)continue direction;
        const v=root+t*d+u*cross;
        if(t<0?!walls[v]:blocked[v])continue direction;
        if(!u&&t>=depth&&!reach[v])continue direction;
      }
      const rect=(start,len)=>({
        x:root%W+Math.min(start*dx,(start+len-1)*dx)-half*Math.abs(dy),
        y:Math.floor(root/W)+Math.min(start*dy,(start+len-1)*dy)-half*Math.abs(dx),
        w:dx?len:2*half+1,h:dy?len:2*half+1
      });
      candidates.push({p,face,base:rect(0,depth),entry:rect(depth,front),distance:average(p)});
    }
  }
  const chosen=[];
  for(const v of candidates.sort((a,b)=>a.distance-b.distance)){
    if(chosen.some(o=>Math.hypot(o.p%W-v.p%W,Math.floor(o.p/W)-Math.floor(v.p/W))*unit<1))continue;
    chosen.push(v);
    if(chosen.length===3)break;
  }
  return {chosen,current:average(g.dock)};
}

let siteOptions,siteIndex;
function stationTools(){
  labCanvas();
  $("labKey").textContent="当前充电座 · 仅在确认应用后移动";
  if(labOutside[g.dock]||!g.total||m.n<0&&!m.calibrated){
    $("labSide").innerHTML="<h3>请先核对户型</h3><p>请先标定比例、封闭外墙，并将充电座放在可通行的室内位置。</p>"+btn("去编辑","closeLab();tab(1)","green");
    return;
  }
  $("labSide").innerHTML='<h3>沿墙找位置</h3><p>填写含两侧余量的安装宽度、基站深度和前方留空。默认值仅作演示，请核对机型说明书。</p>'+
    '<label>参考基站外形<select id="siteSpec"><option value="">自定义安装空间</option>'+catalog.filter(o=>o.baseSize).map(o=>opt(o.name,o.model)).join("")+'</select></label><p id="siteSize"></p>'+
    '<form id="siteForm">'+["安装宽","基站深","前方留空"].map((s,i)=>'<label>'+s+' <input type="number" min="1" max="500" step=".1" required value="'+[45,45,100][i]+'"> cm</label>').join(" ")+
    '<button class="green wide">查找候选位置</button></form><div id="siteResults" aria-live="polite"></div>'+
    '<small>按网格向上取整，避开家具、地毯和已知门洞。请实地核对插座、上下水、上盖开启与门扇。应用只移动充电座，安装框不占用仿真地面。</small>';
  const form=$("siteForm");
  form.oninput=()=>{
    labWorker?.terminate();labWorker=null;siteOptions=null;
    $("siteResults").replaceChildren();labCanvas();
    $("labKey").textContent="尺寸已修改，请重新查找";
  };
  $("siteSpec").onchange=()=>{
    const ref=catalog[$("siteSpec").value],size=ref?.baseSize;
    $("siteSize").innerHTML=size?size.join(" × ")+" mm · "+sourceLink(ref)+"<br>按前两项预填宽、深，请核对摆放方向并补足安装余量。仅参考基站外形，机身沿用当前户型。":"";
    const fields=form.querySelectorAll("input");
    fields[0].value=size?size[0]/10:45;
    fields[1].value=size?size[1]/10:45;
    form.oninput();
  };
  form.onsubmit=e=>{
    e.preventDefault();form.oninput();
    const [width,depth,front]=Array.from(form.querySelectorAll("input"),el=>el.valueAsNumber);
    const w=labWorker=new Worker("lab-worker.js?v=life36");
    $("labKey").textContent="正在检查靠墙空间与进出路线…";
    w.onmessage=({data})=>{
      if(w!==labWorker)return;
      w.terminate();labWorker=null;
      siteOptions=data.stations?.chosen;
      if(!siteOptions?.length){
        $("labKey").textContent=data.error||"未找到其他合适位置，请核对尺寸和靠墙空间。";return;
      }
      $("siteResults").innerHTML='<p>按可达位置到基站的平均最短路排序。当前位置约 '+data.stations.current.toFixed(2)+' 米，按网格步数估算，未计转向和临时障碍。</p>'+
        siteOptions.map((o,i)=>btn("位置 "+(i+1)+" · 朝"+o.face+"　约 "+o.distance.toFixed(2)+" 米","previewSite("+i+")","labChoice")).join("")+
        btn("应用位置并试扫","applySite()","green wide");
      previewSite(0);
    };
    w.onerror=()=>{if(w===labWorker)$("labKey").textContent="选址计算失败，请重试。"};
    w.postMessage({plan:m,station:{width,depth,front}});
  };
}
function sitePlan(o){
  return {...m,a:m.a.map(v=>v.k==="充电座"?{...v,x:o.p%g.W-1,y:Math.floor(o.p/g.W)-1}:v)};
}
function previewSite(i){
  siteIndex=i;
  const site=siteOptions[i],plan=sitePlan(site),c=labCanvas(plan,raster(plan));
  for(const [box,color] of [[site.base,"#046c53"],[site.entry,"#2164be"]]){
    c.fillStyle=color+"44";c.strokeStyle=color;c.lineWidth=.3;
    c.fillRect(box.x,box.y,box.w,box.h);c.strokeRect(box.x,box.y,box.w,box.h);
  }
  const units=n=>+(n*g.unit*100).toFixed(1);
  $("labKey").textContent="位置 "+(i+1)+" · 绿色安装区 "+units(site.base.w)+" × "+units(site.base.h)+" cm · 蓝色为前方留空";
  document.querySelectorAll("#siteResults .labChoice").forEach((el,j)=>el.classList.toggle("active",j===i));
}
function applySite(){
  if(!siteOptions?.[siteIndex])return;
  saveEdit();m=sitePlan(siteOptions[siteIndex]);
  closeLab();reset();saveDraft();tab(0);start();
}
