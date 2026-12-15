const dir = './assets/studio/lab/';
export const scenes = [
  ['character','角色','鼻梁、嘴唇和下颌线还在吗？'],
  ['portrait','肖像','比较眼睛、胸章和头盔的轮廓。'],
  ['building','建筑','屋檐层数与栏杆的直线是否保留？'],
  ['nature','花卉','看看花瓣的边缘和背景的虚化。'],
  ['coffee','静物','留意杯口的椭圆和勺柄的反光。']
];
const measures = {
  lpips:['LPIPS ↓','与原图的感知距离，低值也可能意味着画风变化小。'],
  ssim:['SSIM ↑','原图灰度结构的相似程度，越高越接近原图。'],
  gram:['风格距离 ↓','与参考画的多层纹理统计距离，不能直接代表美观程度。'],
  elapsed:['耗时（秒）','批次内实测耗时，含部分预处理。加载与缓存策略不同，仅供估算。'],
  peak:['显存（MiB）','单次任务的 PyTorch 峰值已分配显存，含已驻留的模型。']
};
export async function dataset() {
  const response=await fetch(dir+'measurements.csv');
  if(!response.ok) throw new Error('Missing measurements');
  const [header,...lines]=(await response.text()).trim().split(/\r?\n/);
  const fields=header.split(',');
  const rows=lines.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[fields[i],i<3?v:Number(v)])));
  if(rows.length!==60 || new Set(rows.map(r=>r.scene+r.style+r.model)).size!==60) throw new Error('Incomplete lab data');
  return rows;
}

export function evidence(root,rows,models) {
  root.innerHTML=`<h3>平均分很高，也会画丢一张脸</h3>
    <p>这组照片里，StyleGallery 的平均结构相似度最高，剪纸肖像的五官却几乎消失了。AdaIN 的平均风格距离最小，一些细节也被纹理盖住了。</p><button class="p-discover" data-portrait>回看那张剪纸肖像 →</button>
    <div class="p-panel">
      <div class="study-tools"><label>评价指标 <select aria-label="评价指标">${Object.entries(measures).map(([id,[label]])=>`<option value="${id}">${label}</option>`).join('')}</select></label>
      <label>统计范围 <select aria-label="统计范围"><option value="">全部场景</option>${scenes.map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></label>
      <a href="${dir}measurements.csv" download="风格迁移-60组实测.csv">下载 60 组原始数据 ↓</a></div>
      <div class="study-bars" aria-live="polite"></div>
      <p class="p-caption">五类原图各一张，每张搭配四幅参考画。比较的是这组配置下的样本均值，不能推断所有图片的表现。</p>
    </div>
    <details><summary>实验报告 · 数据处理与评价方法</summary>
      <p>用相同的原图与参考画分别运行三种本机模型，每个组合一次，固定 PyTorch 初始种子为 42。评测读取导出 PNG，网页展示缩小后的 WebP。单图计时精度为毫秒。</p>
      <p>图像等比缩到长边 256。用 LPIPS 0.1.4 的 SqueezeNet 网络计算生成图与原图的感知距离，RGB 输入归一到 [−1, 1]。灰度 SSIM 使用 scikit-image 默认 7 × 7 窗口，像素范围 0–255。</p>
      <p>风格距离是本实验的辅助指标。取归一化 VGG 的 relu1_1、relu2_1、relu3_1 和 relu4_1，把特征展平为通道 × 位置。每层计算 G = FFᵀ / ‖FFᵀ‖ᶠ，生成图与参考画的 G 做差，取 Frobenius 范数后对四层求均值。评测网络与 AdaIN 共用编码器，结果可能偏向 AdaIN。</p>
      <p>计时从各次任务开始到恢复原尺寸并同步 GPU，不含保存最终 PNG。AdaIN 与 StyleID 复用已加载的模型。StyleGallery 每组重新初始化并复用同图的部分匹配特征。时间含初始化差异，不能直接解释为纯推理速度。CSV 中 elapsed 为秒，peak 为 MiB，gram 为上述距离。</p>
      <p>上方「盲选挑战」适合自行判断轮廓、纹理和偏好。没有收集访客选择，也没有把个人偏好当成人群评分。</p>
    </details>`;
  const [metric,scope]=root.querySelectorAll('select');
  const format=(k,v)=>k==='peak'?v.toFixed(0):v.toFixed(3);
  function draw(){
    const key=metric.value;
    const entries=models.map(([name,id])=>{
      const group=rows.filter(r=>r.model===id && (!scope.value || r.scene===scope.value));
      return [name,group.reduce((a,r)=>a+r[key],0)/group.length,group.length];
    });
    const limit=key==='ssim'?1:Math.max(...entries.map(e=>e[1]));
    root.querySelector('.study-bars').innerHTML=`<p>${measures[key][1]} 每个模型 ${entries[0][2]} 张。</p>`+
      entries.map(([name,v])=>`<div><strong>${name}</strong><span><i style="width:${100*v/limit}%"></i></span><b>${format(key,v)}</b></div>`).join('');
  }
  metric.onchange=scope.onchange=draw;
  draw();
}

