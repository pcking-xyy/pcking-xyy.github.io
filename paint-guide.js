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
  const prev=find('[data-prev]'), next=find('[data-next-part]');
  const intro=find('.p-start'), step=find('.p-count');
  const notes=find('.p-notes');
  let index=0;
  function open(id,focus=true) {
    const n=route.indexOf(id);
    if(n<0)return;
    const forward=n>index;
    index=n;
    parts.forEach((part,i)=>part.hidden=i!==id);
    nav.parentElement.hidden=foot.hidden=!id;
    intro.hidden=trail.hidden=!!id;
    for(const btn of nav.children) {
      if(Number(btn.dataset.jump)===id)btn.setAttribute('aria-current','location');
      else btn.removeAttribute('aria-current');
    }
    if(id){
      const item=nav.children[n];
      nav.style.setProperty('--read',n*100/(route.length-1)+'%');
      nav.scrollLeft=item.offsetLeft-(nav.clientWidth-item.offsetWidth)/2;
      const before=route[n-1], after=route[n+1]??0;
      find('[data-after]').textContent=after?'下一幕 →':'回封面 ↺';
      prev.textContent='← '+names[before];
      next.innerHTML=`<span>${after?'下一幕':'再逛一次'}</span> ${prompts[after]}　→`;
      step.textContent='0'+n+' / 08';
    }
    if(!focus)return;
    parts[id].focus({preventScroll:true});
    if(id)window.scrollTo({top:window.scrollY+root.getBoundingClientRect().top-12,behavior:'instant'});
    else window.scrollTo({top:0,behavior:'instant'});
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      parts[id].animate([{opacity:.5,transform:'translateX('+(forward?12:-12)+'px)'},{opacity:1,transform:'none'}],{duration:230,easing:'ease-out'});
  }
  root.querySelectorAll('[data-jump]').forEach(btn=>btn.onclick=()=>open(Number(btn.dataset.jump)));
  prev.onclick=()=>open(route[index-1]);
  next.onclick=()=>open(route[index+1]??0);
  find('[data-before]').onclick=prev.onclick;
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
