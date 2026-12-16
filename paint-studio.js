import { brushEditor } from './paint-brush.js?v=23';
import { folio, recommend } from './paint-folio.js?v=23';
export function mountStudio(root, original, presets) {
  const tiles = presets.map(({id,label,model}) => {
    const thumb = id + (model === 'StyleID' ? '-adain' : '');
    return `<button data-style="${id}" data-model="${model === 'Fast Neural Style' ? 'Fast Neural Style' : 'AdaIN'}"
        aria-pressed="${id==='pointillism'}"><img src="./assets/studio/thumb-${thumb}.webp" alt="">${label}</button>`;
  });
  root.innerHTML = `
    <div class="p-panel p-studio">
      <div class="p-desk">
        <div class="studio-head"><button data-open-book aria-haspopup="dialog">我的收藏</button><button data-screen title="快捷键 F">全屏画室</button></div>
        <div class="p-files">
          <label class="p-drop" title="JPG、PNG 或 WebP，最大 32 MB"><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="选择照片，支持 32 MB 内的 JPG、PNG、WebP">
            <strong>＋ 选择或拖入照片</strong>
          </label>
          <button data-example>示例图</button>
        </div>
        <fieldset><legend>画风</legend>
          <button class="p-selected" aria-haspopup="dialog"></button>
          <div class="advice"><small></small><button data-tip></button></div>
          <dialog class="p-popup p-style-grid" aria-label="选择画风">
            <header><h2>选择画风</h2><button data-dismiss>关闭 ×</button></header>
            <div class="p-presets">${tiles.join('')}</div>
          </dialog>
        </fieldset>
        <details class="tune"><summary>调画笔 · 融合与精度</summary>
          <div class="p-custom">
            <button data-style="custom" data-model="AdaIN" aria-pressed="false" hidden><canvas></canvas>自选参考图</button>
            <label class="p-drop"><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="上传参考图">
              <strong>＋ 上传参考图</strong>
            </label>
          </div>
        <div class="p-blend">
          <button data-dual aria-pressed="false">＋ 双画风融合</button>
          <div data-parameters hidden>
            <div data-pairing hidden>
              <label>第二种画风<select aria-label="第二种画风"></select></label>
              <label><output data-weights></output><input type="range" aria-label="第二种画风占比" value="50" min="0" max="100" step="5"></label>
            </div>
            <label>特征强度 <output data-alpha></output><input aria-label="特征强度" type="range" min="0" max="100" value="100" step="5"></label>
            <small>0% 重建原图，100% 完整迁移。调整后需重新生成。</small>
          </div>
        </div>
        <label class="quality">推理长边<select aria-label="推理长边"><option value="0">自动</option><option>224</option><option>384</option><option>512</option></select></label>
        <div class="p-caption" data-dim></div><small data-load></small>
        <small>内存不足时降至 224 px。AdaIN 不放大小图。</small>
        </details>
        <button class="p-main" data-run disabled>生成画作</button>
        <p role="status"></p>
      </div>
      <div class="p-easel">
        <div class="p-sheet"><canvas aria-label="所选原图"></canvas><canvas hidden aria-label="生成画作"></canvas><i hidden></i></div>
        <div data-result hidden>
          <label>原图与画作分界 <input aria-label="原图与画作分界" type="range" min="0" max="100" value="35"><output></output></label>
          <label>效果强度（后期混合）<input aria-label="效果强度" type="range" min="0" max="100" value="100"><output></output></label>
          <div class="p-retouch"></div>
          <div class="p-actions"><button data-whole>看整幅</button><button class="p-main" data-save>下载 PNG ↓</button></div>
        </div>
      </div>
    </div>`;
  const $ = sel => root.querySelector(sel);
  const input = $('input'), run = $('[data-run]'), message = $('[role=status]');
  const frame = $('.p-sheet'), divider = $('i');
  const [base, result] = frame.querySelectorAll('canvas');
  const [split, strength] = root.querySelectorAll('[data-result] input');
  const styles = [...root.querySelectorAll('[data-style]')];
  const custom = $('[data-style=custom]'), referenceCanvas = custom.querySelector('canvas');
  let selected = $('[aria-pressed=true]'), painting, sequence = 0, active, originalSize;
  const dual = $('[data-dual]'), other = $('[data-pairing] select');
  const ratio = $('[data-pairing] input'), alpha = $('[aria-label=特征强度]');
  const brush = brushEditor($('.p-retouch'),frame,mix,()=>{split.value='0';divide();});
  const entry=$('[data-open-book]');
  const head=$('.studio-head');
  const book=folio(root,base,result,()=> '后期混合 '+strength.value+'% · '+brush.edits());
  const screen=$('[data-screen]'),studio=$('.p-studio'),quality=$('.quality select');
  function screenLabel(){
    screen.textContent=studio.matches(':fullscreen,.focus-room')?'退出全屏':'全屏画室';
  }
  studio.onfullscreenchange=screenLabel;
  screen.onclick=async()=>{
    if(studio.matches(':fullscreen'))await document.exitFullscreen();
    else if(studio.classList.contains('focus-room'))studio.classList.remove('focus-room');
    else {
      try{await studio.requestFullscreen();}
      catch{studio.classList.add('focus-room');}
    }
    screenLabel();
  };
  const chapter=root.closest('.paint');
  chapter.addEventListener('keydown',e=>{
    if(!studio.getClientRects().length||e.target.closest('dialog,input,textarea,select')||e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
    if(e.key.toLowerCase()==='f'||(e.key==='Escape'&&studio.classList.contains('focus-room'))){
      e.preventDefault();screen.click();
    }
  });
  window.addEventListener('hashchange',()=>{
    if(studio.matches(':fullscreen'))document.exitFullscreen().catch(()=>{});
    studio.classList.remove('focus-room');screenLabel();
  });
  quality.onchange=()=>{reset();if(originalSize)describe();};
  let suggestion;
  function suggest(){
    const box=$('.advice');
    box.hidden=!suggestion;
    if(!suggestion)return;
    const [id,reason]=suggestion;
    const btn=styles.find(b=>b.dataset.style===id);
    const tip=$('[data-tip]');
    box.firstChild.textContent=reason;
    tip.textContent=selected===btn?'推荐 · '+btn.textContent:'试试'+btn.textContent+' ↗';
    box.hidden=selected===btn;
    tip.disabled=selected===btn;
    tip.onclick=()=>{dual.setAttribute('aria-pressed','false');select(btn);};
    box.title='根据原图的亮度、色彩和纹理在本机匹配';
  }
  const isDual = () => dual.getAttribute('aria-pressed') === 'true';
  const supportsBlend = () => selected.dataset.model==='AdaIN';
  const recipe = () => selected.textContent + (isDual() ? ' + '+other.selectedOptions[0].textContent+' '+ratio.value+'%' : '')
    + (supportsBlend() ? ' · 特征 '+alpha.value+'%' : '');
  const picker=$('.p-style-grid');
  const pick=$('.p-selected');
  pick.onclick=()=>picker.showModal();
  function updateBlend() {
    suggest();
    const thumb=selected.querySelector('img');
    pick.innerHTML=(thumb?thumb.outerHTML:'')+'<strong>'+selected.textContent+'</strong><span>换画风　⌄</span>';
    if (!supportsBlend()) dual.setAttribute('aria-pressed','false');

    $('[data-parameters]').hidden = !supportsBlend();
    $('[data-pairing]').hidden = !isDual();
    dual.textContent = isDual() ? '关闭双画风融合' : supportsBlend()?'＋ 双画风融合':'切到 AdaIN 双画风';
    const old = other.value;
    other.replaceChildren(...styles.filter(b=>b.dataset.model==='AdaIN' && b!==selected && b!==custom)
      .map(b=>new Option(b.textContent,b.dataset.style)));
    const choices = [...other.options].map(opt=>opt.value);
    other.value = choices.includes(old) ? old : choices.includes('ink-landscape') ? 'ink-landscape' : 'starry-night';
    $('[data-weights]').textContent = selected.textContent+' '+(100-ratio.value)+'%　/　'+other.selectedOptions[0].textContent+' '+ratio.value+'%';
    $('[data-alpha]').textContent = alpha.value+'%';
    $('.tune summary').textContent=isDual()?'双画风 · '+other.selectedOptions[0].textContent+' '+ratio.value+'%':supportsBlend()&&alpha.value!=='100'?'特征强度 '+alpha.value+'% · 调整':'更多设置';
  }
  dual.onclick = () => {
    dual.setAttribute('aria-pressed',String(!isDual()));
    select(supportsBlend() ? selected : $('[data-style=starry-night]'));
  };
  for (const control of [ratio,alpha,other]) control.oninput=()=>{
    updateBlend();
    reset();
    if(originalSize) describe();
  };
  updateBlend();
  let photoRequest = 0, refRequest = 0, readingRef = false;
  function describe() {
    const method = selected.dataset.model;
    message.textContent = '';
    $('[data-load]').textContent = method + ' · 首次加载约 ' +
      (method === 'AdaIN' ? '39' : '18') + ' MB';
  }
  function reset() {
    sequence++;
    run.removeAttribute('aria-busy');
    active?.cancel();
    painting = null;
    result.getAnimations().forEach(a=>a.cancel());
    frame.classList.remove('developing');
    book.reset();
    entry.textContent='我的收藏';
    head.prepend(entry);
    brush.clear();
    result.hidden = divider.hidden = $('[data-result]').hidden = true;
    run.textContent = '生成画作';
    run.disabled = !originalSize || readingRef;
    $('[data-dim]').textContent = originalSize || '';
  }
  async function load(file, isReference = false) {
    if (file && (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 32*1024*1024)) {
      message.textContent = '请选择 32 MB 以内的 JPG、PNG 或 WebP。';
      return;
    }
    const request = isReference ? ++refRequest : ++photoRequest;
    const stale = () => request !== (isReference ? refRequest : photoRequest);
    if (isReference) readingRef = true;
    else {originalSize = '';suggestion=null;suggest();}
    reset();
    const url = file ? URL.createObjectURL(file) : original;
    const img = new Image();
    message.textContent = isReference ? '正在读取参考图…' : '正在读取原图…';
    try {
      img.src = url;
      await img.decode();
      if (stale()) return;
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h || w*h > 48000000) throw new Error();
      const canvas = isReference ? referenceCanvas : base;
      const scale = Math.min(1, (isReference ? 512 : 4096) / Math.max(w,h), Math.sqrt(12000000/(w*h)));
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      if (isReference) {
        readingRef = false;
        custom.hidden = false;
        $('.p-custom strong').textContent = '更换参考图';
        select(custom);
      } else {
        suggestion=recommend(base);suggest();
        result.width = base.width;
        result.height = base.height;
        frame.style.setProperty('--height-limit',(58 * base.width / base.height) + 'vh');
        originalSize = (file ? '原图 ' : '示例 ') + w + ' × ' + h;
        $('[data-dim]').textContent = originalSize + (scale < 1 ? ' · 大图将等比缩小导出' : '');
      }
      run.disabled = !originalSize || readingRef;
      if (originalSize && !readingRef) describe();
    } catch {
      if (!stale()) {
        if (isReference) {
          readingRef = false;
          custom.hidden = true;
          $('.p-custom strong').textContent = '＋ 上传参考图';
          if (selected === custom) select($('[data-style=pointillism]'));
          run.disabled = !originalSize;
        } else {
          base.width = base.height = 1;
        }
        message.textContent = (isReference ? '参考图' : '原图') + '无法读取或超过 4800 万像素，请换一张。';
      }
    } finally { if (file) URL.revokeObjectURL(url); }
  }
  root.querySelectorAll('.p-drop').forEach(drop => {
    const picker = drop.querySelector('input');
    const read = file => { if (file) load(file, picker!==input); };
    picker.onchange = () => { read(picker.files[0]); picker.value = ''; };
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
    drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = e => { e.preventDefault(); drop.ondragleave(); read(e.dataTransfer.files[0]); };
  });
  $('[data-example]').onclick = () => load();
  function select(btn) {
    if (readingRef) { refRequest++; readingRef = false; }
    selected = btn;
    updateBlend();
    styles.forEach(b => b.setAttribute('aria-pressed', b === selected));
    reset();
    if (originalSize) describe();
  }
  styles.forEach(btn => btn.onclick = () => {
    if (selected!==btn || readingRef) select(btn);
    if(picker.open)picker.close();
  });

  function infer(size) {
    const temp = document.createElement('canvas');
    const fit = size / Math.max(base.width, base.height);
    const scale = selected.dataset.model === 'AdaIN' ? Math.min(fit,1) : fit;
    const width = temp.width = Math.max(1,Math.round(base.width*scale));
    const height = temp.height = Math.max(1,Math.round(base.height*scale));
    const ctx = temp.getContext('2d');
    ctx.drawImage(base,0,0,width,height);
    const pixels = ctx.getImageData(0,0,width,height).data;
    const reference = selected === custom ?
      referenceCanvas.getContext('2d').getImageData(0,0,referenceCanvas.width,referenceCanvas.height) : null;
    const worker = new Worker(new URL('./paint-worker.js?v=23',import.meta.url), {type:'module'});
    return new Promise((resolve,reject) => {
      active = { cancel: () => reject(new Error()) };
      worker.timer = setTimeout(active.cancel, 120000);
      worker.onerror = active.cancel;
      worker.onmessage = ({ data }) => {
        if (data.progress) { message.textContent = data.progress; return; }
        if (data.error) { reject(new Error()); return; }
        ctx.putImageData(new ImageData(data.pixels, width, height),0,0);
        resolve({ temp, ms:data.ms, w:data.w, h:data.h, maps:data.maps });
      };
      worker.postMessage({
        width,height,size,pixels,style:selected.dataset.style,
        alpha:Number(alpha.value)/100,second:isDual()?other.value:null,weight:Number(ratio.value)/100,
        reference: reference && {pixels:reference.data,width:reference.width,height:reference.height}
      },reference ? [pixels.buffer,reference.data.buffer] : [pixels.buffer]);
    }).finally(() => {
      worker.terminate();
      clearTimeout(worker.timer);
      active = null;
    });
  }
  function divide() {
    result.getAnimations().forEach(a=>a.cancel());
    result.style.clipPath = 'inset(0 0 0 ' + split.value + '%)';
    $('[data-whole]').hidden=split.value==='0';
    divider.style.left = split.value + '%';
    divider.hidden = ['0','100'].includes(split.value);
    split.nextElementSibling.value = split.value + '%';
  }
  function mix() {
    if (!painting) return;
    const ctx = result.getContext('2d');
    ctx.globalAlpha = 1;
    ctx.drawImage(base,0,0);
    ctx.globalAlpha = Number(strength.value)/100;
    ctx.drawImage(brush.apply(painting),0,0,result.width,result.height);
    strength.nextElementSibling.value = strength.value + '%';
  }
  split.oninput = divide;
  strength.oninput = mix;
  $('[data-whole]').onclick = () => { split.value = '0'; divide(); };
  $('[data-save]').onclick = () => {
    const name = '绘画大师-' + recipe() + '.png';
    result.toBlob(blob => {
      if (!blob) { message.textContent = '保存失败，请使用较小的图片。'; return; }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href),30000);
    }, 'image/png');
  };
  run.onclick = async () => {
    reset();
    const id = sequence;
    run.disabled = true;
    run.setAttribute('aria-busy','true');
    run.textContent='绘制中…';
    message.textContent = '正在加载运行库和' + selected.textContent + '模型…';
    const wanted=Number(quality.value)||(matchMedia('(max-width: 768px), (pointer: coarse)').matches ? 384 : 512);
    for (const size of new Set([wanted,224])) {
      try {
        const { temp, ms, w, h, maps } = await infer(size);
        if (id !== sequence) return;
        painting = temp;
        split.value = '0';
        strength.value = '100';
        result.hidden = $('[data-result]').hidden = false;
        mix();
        divide();
        const dimensions=originalSize + ' · 推理 ' + w + ' × ' + h + ' · 导出 ' + base.width + ' × ' + base.height;
        $('[data-dim]').textContent = '成品 '+base.width+' × '+base.height;
        if(root.getClientRects().length && frame.getBoundingClientRect().bottom<90)frame.scrollIntoView({block:'center'});
        message.textContent = selected.dataset.model + ' · 推理 ' + (ms/1000).toFixed(2) + ' 秒。' +
          (size === 224 ? '已使用轻量尺寸。' : '') + '';
        run.textContent = '重新生成';
        entry.textContent='明信片 · 报告 · 收藏';
        $('[data-save]').after(entry);
        book.generated({maps,ms,title:recipe(),model:selected.dataset.model,
          dim:dimensions+' · 目标长边 '+wanted+' px'+(wanted!==size?'（已降至 224）':''),
          date:new Date().toLocaleString('zh-CN'),reason:'原图分析（亮度、色彩与纹理） · '+suggestion[1]});
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
          // A visual reveal only. No intermediate inference steps are simulated.
          frame.classList.add('developing');
          const strokes=Array.from({length:121},(_,i)=>6*Math.sin(i*.13)+3*Math.sin(i*.54)+Math.sin(i*4)*1.8);
          const reveal=result.animate([0,25,50,75,100].map(x=>({
            clipPath:'polygon(0 0,'+strokes.map((offset,i)=>`${x*1.3-15+offset}% ${i/1.2}%`).join(',')+',0 100%)',
            opacity:.5+x/200
          })),{duration:1250,easing:'ease-in-out'});
          reveal.onfinish=reveal.oncancel=()=>frame.classList.remove('developing');
        }
        break;
      } catch {
        if (id !== sequence) return;
        message.textContent = size === 224 ? '生成失败，请检查网络后重试。' : '正在尝试轻量尺寸…';
      }
    }
    if (id === sequence) {
      run.disabled = false;
      run.removeAttribute('aria-busy');
      if(!painting)run.textContent='重新尝试';
    }
  };
  load();
}
