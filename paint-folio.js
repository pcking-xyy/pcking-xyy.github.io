// Small local measurements, independent of image dimensions and EXIF metadata.
export function recommend(photo){
  const c=document.createElement('canvas');
  c.width=c.height=64;
  const ctx=c.getContext('2d');
  ctx.drawImage(photo,0,0,64,64);
  const data=ctx.getImageData(0,0,64,64).data;
  let brightness=0,edges=0,chroma=0;
  const gray=[];
  for(let i=0;i<4096;i++){
    const r=data[4*i],g=data[4*i+1],b=data[4*i+2];
    const v=gray[i]=.21*r+.72*g+.07*b;
    brightness+=v;
    chroma+=Math.max(r,g,b)-Math.min(r,g,b);
    if(i%64)edges+=Math.abs(v-gray[i-1]);
    if(i>=64)edges+=Math.abs(v-gray[i-64]);
  }
  if(brightness/4096<80)return ['starry-night','暗部多，试试蓝色短笔触'];
  if(edges/8064>23)return ['sketch','纹理密，试试用排线勾勒细节'];
  if(chroma/4096<23)return ['ink-landscape','色彩淡，试试水墨留白'];
  if(brightness/4096>165)return ['watercolor','光线亮，试试透明的浅色笔触'];
  if(chroma/4096>70)return ['mosaic','色彩浓，试试拼成色块'];
  return ['pointillism','色调柔和，试试叠上细碎色点'];
}

function download(blob,name){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function png(canvas){
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject()));
}
function artCard(img,meta,signature){
  const card=document.createElement('canvas');
  const scale=1560/Math.max(img.width,img.height);
  const w=Math.round(img.width*scale),h=Math.round(img.height*scale);
  card.width=Math.max(1100,w+120);
  card.height=h+272;
  const ctx=card.getContext('2d');
  ctx.fillStyle='#faf5e9';ctx.fillRect(0,0,card.width,card.height);
  ctx.drawImage(img,(card.width-w)/2,60,w,h);
  ctx.fillStyle='#192839';ctx.font='bold 50px SimSun, serif';
  ctx.fillText(meta.title,60,h+153,card.width-120);
  ctx.font='26px sans-serif';
  ctx.fillText(meta.date+'    /    '+meta.model,60,h+211,card.width*.53);
  ctx.textAlign='right';ctx.font='italic 34px SimSun, serif';
  ctx.fillText(signature||'我的画室',card.width-60,h+211,card.width*.34);
  return card;
}

function archive(method,value){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('painting-folio',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('prints',{keyPath:'id',autoIncrement:true});
    req.onerror=req.onblocked=()=>reject();
    req.onsuccess=()=>{
      const db=req.result;
      const tx=db.transaction('prints',method==='getAll'?'readonly':'readwrite');
      const store=tx.objectStore('prints');
      const op=store[method](value);
      tx.oncomplete=()=>resolve(op.result);
      tx.onabort=()=>reject();
      db.close();
    };
  });
}

function mapsView(target,maps){
  target.replaceChildren();
  if(!maps)return;
  const {before,after,w,h,channel}=maps;
  let min=Infinity,max=-Infinity;
  for(const plane of [before,after])for(const v of plane){min=Math.min(min,v);max=Math.max(max,v);}
  for(const [i,values] of [before,after].entries()){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    const ctx=c.getContext('2d'),pixels=ctx.createImageData(w,h);
    values.forEach((v,n)=>{
      const u=(v-min)/(max-min||1);
      pixels.data.set([13+237*u,35+177*u,63+65*u,255],4*n);
    });
    ctx.putImageData(pixels,0,0);
    const label=document.createElement('figure');
    label.textContent=i?'融合后':'原图特征';
    label.prepend(c);target.append(label);
  }
  const note=document.createElement('small');
  note.textContent=`本次 AdaIN 编码器第 ${channel+1} 通道 · ${w} × ${h}。选取原图响应方差最大的通道，两图共用色阶，越亮表示响应值越高。${max===min?'此通道没有空间变化。':''}`;
  target.append(note);
}

