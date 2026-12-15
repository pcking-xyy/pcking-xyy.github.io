export function cover(root, styles, original) {
  const art = root.querySelector('.p-cover');
  const palette = root.querySelector('.p-swatches');
  const picks = ['rain-princess','starry-night','mosaic','udnie','pointillism'].map(id=>styles.find(s=>s.id===id));
  palette.innerHTML = picks.map(s=>`<button aria-label="切换为${s.label}" title="${s.label}"><img src="./assets/studio/thumb-${s.id}.webp" alt=""></button>`).join('')+'<span aria-live="polite"></span>';
  art.innerHTML = `<div class="p-lens" tabindex="0" role="group" aria-label="原图取景框，拖动或按方向键移动，空格开关圆框">
    <img src="${picks[0].image}" fetchpriority="high" alt="${picks[0].label}风格作品">
    <img src="${original}" alt="角色原图"><i aria-hidden="true"></i></div>
    <figcaption><span>移动圆框，透看原图</span><button aria-pressed="false">收起圆框</button></figcaption>`;
  const lens=art.querySelector('.p-lens'), toggle=art.querySelector('button');
  const caption=art.querySelector('span');
  let selected=0, x=32, y=52;
  function reveal(full) {
    lens.classList.toggle('is-full',full);
    toggle.setAttribute('aria-pressed',full);
    toggle.textContent=full?'打开圆框':'收起圆框';
    caption.textContent=full?'本机生成作品 · '+picks[selected].label:'移动圆框，透看原图';
  }
  toggle.onclick=()=>reveal(!lens.classList.contains('is-full'));
  const tryIt=root.querySelector('[data-jump="1"]');
  const studio=root.parentElement.querySelector('#p-live');
  // Keep manual choices, uploaded photos and brush edits intact on a return visit.
  let untouched=true;
  function keepStudio() {
    untouched=false;
    tryIt.textContent='立即体验　↓';
  }
  for(const e of ['click','change','input','drop'])studio.addEventListener(e,keepStudio,{once:true});
  tryIt.addEventListener('click',()=>{
    if(untouched && tryIt.dataset.preset)studio.querySelector('[data-style="'+tryIt.dataset.preset+'"]').click();
  });
  const buttons=[...palette.querySelectorAll('button')];
  let ticket=0;
  buttons.forEach((btn,i)=>{
    btn.onclick=async()=>{
      const token=++ticket, style=picks[i];
      const next = new Image();
      next.src=style.image;
      next.alt=style.label+'风格作品';
      palette.lastElementChild.textContent='加载中…';
      try { await next.decode(); }
      catch {
        if(token===ticket) palette.lastElementChild.textContent='加载失败，请重试';
        return;
      }
      if(token!==ticket)return;
      selected=i;
      if(untouched) {
        tryIt.dataset.preset=style.id;
        tryIt.textContent='试试'+style.label+'　↓';
      }
      lens.firstElementChild.replaceWith(next);
      buttons.forEach((b,n)=>b.setAttribute('aria-pressed',i===n));
      palette.lastElementChild.textContent=style.label;
      reveal(lens.classList.contains('is-full'));
    };
  });
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===0));
  palette.lastElementChild.textContent=picks[0].label;
  function place(a,b) {
    x=Math.max(matchMedia('(max-width:760px)').matches?4:17,Math.min(96,a));
    y=Math.max(6,Math.min(94,b));
    lens.style.setProperty('--x',x+'%');
    lens.style.setProperty('--y',y+'%');
  }
  function follow(e) {
    const r=lens.getBoundingClientRect();
    place((e.clientX-r.left)*100/r.width,(e.clientY-r.top)*100/r.height);
  }
  lens.onpointerdown=e=>{
    if(!e.isPrimary)return;
    reveal(false);
    lens.setPointerCapture(e.pointerId);
    follow(e);
  };
  lens.onpointermove=e=>{
    if(lens.hasPointerCapture(e.pointerId) || (e.pointerType==='mouse' && !lens.classList.contains('is-full')))follow(e);
  };
  lens.onkeydown=e=>{
    if(e.key===' ' || e.key==='Enter'){e.preventDefault();toggle.click();return;}
    const dir={ArrowLeft:[-4,0],ArrowRight:[4,0],ArrowUp:[0,-6],ArrowDown:[0,6]}[e.key];
    if(!dir)return;
    e.preventDefault();
    reveal(false);
    place(x+dir[0],y+dir[1]);
  };
}

function shuffled(values) {
  const pool=[...values];
  for(let i=pool.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [pool[i],pool[j]]=[pool[j],pool[i]];
  }
  return pool;
}

export function challenge(root,styles,compare) {
  const pool=['pointillism','mosaic','paper-cut','watercolor','sketch','stripes','bricks','candy','starry-night'].map(id=>styles.find(s=>s.id===id));
  let deck,round,score;
  function start() {
    deck=shuffled(pool);
    round=score=0;
    show();
  }
  function show() {
    const answer=deck[round], last=round===2;
    const options=shuffled([answer,...shuffled(deck.slice(3)).slice(0,2)]);
    root.innerHTML=`<div class="p-crop"><img loading="lazy" alt="待辨认的画作局部" src="${answer.image}"></div>
      <div><div class="p-kicker">画风挑战　 /　0${round+1}　共 3 题</div>
      <h3>只看局部，猜得出画风吗？</h3>
      <div class="p-actions">${options.map(s=>`<button>${s.label}</button>`).join('')}</div>
      <p role="status">观察线条、色块和笔触，选一个答案。</p>
      <div class="p-actions" hidden><button class="p-main">${last?'再玩一次':'下一题 →'}</button><button>与原图对照 ↑</button></div></div>`;
    const image=root.querySelector('img');
    const result=root.querySelector('p');
    const actions=root.querySelector('.p-actions:last-child');
    const answers=[...root.querySelectorAll('.p-actions:not([hidden]) button')];
    image.onerror=()=>{
      result.textContent='作品暂时无法加载。';
      actions.hidden=false;
      actions.firstChild.textContent='重新加载';
      actions.firstChild.onclick=show;
      actions.lastChild.hidden=true;
      answers.forEach(b=>b.disabled=true);
    };
    answers.forEach((button,i)=>button.onclick=()=>{
      if(!actions.hidden)return;
      const hit=options[i]===answer;
      if(hit)score++;
      answers.forEach((b,n)=>{
        b.setAttribute('aria-disabled','true');
        if(options[n]===answer) {
          b.textContent+=' ✓';
          b.classList.add('is-answer');
        }
        else if(i===n)b.textContent+=' ×';
      });
      image.alt=answer.label+'作品全图';
      image.classList.add('revealed');
      result.textContent=(hit?'猜对了！':'这是'+answer.label+'。')+answer.observation+(last?' 本轮答对 '+score+' / 3 题。':'');
      actions.hidden=false;
      actions.firstChild.onclick=()=>{
        if(last)start();
        else {round++;show();}
        root.querySelector('button').focus({preventScroll:true});
      };
      actions.lastChild.onclick=()=>compare(answer.id);
    });
  }
  start();
}
