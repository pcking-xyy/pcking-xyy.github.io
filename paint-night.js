// Each representative color comes from a cluster of pixels in the displayed work.
function samplePalette(img){
  const grid=document.createElement('canvas');
  grid.width=100;grid.height=54;
  const ctx=grid.getContext('2d');
  ctx.drawImage(img,0,0,100,54);
  const raw=ctx.getImageData(0,0,100,54).data;
  const pixels=[];
  for(let i=0;i<raw.length;i+=4)pixels.push([raw[i],raw[i+1],raw[i+2]]);
  const light=([r,g,b])=>.3*r+.59*g+.11*b;
  pixels.sort((a,b)=>light(a)-light(b));
  let palette=[.06,.28,.53,.78,.96].map(p=>pixels[Math.floor(p*pixels.length)]);
  for(let epoch=0;epoch<10;epoch++){
    const sums=palette.map(()=>[0,0,0,0]);
    for(const rgb of pixels){
      let idx=0,dist=Infinity;
      for(let i=0;i<palette.length;i++){
        const d=(rgb[0]-palette[i][0])**2+(rgb[1]-palette[i][1])**2+(rgb[2]-palette[i][2])**2;
        if(d<dist){idx=i;dist=d;}
      }
      const s=sums[idx];
      for(let j=0;j<3;j++)s[j]+=rgb[j];
      s[3]++;
    }
    palette=sums.map((s,i)=>s[3]?s.slice(0,3).map(v=>Math.round(v/s[3])):palette[i]);
  }
  return palette.sort((a,b)=>light(a)-light(b));
}
const hex=c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
const pad=n=>String(n).padStart(2,'0');
const icon=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

