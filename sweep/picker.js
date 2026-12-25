// The same reachability and brush masks feed the route worker and reports.
function centreMap(plan,model,clean=false){
  const grid=raster({...plan,diameter:model.diameter,height:model.height});
  const reach=clean?grid.target:grid.reach;
  return {grid,reach,area:reach.reduce((a,b)=>a+b,0)*plan.unit**2};
}
function pickPlan(){
  return (m.n<0?"导入户型":"样板房")+" · "+(layoutName||houses[m.n]||"我的家");
}
function openPicker(kind){
  if(playing){
    playing=false;
    if(page===0){controls();paint();}
  }
  $("pickTitle").textContent={quick:"无图快速选购",pair:"双机通行对比",tools:"专业实验室"}[kind];
  const body=$("pickBody");
  body.replaceChildren();
  if(kind!=="quick"){
    const tag=document.createElement("p");
    tag.textContent=pickPlan();
    body.append(tag);
  }
  const section=document.createElement("div");
  body.append(section);
  if(kind==="tools"){
    const groups=[
      ["选购与测量",["无图初筛",()=>openPicker("quick")],["真实机型库",openCatalog],["一键测配",()=>matchHome()],["双机对比",()=>openPicker("pair")]],
      ["仿真实验",["路线对比",()=>{tab(0);group=true;controls();rebuild()}],["基站选址",()=>{tab(0);openLab(2)}],["布局优化",()=>{tab(0);openLab(0)}],["灰尘仿真",()=>{tab(0);openLab(1)}],["一周模拟",()=>{tab(0);openWeek()}]],
      ["户型与结果",["编辑户型",()=>tab(1)],["我的户型",showLibrary],["成绩对比",()=>tab(2)],["家庭报告",openBook]]
    ];
    for(const [title,...items] of groups){
      const h=document.createElement("h3"),row=document.createElement("div");
      h.textContent=title;row.className="pickGrid";section.append(h,row);
      for(const [text,fn] of items){
        const b=document.createElement("button");
        b.textContent=text;b.onclick=()=>{$("picker").close();fn()};row.append(b);
      }
    }
  }else if(kind==="quick") quickPick(section);
  else pairPick(section);
  if(!$("picker").open)$("picker").showModal();
  $("picker").scrollTop=0;
}
function quickPick(section){
  section.innerHTML='<p>量一下最想扫到的地方，填一项就能初筛。单位为厘米。</p>'+
    '<form id="sizeForm"><div class="pickGrid">'+
    ["床底最低处","沙发底最低处","最窄通道宽度"].map((t,i)=>'<label>'+t+'<input id="measure'+i+'" type="number" min="0" max="999" step="0.01" placeholder="可选"></label>').join("")+
    '<label>预留间隙<input id="allowance" type="number" required min="0" max="10" step="0.1" value="0.5"></label></div>'+
    '<small>顶部和左右每侧各留同样的间隙。未填写的尺寸不参与筛选。</small>'+
    '<button class="green wide">筛选机型</button></form><div id="sizeList" aria-live="polite"></div>';
  const out=$("sizeList");
  $("sizeForm").oninput=()=>out.replaceChildren();
  $("sizeForm").onsubmit=e=>{
    e.preventDefault();
    const [a,b,c]=[0,1,2].map(i=>$("measure"+i).value===""?Infinity:$("measure"+i).valueAsNumber);
    const margin=$("allowance").valueAsNumber;
    const h=Math.min(a,b)-margin,d=c-2*margin;
    if(!isFinite(h)&&!isFinite(d)){out.textContent="请至少填写一项实测尺寸。";return}
    const limits=[isFinite(h)&&"高度 ≤ "+Math.max(0,+h.toFixed(2))+" cm",isFinite(d)&&"直径 ≤ "+Math.max(0,+d.toFixed(2))+" cm"].filter(Boolean);
    const matches=catalog.filter(o=>o.height<=h+1e-8&&o.diameter<=d+1e-8);
    const risk=catalog.filter(o=>!matches.includes(o)&&o.height<=Math.min(a,b)&&o.diameter<=c);
    const blocked=catalog.filter(o=>o.height>Math.min(a,b)||o.diameter>c);
    out.innerHTML='<h3>'+limits.join("　")+'</h3><p>参数库中有 '+matches.length+' 款满足已填尺寸</p>'+
      matches.map(o=>'<div class="row spread pickModel"><strong>'+o.name+'</strong><small>高 '+o.height+' · 直径 '+o.diameter+' cm</small></div>').join("")+
      (risk.length?'<p>间隙不足 · '+risk.map(o=>o.name).join("、")+'</p>':"")+
      (blocked.length?'<details><summary>尺寸超限 · '+blocked.length+' 款</summary>'+blocked.map(o=>'<p>'+o.name+' · '+[o.height>Math.min(a,b)&&"机身过高",o.diameter>c&&"机身过宽"].filter(Boolean).join("、")+'</p>').join("")+'</details>':"")+
      '<p>仅按机身尺寸初筛。转弯、桌腿和门槛仍可能影响通行。</p>'+
      btn("查看真实机型库","$('picker').close();openCatalog()");
  };
}
function pairPick(section){
  const select=(id,n)=>'<label>'+id+' 机型<select id="pick'+id+'">'+catalog.map((o,i)=>'<option value="'+i+'" '+(i===n?"selected":"")+'>'+o.name+' · '+o.diameter+' × '+o.height+'</option>').join("")+'</select></label>';
  section.innerHTML='<div class="pickGrid">'+select("A",0)+select("B",catalog.length-1)+'</div>'+
    '<small>直径 × 高度（cm） · 顶部余量 '+(m.margin??.5)+' cm</small>'+
    '<label class="row"><select id="pairLayer" aria-label="对比区域" style="width:auto"><option value="clean">可扫地面</option><option value="centre">机身中心</option></select>每侧预留<select id="pairMargin" style="width:auto">'+[0,.5,1,2].map(n=>'<option value="'+n+'">'+n+' cm</option>').join("")+'</select></label>'+
    '<p id="pairNote" role="status"></p><canvas id="pairMap" aria-label="两台机器从充电座出发的可达区域"></canvas>'+
    '<div id="pairKey"></div><small>可扫地面与仿真、报告共用通行模型，包含清扫宽度。机身中心仅看行走范围。侧边预留仅用于本次对比，实际清扫还受路线和动态障碍影响。</small>'+
    '<div class="row"><button onclick="openPicker(&quot;quick&quot;)">按实测尺寸筛选</button><button onclick="$(\'picker\').close();tab(1)">核对户型</button></div>';
  function compare(){
    const canvas=$("pairMap"),key=$("pairKey"),note=$("pairNote");
    canvas.hidden=true;key.replaceChildren();
    if($("pickA").value===$("pickB").value){note.textContent="请选择两款不同机型。";return}
    const measure=id=>{
      const model=catalog[$(id).value];
      return centreMap(m,{...model,diameter:model.diameter+2*Number($("pairMargin").value)},$("pairLayer").value==="clean");
    };
    const a=measure("pickA"),b=measure("pickB");
    const warn=[];
    if(m.n<0&&!m.calibrated)warn.push("比例未标定");
    if(layoutAudit().open)warn.push("外墙可能有缺口");
    if(!a.area||!b.area)warn.push("请检查充电座周围空间");
    note.textContent=warn.length?warn.join("，")+"。仅供预览。":"A 可达 "+a.area.toFixed(2)+" ㎡　 ·　 B 可达 "+b.area.toFixed(2)+" ㎡";
    const colors=["#eceae2","#2969bc","#d57523","#23826b","#263e42"],count=[0,0,0,0,0];
    const ctx=canvas.getContext("2d"),s=4;
    canvas.width=m.W*s;canvas.height=m.H*s;canvas.hidden=false;
    for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
      const q=Math.floor(y/s)*m.W+Math.floor(x/s);
      const k=a.reach[q]+2*b.reach[q]||((a.grid.wall[q]&&b.grid.wall[q])?4:0);
      count[k]++;ctx.fillStyle=colors[k];ctx.fillRect(x,y,1,1);
    }
    ctx.strokeStyle="rgba(20,48,51,.45)";
    ctx.lineWidth=.8;
    for(const o of m.a){
      if(o.k!=="充电座"&&o.k!=="墙体"&&o.k!=="地毯")
        ctx.strokeRect(o.x*s,o.y*s,o.w*s,o.h*s);
    }
    const dock=a.grid.dock;
    ctx.fillStyle="#fff";ctx.strokeStyle="#173c39";ctx.lineWidth=1.5;
    ctx.beginPath();ctx.arc((dock%m.W+.5)*s,(Math.floor(dock/m.W)+.5)*s,4,0,Math.PI*2);ctx.fill();ctx.stroke();
    key.innerHTML=[1,2,3,0,4].map(i=>'<span><i style="background:'+colors[i]+'"></i>'+["均不可达","仅 A","仅 B","共同可达","墙 / 障碍"][i]+(i>0&&i<4?" "+(count[i]*(m.unit/s)**2).toFixed(2)+" ㎡":"")+'</span>').join("")+'<span>○ 充电座</span>';
  }
  section.onchange=compare;compare();
}
