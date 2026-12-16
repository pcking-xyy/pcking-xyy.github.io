const prompts=[
  '回到封面，再换一支笔',
  '轮到你了，想用哪张照片？',
  '先看一张脸的十六种画法',
  '换个模型，谁把五官画丢了？',
  '一幅水彩，怎么画进照片里？',
  '照片留在你的设备上，画是怎么生成的？',
  '画坏了，问题出在哪儿？',
  '哪些细节值得留下？',
  '看看这些画和模型从哪来'
];
export const route=[0,2,3,4,1,5,6,7,8];

export function guide(root,parts,names) {
  const find=sel=>root.querySelector(sel);
  const nav=find('.p-nav'), trail=find('.p-trail'), foot=find('.p-continue');
  const next=find('[data-next-part]'), directory=find('.p-index');
  const status=find('.p-location');
  find('[data-index-open]').onclick=()=>directory.showModal();
  const notes=find('.p-notes');
  const light=find('[data-light]');
  function theme(day){
    root.classList.toggle('after-dark',!day);
    light.textContent=day?'☾ 夜色':'☼ 浅色';
    light.setAttribute('aria-label',day?'切换至夜色':'切换至浅色');
  }
  theme(false);
  light.onclick=()=>theme(root.classList.contains('after-dark'));
  const backdrops=['','water-lilies','','paper-cut','watercolor','ink-landscape','mosaic','starry-night','great-wave'];
  let index=0;
  let direct=false;
  find('.p-links [data-jump="1"]').addEventListener('click',()=>direct=true);
  const onward=()=>direct && route[index]===1 ? 2 : route[index+1]??0;
  function open(id,focus=true) {
    const n=route.indexOf(id);
    if(n<0)return;
    if(id!==1)direct=false;
    const forward=n>index;
    index=n;
    parts.forEach((part,i)=>part.hidden=i!==id);
    if(directory.open)directory.close();
    find('.p-route').hidden=foot.hidden=!id;
    trail.hidden=!!id;
    root.classList.toggle('in-guide',!!id);
    for(const btn of nav.children) {
      if(Number(btn.dataset.jump)===id)btn.setAttribute('aria-current','location');
      else btn.removeAttribute('aria-current');
    }
    if(id){
      root.style.setProperty('--backdrop',id===2?'var(--selected-art)':`url("./assets/studio/thumb-${backdrops[id]}.webp")`);
      const after=onward();
      status.innerHTML=direct?'我的画室':`<b>0${n}</b> / 08　 ${names[id]}`;
      find('.p-route').style.setProperty('--read',(direct?0:n*100/(route.length-1))+'%');
      find('[data-after]').textContent=direct?'逛展 →':after?'下一幕 →':'回封面 ↺';
      next.innerHTML=direct?'逛逛十六种画风　→':`<span>${after?'下一幕':'再逛一次'}</span> ${prompts[after]}　→`;
    }
    if(!focus)return;
    parts[id].focus({preventScroll:true});
    if(id)window.scrollTo({top:window.scrollY+root.getBoundingClientRect().top,behavior:'instant'});
    else window.scrollTo({top:0,behavior:'instant'});
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      parts[id].animate([{opacity:.5,transform:'translateX('+(forward?12:-12)+'px)'},{opacity:1,transform:'none'}],{duration:230,easing:'ease-out'});
  }
  root.querySelectorAll('[data-jump]').forEach(btn=>btn.onclick=()=>open(Number(btn.dataset.jump)));
  const prev=find('[data-before]');
  prev.onclick=()=>open(direct?0:route[index-1]);
  next.onclick=()=>open(onward());
  find('[data-after]').onclick=next.onclick;
  root.addEventListener('keydown',e=>{
    if(!index || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
      e.target.closest('dialog,input,select,textarea,button,.p-sheet'))return;
    if(e.key==='ArrowRight' || e.key==='ArrowLeft'){
      e.preventDefault();
      (e.key==='ArrowRight'?next:prev).click();
    }
  });
  // Keep technical notes in the same place in the story, even when results change.
  root.addEventListener('click',e=>{
    const summary=e.target.closest('summary');
    if(!summary || summary.closest('#p-live,.p-notes'))return;
    e.preventDefault();
    notes.querySelector('h2').textContent=summary.textContent;
    const copy=summary.parentElement.cloneNode(true);
    copy.querySelector('summary').remove();
    notes.querySelector('article').replaceChildren(...copy.childNodes);
    notes.showModal();
    notes.scrollTop=0;
  });
  notes.querySelector('button').onclick=()=>notes.close();
  notes.onclick=e=>{if(e.target===notes)notes.close();};
  window.addEventListener('hashchange',()=>{
    if(root.hidden){
      root.querySelectorAll('dialog[open]').forEach(d=>d.close());
      open(0,false);
    }
  });
  open(0,false);
  return open;
}