export function folio(root,base,result,edits){
  const $=s=>root.querySelector(s);
  const dialog=document.createElement('dialog');
  dialog.className='p-popup folio';
  dialog.setAttribute('aria-label','我的作品');
  dialog.innerHTML=`<header><h2>我的作品</h2><button data-dismiss>关闭 ×</button></header>
    <div class="folio-tabs"><button data-page="print">艺术明信片</button><button data-page="record">实验记录</button><button data-page="shelf">收藏馆</button></div>
    <section data-view="print"><div class="proof"></div>
      <label>署名 <input type="text" maxlength="20" placeholder="我的画室"></label>
      <button data-card class="p-main">下载明信片</button> <button data-keep>收藏当前画作</button>
    </section>
    <section data-view="record"><div class="pair"></div><p class="facts"></p><div class="maps"></div>
      <button data-report class="p-main">下载报告 · HTML</button>
      <small>含原图和成品，保存在本机。可用浏览器打开并打印。</small>
    </section>
    <section data-view="shelf"><label><input type="checkbox"> 自动收藏新生成的画作</label>
      <p>只在此浏览器保存生成时的成品。后续修改可手动收藏。清理网站数据会移除收藏，重要作品请下载。</p>
      <div class="prints"></div></section>
    <small role="status"></small>`;
  $('.p-studio').append(dialog);
  const get=s=>dialog.querySelector(s);
  const auto=get('[type=checkbox]'),name=get('[type=text]'),msg=get('[role=status]');
  const storageKey='art-auto-save';
  try{auto.checked=localStorage.getItem(storageKey)==='yes';}catch{}
  auto.onchange=()=>{
    try{localStorage.setItem(storageKey,auto.checked?'yes':'no');}
    catch{msg.textContent='此浏览器无法记住选择，设置仅对本页有效。';}
  };
  let meta,urls=[],version=0;
  function release(){
    version++;
    urls.forEach(url=>URL.revokeObjectURL(url));urls=[];
    get('.prints').replaceChildren();
  }
  dialog.addEventListener('close',()=>{if(dialog.open)return;release();get('.pair').replaceChildren();get('.maps').replaceChildren();get('.proof').replaceChildren();});
  async function shelf(){
    release();
    const id=version;
    const list=get('.prints');
    try{
      const rows=await archive('getAll');
      if(id!==version)return;
      if(!rows.length)list.textContent='还没有收藏。生成一幅画，给它留个位置吧。';
      for(const row of rows.reverse()){
        const item=document.createElement('figure');
        item.innerHTML='<img loading="lazy" alt="收藏作品"><figcaption></figcaption><button>下载</button> <button>移除</button>';
        const src=URL.createObjectURL(row.blob);urls.push(src);
        item.firstChild.src=src;
        item.children[1].textContent=row.title+' · '+row.date;
        item.children[2].onclick=()=>download(row.blob,'收藏-'+row.title+'.png');
        item.lastChild.onclick=async()=>{
          if(!confirm('从此浏览器移除这幅收藏？'))return;
          try{await archive('delete',row.id);await shelf();}catch{msg.textContent='移除失败，请重试。';}
        };
        list.append(item);
      }
    }catch{msg.textContent='此浏览器无法读取收藏，请使用 PNG 下载。';}
  }
  async function keep(){
    const {title,date}=meta;
    await archive('add',{title,date,blob:await png(result)});
  }
  get('[data-keep]').onclick=async e=>{
    const btn=e.currentTarget;btn.disabled=true;
    try{await keep();msg.textContent='已存入此浏览器的收藏馆。';}
    catch{msg.textContent='收藏失败，请检查本机存储空间或直接下载。';}
    finally{btn.disabled=false;}
  };
  function proof(){get('.proof').replaceChildren(artCard(result,meta,name.value.trim()));}
  name.oninput=proof;
  get('[data-card]').onclick=async()=>{
    try{download(await png(get('.proof canvas')),'艺术明信片.png');}
    catch{msg.textContent='导出失败，请重试。';}
  };
  function record(){
    const pair=get('.pair');pair.replaceChildren();
    for(const img of [base,result]){
      const thumb=document.createElement('canvas');
      thumb.width=720;thumb.height=Math.max(1,Math.min(1024,Math.round(720*img.height/img.width)));
      thumb.width=Math.max(1,Math.min(720,Math.round(thumb.height*img.width/img.height)));
      const ctx=thumb.getContext('2d');ctx.drawImage(img,0,0,thumb.width,thumb.height);
      const figure=document.createElement('figure');
      figure.textContent=img===base?'原图':'成品';
      figure.prepend(thumb);pair.append(figure);
    }
    get('.facts').textContent=[meta.date+'　'+meta.model+' · '+meta.title,meta.dim,
      '浏览器本地 · ONNX Runtime Web / WASM · 推理 '+meta.ms.toFixed(1)+' ms（不含模型加载）',
      edits(),meta.reason].join('\n');
    mapsView(get('.maps'),meta.maps);
  }
  get('[data-report]').onclick=()=>{
    const doc=document.implementation.createHTMLDocument('AI 绘画大师 · 实验记录');
    doc.body.innerHTML='<style>body{max-width:880px;margin:5% auto;padding:1em;color:#142536;font:16px/1.8 sans-serif}figure{display:inline-block;vertical-align:top;width:46%;margin:1%}img{display:block;width:100%;max-height:31vh;object-fit:contain}p{white-space:pre-line}small{display:block}</style><h1>AI 绘画大师 · 实验记录</h1>';
    for(const sel of ['.pair','.facts','.maps']){
      const block=get(sel).cloneNode(true);
      block.querySelectorAll('canvas').forEach((c,i)=>{
        const im=new Image();im.src=get(sel).querySelectorAll('canvas')[i].toDataURL();c.replaceWith(im);
      });
      doc.body.append(block);
    }
    download(new Blob(['<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>AI 绘画大师 · 实验记录</title>',doc.body.innerHTML],{type:'text/html;charset=utf-8'}),'绘画实验记录.html');
  };
  function show(page){
    msg.textContent='';
    for(const tab of dialog.querySelectorAll('[data-page]')){
      tab.hidden=!meta && tab.dataset.page!=='shelf';
      tab.setAttribute('aria-pressed',String(tab.dataset.page===page));
    }
    for(const v of dialog.querySelectorAll('[data-view]'))v.hidden=v.dataset.view!==page;
    if(page==='shelf')shelf();
    if(page==='print')proof();
    if(page==='record')record();
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  dialog.querySelectorAll('[data-page]').forEach(tab=>tab.onclick=()=>show(tab.dataset.page));
  $('[data-open-book]').onclick=()=>show(meta?'print':'shelf');
  return {
    reset(){meta=null;get('.pair').replaceChildren();get('.maps').replaceChildren();},
    async generated(info){
      meta=info;
      if(auto.checked){
        try{await keep();}
        catch{if(meta===info)root.querySelector('.p-desk [role=status]').textContent+=' 自动收藏失败，请下载。';}
      }
    }
  };
}