export function featureViewer(root,picture) {
  root.innerHTML=`<section hidden><h3>沿着亮处，找一找鼻梁</h3>
    <p>亮处是这个通道反应强的地方。换一层看看，发丝的边缘还清楚吗？</p>
    <div class="p-panel">
      <div class="study-tools">
        <label>卷积层 <select aria-label="卷积层">${[1,2,3,4].map(i=>'<option>relu'+i+'_1</option>').join('')}</select></label>
        <label>特征通道 <select aria-label="特征通道"></select></label>
      </div>
      <div class="p-two study-features">
        <figure>${picture('./assets/painting-original.webp','原始角色截图')}<figcaption>输入 · 等比缩放后补边至 512 × 280</figcaption></figure>
        <figure><canvas width="64" height="35" aria-label="卷积特征热力图"></canvas><figcaption aria-live="polite">正在读取实测数据…</figcaption></figure>
      </div>
      <details><summary>热力图是怎么来的？</summary><p>这是原图的真实 VGG 激活值。每层取空间方差最大的三个通道。响应图用平均池化缩至 64 × 35，各图单独映射颜色，亮度不宜跨图比较。均值和标准差取自池化前的特征。</p></details>
    </div>
    </section><section hidden><h3>同为 50%，为什么画面不同？</h3>
    <p>同一张原图搭配《星月夜》，左图在解码前调整特征，右图把原图与完整迁移结果按像素混合。观察 0% 时的发丝，编码和解码本身也会损失细节。</p>
    <div class="p-actions study-percent">${[0,25,50,75,100].map(n=>`<button aria-pressed="${n===50}">${n}%</button>`).join('')}</div>
    <div class="p-two study-compare"></div>
    <details><summary>查看双画风与强度的计算方式</summary>
      <p>给同一个内容特征 c 配两幅参考画 A 和 B。设第二种画风占比为 β，特征强度为 α。</p>
      <p class="p-math">T = (1 − β) AdaIN(c, A) + β AdaIN(c, B)<br>输出 = Decoder((1 − α)c + αT)</p>
      <p>对同一个 c，两次 AdaIN 共享标准化后的特征，因此先对两个风格的均值和标准差做线性插值，只需一次解码。生成后的滑杆改变最终像素混合比例，局部画笔进一步限定作用区域。</p>
    </details></section>`;
  const [layer,channel]=root.querySelectorAll('select');
  const canvas=root.querySelector('canvas'), ctx=canvas.getContext('2d');
  const caption=canvas.nextElementSibling;
  fetch(dir+'channels.json').then(r=>r.json()).then(data=>{
    function show(){
      const [dims,channels]=data[layer.selectedIndex];
      const [index,mu,sigma,pixels]=channels[channel.selectedIndex];
      const ramp=[[17,30,51],[30,99,113],[77,183,162],[245,200,101],[255,248,213]];
      const image=ctx.createImageData(64,35);
      pixels.forEach((v,i)=>{
        const x=v*4/255, j=Math.min(3,Math.floor(x));
        for(let k=0;k<3;k++)image.data[i*4+k]=ramp[j][k]*(1-x+j)+ramp[j+1][k]*(x-j);
        image.data[i*4+3]=255;
      });
      ctx.putImageData(image,0,0);
      canvas.dataset.map=layer.selectedOptions[0].textContent+' · 通道 '+index;
      canvas.dispatchEvent(new Event('mapready'));
      caption.textContent=dims.join(' × ')+' · 通道 '+index+' · 均值 '+mu+' · 标准差 '+sigma;
    }
    layer.onchange=()=>{
      channel.replaceChildren(...data[layer.selectedIndex][1].map(([i])=>new Option('通道 '+i)));
      show();
    };
    channel.onchange=show;
    layer.onchange();
  }).catch(()=>{caption.textContent='特征数据加载失败，请刷新重试。';});
  const buttons=root.querySelectorAll('.study-percent button');
  buttons.forEach((btn,i)=>btn.onclick=()=>{
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
    root.querySelector('.study-compare').innerHTML=['feature','post'].map((key,j)=>{
      const label=(j?'生成后 · 像素混合':'解码前 · 特征融合')+' '+btn.textContent;
      return '<figure>'+picture(dir+key+'-'+i*25+'.webp',label)+'<figcaption>'+label+'</figcaption></figure>';
    }).join('');
  });
  buttons[2].click();
}
