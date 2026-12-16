// A soft alpha mask controls where the decoded image replaces the source.
// Keep the mask separate from both images so every edit remains reversible.
export function brushEditor(panel,frame,render,reveal) {
  panel.innerHTML=`<details><summary>局部绘画 · 用画笔保留原图</summary>
    <div class="p-actions">
      <button data-tool="erase" aria-pressed="false">擦回原图</button>
      <button data-tool="paint" aria-pressed="false">涂上画风</button>
      <button data-tool="off" aria-pressed="true">结束绘制</button>
    </div>
    <label>笔刷直径 <input aria-label="笔刷直径" type="range" min="2" max="40" value="12"><output>12%</output></label>
    <div class="p-actions"><button data-undo disabled>撤销一笔</button><button data-blank>全部还原</button><button data-full>全部风格化</button></div>
    <small>用鼠标或手指在图上画。想只画某个区域，先选「全部还原」，再涂上画风。保存时会包含局部修改。</small>
  </details>`;
  const $ = sel=>panel.querySelector(sel);
  const mask=document.createElement('canvas'), layer=document.createElement('canvas');
  const ctx=mask.getContext('2d'), out=layer.getContext('2d');
  const size=$('input');
  let action='off', active=null, full=true, history=[], pending=0;
  size.oninput=()=>size.nextElementSibling.value=size.value+'%';
  function tool(name) {
    active=null;
    action=name;
    frame.classList.toggle('painting-active',action!=='off');
    for (const b of panel.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed',String(b.dataset.tool===name));
    if(action!=='off') reveal();
  }
  for(const b of panel.querySelectorAll('[data-tool]')) b.onclick=()=>tool(b.dataset.tool);
  $('details').ontoggle=()=>{if(!$('details').open)tool('off');};
  function init() {
    const base=frame.querySelector('canvas');
    const k=1280/Math.max(base.width,base.height);
    mask.width=layer.width=Math.max(1,Math.round(base.width*k));
    mask.height=layer.height=Math.max(1,Math.round(base.height*k));
    ctx.globalCompositeOperation='source-over';
    if(full) ctx.fillRect(0,0,mask.width,mask.height);
  }
  function dot(x,y,r,mode) {
    ctx.globalCompositeOperation=mode==='erase'?'destination-out':'source-over';
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0.65,'#000');
    g.addColorStop(1,'#0000');
    ctx.fillStyle=g;
    ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  function stroke(event) {
    const box=frame.getBoundingClientRect();
    const x=(event.clientX-box.left)*mask.width/box.width;
    const y=(event.clientY-box.top)*mask.height/box.height;
    const [a,b]=active.points.at(-1)||[x,y];
    const count=Math.max(1,Math.ceil(Math.hypot(x-a,y-b)/(active.radius*0.3)));
    for(let i=1;i<=count;i++) {
      const px=a+(x-a)*i/count,py=b+(y-b)*i/count;
      dot(px,py,active.radius,active.mode);
      active.points.push([px,py]);
    }
    if(!pending) pending=requestAnimationFrame(()=>{pending=0;render();});
  }
  frame.onpointerdown=e=>{
    if(action==='off'||e.button!==0||active)return;
    reveal();
    if(!history.length)init();
    frame.setPointerCapture(e.pointerId);
    active={id:e.pointerId,mode:action,radius:Math.min(mask.width,mask.height)*Number(size.value)/200,points:[]};
    history.push(active);
    $('[data-undo]').disabled=false;
    stroke(e);
  };
  frame.onpointermove=e=>{if(active?.id===e.pointerId)stroke(e);};
  frame.onlostpointercapture=e=>{if(active?.id===e.pointerId)active=null;};
  $('[data-undo]').onclick=()=>{
    history.pop();
    init();
    for(const line of history)for(const [x,y] of line.points)dot(x,y,line.radius,line.mode);
    $('[data-undo]').disabled=!history.length;
    render();
  };
  function reset(value) {
    history=[];
    full=value;
    $('[data-undo]').disabled=true;
    tool('off');
    if(!full)init();
  }
  $('[data-blank]').onclick=()=>{reset(false);tool('paint');render();};
  $('[data-full]').onclick=()=>{reset(true);reveal();render();};
  return {
    edits:()=> (full?'全图风格化':'原图起笔')+' · '+history.length+' 笔',
    clear(){reset(true);$('details').open=false;},
    apply(image) {
      if(!history.length && full)return image;
      out.globalCompositeOperation='copy';
      out.drawImage(image,0,0,layer.width,layer.height);
      out.globalCompositeOperation='destination-in';
      out.drawImage(mask,0,0);
      return layer;
    }
  };
}