// The original and each stylized image have the same aspect ratio.
export function nightGallery(host,styles,original,exit,startId){
  const shell=host.attachShadow({mode:'open'});
  const order=[4,0,14,1,5,2,8,11,3,9,13,10,6,12,7,15];
  const collection=order.map(i=>styles[i]);
  const category=['','经典名画','东方艺术','绘画与手工','纹理与图案','专用画风'];
  shell.innerHTML=`<style>*{box-sizing:border-box}
:host{display:block;position:fixed;inset:0;background:#090e14;color:#f9f6ec;--gold:#f1d19a;--muted:#b8c2cc;--serif:Georgia,"Songti SC","STSong","SimSun",serif;font:15px/1.6 "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased}
main{isolation:isolate;grid-template-columns:minmax(0,1fr);position:absolute;inset:0;overflow:auto;overscroll-behavior:contain;display:grid;grid-template-rows:auto 1fr auto;--pad:clamp(28px,5.2vw,112px);--tone:53,76,91;background:radial-gradient(ellipse at 9% 48%,rgba(var(--tone),.24),transparent 64%),#080e15}
main:before{content:"";pointer-events:none;position:absolute;inset:0;z-index:-1;opacity:.052;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 150 150' xmlns='http://www.w3.org/2000/svg' width='150' height='150'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.86' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Cpath fill='white' filter='url(%23n)' d='M0 0h150v150H0z'/%3E%3C/svg%3E")}
button,a{font:inherit;color:inherit;touch-action:manipulation}
button{cursor:pointer;background:none;padding:0;border:0;display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:40px;transition:background .2s,color .2s,opacity .2s}
button:disabled{opacity:.4;cursor:wait}
button:focus-visible,a:focus-visible,.art:focus-visible{outline:2px solid var(--gold);outline-offset:4px}
button:hover,a:hover{color:var(--gold)}
[hidden]{display:none!important}
svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
header,footer{display:flex;align-items:center;margin-inline:var(--pad);gap:20px;z-index:3}
header{padding-top:clamp(19px,4vh,55px);font-size:14px;letter-spacing:.07em}
.brand{display:flex;align-items:center;gap:13px;font:600 20px var(--serif);letter-spacing:.15em}
.brand svg{color:var(--gold);width:32px;height:32px;stroke-width:1.05}
header i{height:15px;width:1px;background:#fff4}
.artist{font-size:13px;color:#d6d9d9;letter-spacing:.15em}
header .push{margin-left:auto;display:flex;gap:16px;align-items:center}
.round{border-radius:50%;width:42px;height:42px;border:1px solid #ffffff47;background:#09131b38;flex-shrink:0}
.round:hover,.save:hover{background:#fff2;border-color:#fff9}
.save{padding:6px 17px;border-radius:32px;border:1px solid #ffffff4f;font-size:14px;background:#09131b55;backdrop-filter:blur(12px)}
.save svg{width:17px;height:17px}
.art{position:absolute;overflow:hidden;right:0;inset-block:0;width:79%;z-index:0;cursor:crosshair;touch-action:none;outline-offset:-4px;user-select:none;-webkit-user-select:none}
.art img,.art canvas{display:block;position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;object-position:42% 48%}
.art{mask-image:linear-gradient(90deg,transparent,#0002 7%,#000b 23%,#000 37%)}
.art:after{content:"";position:absolute;inset:0;background:radial-gradient(circle 200px at var(--spot,-400px -400px),#ffedba26,transparent),linear-gradient(0deg,#080e15 0%,#080e15df 11%,#080e150a 35%,transparent 73%,#080e159c 100%),linear-gradient(90deg,#08101b83,transparent 42%,#080e1506 75%,#080e1540);pointer-events:none}
.loupe{position:absolute;z-index:1;left:0;top:0;width:clamp(136px,16vw,260px);aspect-ratio:1;border-radius:100%;border:1px solid #ffeed1;box-shadow:0 0 0 5px #0a14285a,0 8px 40px #0005;background:#171b21;overflow:hidden;pointer-events:none;transform:translate(-50%,-50%)}
.art .loupe img{width:auto;height:auto;max-width:none;position:absolute;inset:auto}
.art.zoom{cursor:none}
article{position:relative;z-index:2;align-self:center;margin:40px 0 32px var(--pad);max-width:31vw;width:490px;pointer-events:none;text-shadow:0 2px 19px #050a12bd}
article :is(a,button){pointer-events:auto}
.eyebrow{display:flex;align-items:center;gap:15px;color:var(--gold);font-size:13px;letter-spacing:.22em}
.eyebrow b{font:italic 22px Georgia,serif;letter-spacing:.035em}
.eyebrow:before{content:"";width:33px;height:1px;background:var(--gold)}
h1{font:500 clamp(58px,6.15vw,124px)/1.2 var(--serif);margin:.22em 0 .12em;letter-spacing:.05em;white-space:nowrap}
h1.long{font-size:clamp(39px,4.4vw,94px)}
h1 small{display:inline-grid;place-items:center;vertical-align:top;font:500 .22em/1 var(--serif);border:1px solid #f3aa81;border-radius:4px;color:#ffd8b3;background:#873930;letter-spacing:0;width:1.42em;height:1.5em;margin:.6em 0 0 .5em;transform:rotate(5deg)}
.credit{font-size:14px;color:#d8dde0;letter-spacing:.06em;line-height:1.7}
.credit a{text-decoration:none;border-bottom:1px solid #fff4}
.credit a:hover{border-color:var(--gold)}
p{margin:0}
.note{max-width:21em;font-size:clamp(15px,1.16vw,20px);margin:clamp(18px,3.8vh,45px) 0 clamp(22px,4.5vh,52px);line-height:2.02;letter-spacing:.07em;text-wrap:pretty;color:#f1f1ef}
.inks{display:flex;gap:10px;align-items:center;width:fit-content}
.inks button{height:44px;width:clamp(40px,3.3vw,58px);position:relative}
.inks button:before{content:"";display:block;position:absolute;width:100%;height:67%;background:var(--c);border:1px solid #ffffff32;border-radius:2px;transition:height .18s}
.inks button:hover:before,.inks button[aria-pressed=true]:before{height:92%}
.inks button[aria-pressed=true]:before{box-shadow:0 0 0 3px #101923,0 0 0 4px #ffedc8}
.hint{min-height:24px;margin-top:7px;font-size:13px;letter-spacing:.04em;color:#c2cbd3}
.look{position:absolute;right:var(--pad);bottom:calc(var(--floor) + 3vh);display:flex;gap:16px;align-items:center;z-index:2}
.look button{font-size:14px;letter-spacing:.05em;padding:9px 16px;border:1px solid #fff4;border-radius:26px;backdrop-filter:blur(16px);background:#09131b85}
.look button:hover,.look [aria-pressed=true]{background:#feebc8;color:#15212c}
main{--floor:clamp(100px,15vh,166px)}
@media(min-width:761px) and (min-aspect-ratio:1/1){.art:has(.picture){mask-image:linear-gradient(90deg,transparent,#0001 9%,#0009 24%,#000 37%)}}

footer{min-height:var(--floor);border-top:1px solid #ffffff40;gap:clamp(12px,2vw,36px)}
.count{font:16px Georgia;color:#bec5cb;display:flex;align-items:baseline;gap:10px;white-space:nowrap}
.count b{color:#fff8e9;font:normal 30px Georgia}
.strip{display:flex;align-items:center;gap:clamp(5px,.58vw,14px);min-width:0;flex:1;overflow:auto;scrollbar-width:none;padding:10px 4px;position:relative}
.strip button{padding:0;flex:1 0 41px;min-height:0;aspect-ratio:1.18;max-height:90px;overflow:hidden;opacity:.64;border-radius:4px;position:relative}
.strip img{position:absolute;inset:0;object-fit:cover;width:100%;height:100%}
.strip button:hover,.strip button[aria-pressed=true]{opacity:1}
.strip button[aria-pressed=true]{outline:2px solid var(--gold);outline-offset:3px}
footer .round{width:40px;height:40px}
.toast{position:absolute;top:16%;left:50%;transform:translateX(-50%);z-index:5;padding:12px 18px;color:#fff4dd;background:#101a24ef;border-radius:12px}
@media(prefers-reduced-motion:no-preference){
 .picture{animation:ink-in .55s ease-out}
 @keyframes ink-in{from{opacity:.28;transform:scale(1.018)}to{opacity:1;transform:none}}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
@media(max-width:1100px){.note{font-size:15px;letter-spacing:.02em}article{max-width:35vw}.strip button{flex-basis:35px}.look{gap:9px}.artist{font-size:12px}}
@media(min-width:761px) and (max-height:640px){
 header{padding-top:12px}article{margin:10px 0 10px var(--pad)}h1{font-size:48px}.note{margin:12px 0;font-size:14px}main{--floor:83px}.look{bottom:96px}.strip button{max-height:56px}
}
@media(max-width:760px),(max-aspect-ratio:1/1){
 main{--pad:5vw;display:flex;flex-direction:column;--floor:90px;background:linear-gradient(0deg,rgba(var(--tone),.17),transparent 80%),#090f17}
 header{padding-top:15px;gap:10px}.artist,header i{display:none}.brand{font-size:17px;gap:7px}.brand svg{width:26px;height:26px}.save{border:0;font-size:12px;padding:5px;gap:5px}.round{width:36px;height:36px;min-height:36px}header .push{gap:8px}
 .art{position:relative;inset:auto;width:100%;margin-top:12px;flex:none;aspect-ratio:1.42;max-height:42svh;mask-image:none}
 .art:after{background:linear-gradient(0deg,#090f17 0%,transparent 23%,transparent 91%,#090f1720)}
 article{align-self:stretch;width:auto;max-width:none;margin:auto var(--pad);padding:24px 0 14px;}
 .eyebrow{font-size:11px;gap:8px}.eyebrow b{font-size:17px}.eyebrow:before{width:16px}
 h1,h1.long{font-size:clamp(31px,9.3vw,49px);margin:.15em 0}
 .credit{font-size:12px}.note{font-size:14px;line-height:1.75;margin:12px 0 10px;max-width:none}
 .look{position:relative;inset:auto;justify-content:flex-end;margin:-47px var(--pad) 0;gap:7px}.look button{padding:6px 11px;min-height:36px;font-size:12px}
 footer{gap:10px;margin-bottom:env(safe-area-inset-bottom)}footer .round{width:32px;height:36px;min-height:36px}.strip button{flex:0 0 45px}.strip{gap:9px}.count{display:none}
 .inks{gap:8px}.inks button{height:36px;width:42px}.hint{font-size:12px}.toast{width:max-content;max-width:90%;font-size:13px}
}</style>
    <main>
      <header><div class="brand">${icon('M19 16.1A9 9 0 0 1 8 3.2 9 9 0 1 0 19 16.1ZM16 1v10M11 6h10M21 11v4m-2-2h4')}画廊夜游</div>
        <i></i><span class="artist">夏杨阳的画室</span>
        <div class="push"><button class="save" disabled>${icon('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5')}保存画签</button>
        <button class="close round" aria-label="退出夜展" title="退出夜展 · Esc">${icon('M6 6l12 12M18 6 6 18')}</button></div></header>
      <div class="art" tabindex="0" role="group" aria-label="作品，移动指针或用方向键放大，空格对照原图">
        <img class="picture" alt=""><canvas hidden></canvas><div class="loupe" hidden><img alt=""></div>
      </div>
      <div class="look"><button class="zoom" aria-pressed="false">${icon('M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6M7 10h6m-3-3v6')}看笔触</button>
        <button class="base" aria-pressed="false">${icon('M3 5h18v14H3zM12 3v18')}看原图</button>
      </div>
      <article><div class="eyebrow"></div><h1 aria-live="polite"></h1><div class="credit"></div>
        <p class="note"></p><div class="inks" role="group" aria-label="从作品提取的五种颜色"></div>
        <p class="hint" aria-live="polite"></p>
      </article>
      <footer><div class="count"><b></b>/　${collection.length}</div>
        <button class="prev round" aria-label="上一幅">${icon('M15 5l-7 7 7 7')}</button>
        <div class="strip" role="group" aria-label="选画">${collection.map(s=>`<button title="${s.label}" aria-label="${s.label}"><img alt="" src="${s.thumb||'./assets/studio/thumb-'+s.id+'.webp'}"></button>`).join('')}</div>
        <button class="next round" aria-label="下一幅">${icon('M9 5l7 7-7 7')}</button>
      </footer>
      <div class="toast" role="status" hidden></div>
    </main>`;
  const $=selector=>shell.querySelector(selector);
  const strip=$('.strip'), art=$('.art'), zoom=$('.zoom'), base=$('.base'), loupe=$('.loupe');
  const main=$('main'), sheet=$('canvas'), save=$('.save'), ink=$('.inks');
  const ctx=sheet.getContext('2d',{willReadFrequently:true});
  const before=new Image();
  before.src=original;
  const still=matchMedia('(prefers-reduced-motion:reduce)');
  let current=0,desired=0,serial=0,palette=[],picture,filter=-1,originalOn=false,zoomOn=false;
  let px=.46,py=.45,timer=0;
  function toast(text,ms=0){
    clearTimeout(timer);
    $('.toast').hidden=!text;
    $('.toast').textContent=text;
    if(ms)timer=setTimeout(()=>toast(''),ms);
  }
  function position(){
    if(!zoomOn||!picture)return;
    const w=art.clientWidth,h=art.clientHeight,r=loupe.offsetWidth/2;
    const x=Math.max(r,Math.min(w-r,px*w)),y=Math.max(r,Math.min(h-r,py*h));
    const scale=Math.max(w/picture.naturalWidth,h/picture.naturalHeight);
    const iw=scale*picture.naturalWidth,ih=scale*picture.naturalHeight;
    loupe.style.left=x+'px';loupe.style.top=y+'px';
    const lens=loupe.firstElementChild, power=2.35;
    lens.style.width=iw*power+'px';lens.style.height=ih*power+'px';
    lens.style.left=(r-1-(x+(iw-w)*.42)*power)+'px';
    lens.style.top=(r-1-(y+(ih-h)*.48)*power)+'px';
  }
  function refresh(){
    if(!picture)return;
    before.hidden=!originalOn;
    sheet.hidden=filter===-1;
    loupe.hidden=!zoomOn;
    art.classList.toggle('zoom',zoomOn);
    zoom.setAttribute('aria-pressed',zoomOn);
    base.setAttribute('aria-pressed',originalOn);
    zoom.lastChild.textContent=zoomOn?'收起镜头':'看笔触';
    base.lastChild.textContent=originalOn?'看画作':'看原图';
    [...ink.children].forEach((btn,i)=>btn.setAttribute('aria-pressed',i===filter));
    $('.hint').textContent=filter>=0?hex(palette[filter])+'　·　再点一次还原':zoomOn?'移动镜头，细看笔触':originalOn?'正在看原图　·　色卡取自画作':'点击色块寻色 · ← → 换画 · F 全屏';
    position();
  }
  function reset(){
    filter=-1;zoomOn=false;originalOn=false;
  }
  function isolate(n){
    const active=n===filter;
    reset();
    if(!active){
      filter=n;
      const [r,g,b]=palette[n];
      sheet.width=Math.min(1280,picture.naturalWidth);
      sheet.height=Math.round(sheet.width*picture.naturalHeight/picture.naturalWidth);
      ctx.drawImage(picture,0,0,sheet.width,sheet.height);
      const image=ctx.getImageData(0,0,sheet.width,sheet.height),p=image.data;
      for(let j=0;j<p.length;j+=4){
        const d=(p[j]-r)**2+(p[j+1]-g)**2+(p[j+2]-b)**2;
        const f=Math.min(1,Math.max(0,(d-230)/3100));
        const t=f*f*(3-2*f);
        const gray=(p[j]*.3+p[j+1]*.59+p[j+2]*.11)*.18;
        for(let k=0;k<3;k++)p[j+k]=p[j+k]*(1-t)+(gray+6+k*3)*t;
      }
      ctx.putImageData(image,0,0);
    }
    refresh();
  }
  async function select(index){
    const id=++serial;
    desired=(index+collection.length)%collection.length;
    const item=collection[desired],img=new Image();
    img.src=item.image;img.alt=item.alt;
    toast('');
    timer=setTimeout(()=>toast('正在打开《'+item.label+'》…'),500);
    try {await img.decode();}catch{
      if(serial===id){desired=current;toast('画作暂时无法打开，点下方缩略图重试。',3500);}
      return;
    }
    if(id!==serial||!host.isConnected)return;
    toast('');
    current=desired;
    picture=img;
    reset();
    img.className='picture';
    $('.picture').replaceWith(img);
    before.hidden=true;before.alt='角色原图';
    img.after(before);
    loupe.firstElementChild.src=item.image;
    palette=samplePalette(img);
    main.style.setProperty('--tone',palette[2].join(','));
    $('.eyebrow').innerHTML=`<b>${pad(current+1)}</b> ${category[item.group]}`;
    $('h1').innerHTML=`${item.label}<small aria-hidden="true">画</small>`;
    $('h1').classList.toggle('long',item.label.length>4);
    $('.credit').innerHTML=(item.url?`<a href="${item.url}" target="_blank" rel="noreferrer">${item.source} ↗</a>`:item.source)+'　·　'+item.model;
    $('.note').textContent=item.observation;
    $('.count b').textContent=pad(current+1);
    ink.replaceChildren(...palette.map((color,n)=>{
      const btn=document.createElement('button');
      btn.style.setProperty('--c',hex(color));
      btn.title=hex(color);
      btn.setAttribute('aria-label','查看相近色 '+hex(color));
      btn.onclick=()=>isolate(n);
      return btn;
    }));
    if(!still.matches){
      $('article').animate([{opacity:.35,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:380});
    }
    [...strip.children].forEach((button,i)=>button.setAttribute('aria-pressed',i===current));
    const picked=strip.children[current];
    strip.scrollTo({left:picked.offsetLeft+(picked.offsetWidth-strip.clientWidth)/2,behavior:still.matches?'instant':'smooth'});
    save.disabled=false;
    refresh();
  }
  function toggleOriginal(){
    if(!picture)return;
    if(!before.naturalWidth){toast('原图还没准备好，请稍后再试。',1800);return;}
    const was=originalOn;
    reset();originalOn=!was;refresh();
  }
  zoom.onclick=()=>{
    if(!picture)return;
    const was=zoomOn;
    reset();zoomOn=!was;refresh();
  };
  base.onclick=toggleOriginal;
  function track(e){
    const b=art.getBoundingClientRect();
    px=(e.clientX-b.left)/b.width;
    py=(e.clientY-b.top)/b.height;
    position();
  }
  art.onpointerdown=e=>{
    if(!picture||!e.isPrimary||e.button!==0)return;
    art.setPointerCapture(e.pointerId);
    if(!zoomOn){reset();zoomOn=true;refresh();}
    track(e);
  };
  art.onpointermove=e=>{
    if(zoomOn)track(e);
    if(e.pointerType!=='mouse'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const r=art.getBoundingClientRect();
    art.style.setProperty('--spot',`${e.clientX-r.left}px ${e.clientY-r.top}px`);
  };
  art.onpointerleave=()=>art.style.removeProperty('--spot');
  art.title='← → 切换作品 · F 全屏 · 按住放大';
  let ownsScreen=false;
  async function screenMode(){
    try {
      if(document.fullscreenElement)await document.exitFullscreen();
      else {await host.requestFullscreen();ownsScreen=true;}
    } catch {toast('此浏览器暂不支持全屏',2200);}
  }
  art.onpointerup=e=>{if(e.pointerType==='mouse'){zoomOn=false;refresh();}};
  art.onpointercancel=()=>{zoomOn=false;refresh();};
  const sizeObserver=new ResizeObserver(position);
  sizeObserver.observe(art);
  const step=n=>select(desired+n);
  $('.prev').onclick=()=>step(-1);
  $('.next').onclick=()=>step(1);
  [...strip.children].forEach((b,i)=>b.onclick=()=>select(i));
  $('.close').hidden=!exit;
  function leave(){exit?.();}
  $('.close').onclick=leave;
  main.onkeydown=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key.toLowerCase()==='f'){e.preventDefault();if(!e.repeat)screenMode();return;}
    if(e.key==='Escape'){
      e.preventDefault();
      if(zoomOn||originalOn||filter>=0){reset();refresh();}else leave();
    }else if(e.key===' '&&e.target===art){
      e.preventDefault();toggleOriginal();
    }else if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();
      if(zoomOn){
        px=Math.min(1,Math.max(0,px+(e.key==='ArrowLeft'?-.04:e.key==='ArrowRight' ? .04 : 0)));
        py=Math.min(1,Math.max(0,py+(e.key==='ArrowUp'?-.06:e.key==='ArrowDown' ? .06 : 0)));
        position();
      }else if(e.key==='ArrowLeft'||e.key==='ArrowRight')step(e.key==='ArrowLeft'?-1:1);
    }
  };
  save.onclick=()=>{
    const item=collection[current];
    const card=document.createElement('canvas');
    card.width=1600;card.height=1140;
    const c=card.getContext('2d');
    c.fillStyle='#f7f3e9';c.fillRect(0,0,1600,1140);
    c.drawImage(picture,64,64,1472,788);
    c.fillStyle='#152433';c.font='bold 64px SimSun,serif';
    c.fillText(item.label,64,961);
    c.font='28px "Microsoft YaHei",sans-serif';
    c.fillText(item.source+'  /  '+item.model,64,1020);
    c.fillStyle='#666253';c.font='23px "Microsoft YaHei",sans-serif';
    c.fillText('夏杨阳的画室    /    画廊夜游    '+pad(current+1)+'    ·    pcking-xyy.github.io',64,1075);
    palette.forEach((col,n)=>{
      c.fillStyle=hex(col);c.fillRect(926+124*n,912,114,96);
      c.fillStyle='#373632';c.font='21px monospace';c.fillText(hex(col),926+124*n,1050);
    });
    if(item.id==='scream'){
      c.font='18px "Segoe UI",sans-serif';
      c.fillText('Reference photo: Børre Høstland / Nasjonalmuseet · CC BY 4.0 · creativecommons.org/licenses/by/4.0/ · stylized',64,1114);
    }
    card.toBlob(blob=>{
      if(!blob){toast('无法导出画签，请重试。',2600);return;}
      const a=document.createElement('a');a.download='画廊夜游-'+item.label+'.png';
      a.href=URL.createObjectURL(blob);a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    });
  };
  art.focus({preventScroll:true});
  select(Math.max(0,collection.findIndex(s=>s.id===startId)));
  return ()=>{if(ownsScreen && document.fullscreenElement===host)document.exitFullscreen().catch(()=>{});clearTimeout(timer);serial++;sizeObserver.disconnect();};
}
