export function mountStudio(root, original) {
  root.innerHTML = `
    <div class="p-panel p-studio">
      <div class="p-desk">
        <label class="p-drop"><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="选择照片">
          <strong>＋ 选择或拖入照片</strong><small>JPG / PNG / WebP · 最大 32 MB</small>
        </label>
        <button data-example>用示例图试试</button>
        <fieldset><legend>选择画风</legend>
          <div class="p-actions"><button data-style="pointillism" aria-pressed="true">点彩</button>
          <button data-style="mosaic" aria-pressed="false">彩色马赛克</button></div>
        </fieldset>
        <button class="p-main" data-run>生成画作</button>
        <p role="status">照片只在本页处理。首次生成需加载约 18 MB 的运行库和模型。</p>
      </div>
      <div class="p-easel">
        <div class="p-sheet"><canvas aria-label="所选原图"></canvas><canvas hidden aria-label="生成画作"></canvas><i hidden></i></div>
        <div class="p-caption" data-dim></div>
        <div data-result hidden>
          <label>原图与画作分界 <input aria-label="原图与画作分界" type="range" min="0" max="100" value="35"><output></output></label>
          <label>效果强度（后期混合）<input aria-label="效果强度" type="range" min="0" max="100" value="100"><output></output></label>
          <div class="p-actions"><button data-whole>查看完整画作</button><button class="p-main" data-save>保存画作 PNG ↓</button></div>
        </div>
      </div>
    </div>`;
  const $ = sel => root.querySelector(sel);
  const input = $('input'), run = $('[data-run]'), message = $('[role=status]');
  const frame = $('.p-sheet'), divider = $('i');
  const [base, result] = root.querySelectorAll('canvas');
  const [split, strength] = root.querySelectorAll('[type=range]');
  const styles = [...root.querySelectorAll('[data-style]')];
  let selected = styles[0], painting, sequence = 0, active, originalSize;
  function reset() {
    sequence++;
    active?.cancel();
    painting = null;
    result.hidden = divider.hidden = $('[data-result]').hidden = true;
    run.textContent = '生成画作';
    run.disabled = !originalSize;
    $('[data-dim]').textContent = originalSize || '';
  }
  async function load(file) {
    if (file && (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 32*1024*1024)) {
      message.textContent = '请选择 32 MB 以内的 JPG、PNG 或 WebP。';
      return;
    }
    originalSize = '';
    reset();
    const id = sequence;
    const url = file ? URL.createObjectURL(file) : original;
    const img = new Image();
    message.textContent = '正在读取图片…';
    try {
      img.src = url;
      await img.decode();
      if (id !== sequence) return;
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h || w*h > 48000000) throw new Error();
      const scale = Math.min(1, 4096 / Math.max(w,h), Math.sqrt(12000000/(w*h)));
      base.width = result.width = Math.max(1, Math.round(w * scale));
      base.height = result.height = Math.max(1, Math.round(h * scale));
      frame.style.setProperty('--height-limit',(58 * base.width / base.height) + 'vh');
      const ctx = base.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0,0,base.width,base.height);
      ctx.drawImage(img, 0, 0, base.width, base.height);
      originalSize = (file ? '原图 ' : '示例 ') + w + ' × ' + h;
      $('[data-dim]').textContent = originalSize + (scale < 1 ? ' · 大图将等比缩小导出' : '');
      run.disabled = false;
      message.textContent = '照片只在本页处理。首次生成需加载约 18 MB 的运行库和模型。';
    } catch {
      if (id === sequence) {
        base.width = base.height = 1;
        message.textContent = '图片无法读取或超过 4800 万像素，请换一张。';
      }
    } finally { if (file) URL.revokeObjectURL(url); }
  }
  input.onchange = () => { if (input.files[0]) load(input.files[0]); input.value = ''; };
  const drop = $('.p-drop');
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => {
    e.preventDefault();
    drop.ondragleave();
    if (e.dataTransfer.files[0]) load(e.dataTransfer.files[0]);
  };
  $('[data-example]').onclick = () => load();
  styles.forEach(btn => btn.onclick = () => {
    if (btn === selected) return;
    selected = btn;
    styles.forEach(b => b.setAttribute('aria-pressed', b === selected));
    if (originalSize) {
      reset();
      message.textContent = '已选择' + selected.textContent + '，请点击生成画作。';
    }
  });

  function infer(size) {
    const temp = document.createElement('canvas');
    const scale = size / Math.max(base.width, base.height);
    const width = temp.width = Math.max(1,Math.round(base.width*scale));
    const height = temp.height = Math.max(1,Math.round(base.height*scale));
    const ctx = temp.getContext('2d');
    ctx.drawImage(base,0,0,width,height);
    const pixels = ctx.getImageData(0,0,width,height).data;
    const worker = new Worker(new URL('./paint-worker.js?v=1',import.meta.url), {type:'module'});
    return new Promise((resolve,reject) => {
      active = { cancel: () => reject(new Error()) };
      worker.timer = setTimeout(active.cancel, 120000);
      worker.onerror = active.cancel;
      worker.onmessage = ({ data }) => {
        if (data.progress) { message.textContent = data.progress; return; }
        if (data.error) { reject(new Error()); return; }
        ctx.putImageData(new ImageData(data.pixels, width, height),0,0);
        resolve({ temp, ms:data.ms });
      };
      worker.postMessage({ width,height,size,pixels,style:selected.dataset.style },[pixels.buffer]);
    }).finally(() => {
      worker.terminate();
      clearTimeout(worker.timer);
      active = null;
    });
  }
  function divide() {
    result.style.clipPath = 'inset(0 0 0 ' + split.value + '%)';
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
    ctx.drawImage(painting,0,0,result.width,result.height);
    strength.nextElementSibling.value = strength.value + '%';
  }
  split.oninput = divide;
  strength.oninput = mix;
  $('[data-whole]').onclick = () => { split.value = '0'; divide(); };
  $('[data-save]').onclick = () => {
    const name = '绘画大师-' + selected.textContent + '.png';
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
    message.textContent = '正在加载运行库和' + selected.textContent + '模型…';
    for (const size of [matchMedia('(max-width: 768px), (pointer: coarse)').matches ? 384 : 512,224]) {
      try {
        const { temp, ms } = await infer(size);
        if (id !== sequence) return;
        painting = temp;
        split.value = '35';
        strength.value = '100';
        result.hidden = $('[data-result]').hidden = false;
        mix();
        divide();
        $('[data-dim]').textContent = originalSize + ' · 推理 ' + size + ' × ' + size + ' · 导出 ' + base.width + ' × ' + base.height;
        message.textContent = selected.textContent + '已生成，模型推理 ' + (ms/1000).toFixed(2) + ' 秒。' +
          (size === 224 ? '已使用轻量尺寸。' : '') + '保存时仅导出混合后的完整画作。';
        run.textContent = '重新生成';
        break;
      } catch {
        if (id !== sequence) return;
        message.textContent = size === 224 ? '生成失败，请检查网络或改用新版浏览器重试。下方画廊仍可浏览。' : '正在尝试轻量尺寸…';
      }
    }
    if (id === sequence) run.disabled = false;
  };
  load();
}
