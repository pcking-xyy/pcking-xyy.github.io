import { cover, challenge } from './paint-explore.js?v=1';
import { scenes, dataset, evidence, featureViewer } from './paint-research.js?v=1';
import { defense } from './paint-defense.js?v=1';
import { mountStudio } from './paint-studio.js?v=17';

const asset = key => './assets/studio/' + key + '.webp';
const original = './assets/painting-original.webp';
const met = 'https://www.metmuseum.org/art/collection/search/';
const commons = 'https://commons.wikimedia.org/wiki/File:';
const groups = ['全部','经典名画','东方艺术','绘画与手工','纹理与图案','专用神经网络'];
const styles = [
  ['watercolor','水彩',3,'脸颊被分成浅色笔触，嘴唇的暖红与发丝的青绿形成反差。','霍默《百慕大花园与平房》',met+'11121'],
  ['paper-cut','剪纸',3,'蓝灰背景和纸白侧脸相接，鼻梁和下颌靠剪影划分。','龙格《红醋栗》',met+'392333'],
  ['pointillism','点彩',5,'蓝橙色点聚成大块明暗，细发丝融进了颗粒。','点彩专用权重','https://huggingface.co/onnxmodelzoo/pointilism-9'],
  ['mosaic','彩色马赛克',5,'深线分隔出多边形色片，发梢处的拼块比较细长。','马赛克专用权重','https://huggingface.co/onnxmodelzoo/mosaic-9'],
  ['starry-night','星月夜',1,'细密的蓝色短线沿头发铺开，鼻尖附近出现偏黄的亮点。','梵高《星月夜》',commons+'Van_Gogh_-_Starry_Night_-_Google_Art_Project.jpg'],
  ['scream','呐喊',1,'红褐与灰蓝交错，脸颊的弧线像一层层波纹。','蒙克《呐喊》',commons+'Edvard_Munch_-_The_Scream_-_NG.M.00939_-_National_Museum_of_Art,_Architecture_and_Design.jpg'],
  ['water-lilies','睡莲',1,'蓝绿色覆盖了暗部，粉紫色散落在发丝与背景之间。','莫奈《睡莲》',commons+'Claude_Monet_-_Water_Lilies_-_1933.1157_-_Art_Institute_of_Chicago.jpg'],
  ['turner','运输船失事',1,'暗褐色吞没背景，面部的亮处像从阴影里浮出来。','透纳《运输船失事》',commons+'Joseph_Mallord_William_Turner_-_The_Wreck_of_a_Transport_Ship_(c._1810).jpg'],
  ['great-wave','神奈川冲浪里',2,'米色底上出现蓝黑线条，画面右侧保留了较多彩色纹理。','葛饰北斋《神奈川冲浪里》',met+'56353'],
  ['ink-landscape','山水图',2,'浅褐色纸面上，竖向墨线勾出发丝，脸部留白更多。','王翚《山水图》',met+'36071'],
  ['sketch','素描',3,'脸颊的灰色排线比鼻尖细碎，纸张底色透过亮部。','康斯特布尔《池塘周围有树的风景》','https://www.clevelandart.org/art/1929.551'],
  ['stripes','条纹',4,'彩色斜线顺着发丝弯曲，亮部有些五官被色带遮住。','本项目绘制的多色斜纹'],
  ['bricks','砖纹',4,'砖红色覆盖暗部，灰缝穿过嘴角，材质感也干扰了面部识别。','Rob Tuytel · Red Bricks 04','https://polyhaven.com/a/red_bricks_04'],
  ['candy','糖果色',5,'柠黄和玫红落在面部，发丝变成带高光的弯曲条纹。','Candy 专用权重','https://huggingface.co/onnxmodelzoo/candy-9'],
  ['rain-princess','雨中公主',5,'暖橙色的脸与蓝绿发丝对照，细小笔触像被雨水打散的光。','Rain Princess 专用权重','https://huggingface.co/onnxmodelzoo/rain-princess-9'],
  ['udnie','抽象油画',5,'冷灰色与米白色块组成五官，暗处夹着几笔鲜绿。','Udnie 专用权重','https://huggingface.co/onnxmodelzoo/udnie-9']
].map(([id,label,group,observation,source,url],i) => {
  const model = i < 2 ? 'StyleID' : group === 5 ? 'Fast Neural Style' : 'AdaIN';
  const image = asset(id+'-'+(group === 5 ? '768' : model.toLowerCase()));
  return { id,label,group,observation,source,url,model,image,alt:label+'效果，'+observation,text:model+' · '+observation };
});
const link = (name,url) => url ? `<a href="${url}" target="_blank" rel="noopener">${name} ↗</a>` : name;
const picture = (src,label) => `<button class="p-photo" aria-label="放大查看${label}"><img loading="lazy" src="${src}" alt="${label}"></button>`;
const tabs = labels => labels.map((label,i)=>`<button aria-pressed="${!i}">${label}</button>`).join('');
function activate(parent, index) {
  [...parent.children].forEach((btn,i)=>btn.setAttribute('aria-pressed',i===index));
}
function choices(parent,update) {
  [...parent.children].forEach((btn,i)=>btn.onclick=()=>{activate(parent,i);update(i);});
  update(0);
}
function jump(node) {
  node.focus({preventScroll:true});
  node.scrollIntoView({block:'start',behavior:'instant'});
}
const names = ['项目概览','在线绘画','作品画廊','模型实验','迁移原理','系统实现','实验优化','项目总结','参考资料'];
const titles = ['','用一张照片，做一幅画','一张原图，十六种画风','换个模型，画面会怎样？','颜色和笔触是怎样迁移的？','从本机应用到网页','同样的导出尺寸，为什么清晰度不同？','我在这个项目中做了什么？','参考资料与作品来源'];
function section(i, body) {
  return `<section class="p-part" tabindex="-1" aria-labelledby="p-title-${i}">
    <div class="p-kicker">0${i+1}　/　${names[i]}</div>
    <h2 id="p-title-${i}">${titles[i]}</h2>${body}</section>`;
}
export function paintingChapter(root, galleryFeature) {
  const $ = sel => root.querySelector(sel);
  root.innerHTML = `
    <section class="p-intro p-part" tabindex="-1">
      <div class="p-copy">
        <div class="p-kicker">CH. 06　 /　人工智能课程 · 期末作品</div>
        <h1 class="project-title" tabindex="-1">AI 绘画大师</h1>
        <svg class="p-stroke" viewBox="0 0 290 18" aria-hidden="true"><path d="M1 13Q89 -2 261 5L241 6L290 9Q115 7 15 17L29 14Z"/><path d="M78 15Q178 6 278 12" fill="none" stroke="currentColor"/></svg>
        <p class="p-lead">换一种笔触，还能认出同一张脸吗？</p>
        <div class="p-swatches" role="group" aria-label="切换封面画风"></div>
        <div class="p-actions p-links"><button class="p-main" data-jump="1">立即体验　↓</button><button data-present disabled>答辩演示　▷</button></div>
        <small>夏杨阳　 /　神经风格迁移　 /　协作工具 Codex</small>
      </div>
      <figure class="p-cover"></figure>
    </section>
    <div class="p-trail"><button data-jump="2"><b>16</b> 种画风</button><button data-jump="3"><b>60</b> 组实测</button><button data-jump="4"><b>05</b> 步读懂迁移</button><button data-play>看局部，猜画风　↘</button></div>
    <nav class="p-nav" aria-label="本章导航">${names.map((name,i)=>`<button data-jump="${i}">${name}</button>`).join('')}</nav>
    ${section(1,'<p>选一张照片，试试 16 种画风或上传参考画。开启双画风融合可以混合两种笔触，生成后还能用画笔擦回原图。照片留在浏览器内。</p><div id="p-live"></div><button data-resume hidden>返回答辩 · 第 8 页 →</button>')}
    ${section(2,`<p>本机预生成作品，可任选两幅对照。水彩和剪纸在画廊中使用 StyleID，在线绘画使用 AdaIN，画面会有差异。</p>
      <div class="p-actions p-filters" aria-label="筛选画风" role="group">${tabs(groups)}</div>
      <div class="p-gallery"></div><div class="p-actions p-observations"></div>
      <div class="p-quiz" tabindex="-1" role="region" aria-label="看局部猜画风"></div>`)}
    ${section(3,'<div class="p-lab"><p role="status">正在读取实验记录…</p></div><div class="study-evidence"></div>')}
    ${section(4,'<div class="p-theory"></div><div class="study-view"></div>')}
    ${section(5,systemDesign())}
    ${section(6,experiments())}
    ${section(7,reflection())}
    ${section(8,sources())}
    <dialog aria-label="查看大图"><button autofocus>关闭 ×</button><img alt=""><p></p></dialog>`;
  const parts = root.querySelectorAll('.p-part');
  root.querySelectorAll('[data-jump]').forEach(btn=>btn.onclick=()=>jump(parts[btn.dataset.jump]));
  const nav = $('.p-nav');
  let current = -1;
  function trackSection() {
    if (root.hidden) return;
    let index = 0;
    parts.forEach((part,i)=>{ if(part.getBoundingClientRect().top<=Math.min(240,innerHeight/3))index=i; });
    const bounds = root.getBoundingClientRect();
    nav.style.setProperty('--read',Math.min(100,Math.max(0,-bounds.top/Math.max(1,bounds.height-innerHeight)*100))+'%');
    if (index===current) return;
    current=index;
    nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
    const item=nav.children[index];
    item.setAttribute('aria-current','location');
    const first = nav.children[Math.max(0,index-1)];
    if (item.offsetLeft<nav.scrollLeft || item.offsetLeft+item.offsetWidth>nav.scrollLeft+nav.clientWidth)
      nav.scrollLeft=first.offsetLeft;
  }
  window.addEventListener('scroll',trackSection,{passive:true});
  window.addEventListener('resize',trackSection);
  trackSection();
  const dialog = $('dialog');
  root.addEventListener('click', e=>{
    const button = e.target.closest('.p-photo');
    if (!button) return;
    const image = button.querySelector('img');
    $('dialog img').src = image.src;
    $('dialog img').alt = $('dialog p').textContent = image.alt;
    dialog.showModal();
  });
  $('dialog button').onclick = () => dialog.close();
  dialog.onclick = e=>{if(e.target===dialog)dialog.close();};
  root.addEventListener('error',e=>{
    if (e.target.matches('img') && !e.target.closest('.comparison-image')) {
      e.target.alt = '图片暂时无法加载，请刷新后重试';
    }
  },true);
  mountStudio($('#p-live'), original, styles);
  gallery($('.p-gallery'),galleryFeature,$('.p-filters'),$('.p-observations'));
  cover($('.p-intro'),styles,original);
  $('[data-play]').onclick=()=>jump($('.p-quiz'));
  $('.p-info').tabIndex=-1;
  const back=document.createElement('button');
  back.dataset.returnQuiz='';
  back.textContent='返回挑战 ↓';
  back.onclick=()=>jump($('.p-quiz'));
  challenge($('.p-quiz'),styles,id=>{
    $('.p-pager').firstElementChild.after(back);
    $('.p-filters button').click();
    $('.p-gallery [data-id="'+id+'"]').click();
    const left=$('.comparison-source select');
    left.selectedIndex=0;
    left.dispatchEvent(new Event('change'));
    $('.comparison-tools [aria-label="放大区域"]').firstElementChild.click();
    jump($('.p-info'));
  });
  featureViewer($('.study-view'),picture);
  dataset().then(rows=>{
    lab($('.p-lab'),rows);
    evidence($('.study-evidence'),rows,models);
    const table='<table><thead><tr><th>每组 20 张</th><th>LPIPS ↓</th><th>SSIM ↑</th><th>风格距离 ↓</th></tr></thead><tbody>'+
      models.map(([name,id])=>{
        const set=rows.filter(r=>r.model===id);
        return '<tr><th>'+name+'</th>'+['lpips','ssim','gram'].map(k=>'<td>'+(set.reduce((a,r)=>a+r[k],0)/set.length).toFixed(3)+'</td>').join('')+'</tr>';
      }).join('')+'</tbody></table>';
    defense(root,table);
    root.querySelectorAll('[data-present],[data-backup]').forEach(b=>b.disabled=false);
  }).catch(error=>{
    console.error(error);
    $('.p-lab').innerHTML='<p>读取实测记录失败，请刷新页面。在线绘画仍可使用。</p>';
  });
  principle($('.p-theory'));
  choices($('.p-screens'),i=>{
    const captions=['上传人像，选中水彩与 StyleID','改用自选参考画，切换到 AdaIN','选择专用马赛克模型后，生成并保存 PNG'];
    $('.p-app').innerHTML=picture(asset(['app-select','app-custom','app-result'][i]),captions[i])+'<figcaption>'+captions[i]+' · 本机界面实录，点击放大</figcaption>';
  });
  choices($('.p-resolutions'),i=>{
    const size = [224,384,512,768][i];
    root.querySelectorAll('.p-bench tbody tr').forEach((row,j)=>row.classList.toggle('is-size',i===j));
    $('.p-zoom').innerHTML=picture(asset('mosaic-'+size),size+' 像素画布的马赛克')+
      '<figcaption>同一区域放大 · '+size+' × '+size+' 推理　 /　点击看整图</figcaption>';
  });
  root.querySelectorAll('.p-bench tbody button').forEach((btn,i)=>btn.onclick=()=>$('.p-resolutions').children[i].click());
  root.querySelectorAll('[data-pair]').forEach(btn=>btn.onclick=()=>{
    $('.p-filters button').click();
    const [a,b]=btn.dataset.pair.split(',');
    $('.p-gallery button[data-id="'+b+'"]').click();
    const left=$('.comparison-source select');
    left.value=a;
    left.dispatchEvent(new Event('change'));
    const mode=$('.comparison-tools [aria-label="对比方式"]');
    mode.firstElementChild.click();
    $('.comparison-tools [aria-label="放大区域"]').firstElementChild.click();
    jump($('.comparison-tools'));
  });
}

function gallery(root,create,filters,observations) {
  const {block,inspect} = create({ label:'本机实测',title:'同图对照',originalImage:original,originalAlt:'角色侧脸原图',states:styles });
  root.append(block);
  const controls = block.querySelector('.feature-controls');
  const buttons = [...controls.children];
  const tools=block.querySelector('.comparison-tools');
  tools.tabIndex=-1;
  tools.setAttribute('role','group');
  tools.setAttribute('aria-label','画作对照与局部放大');
  const info=document.createElement('div');
  info.className='p-info';
  tools.before(info);
  const pager=document.createElement('div');
  pager.className='p-actions p-pager';
  pager.innerHTML='<button>← 上一幅</button><button>下一幅 →</button>';
  controls.after(pager);
  let current=0;
  function show(i) {
    current=i;
    const s=styles[i];
    info.innerHTML=(s.group===5 ? '' : picture(asset('ref-'+s.id),'参考画 · '+s.source))+
      `<div><strong>${s.label}　/　${s.model}</strong>
      <p>${s.group===5?'单图输入，画风由专用模型决定。':'参考画　'}${link(s.source,s.url)}</p></div>`+
      picture(s.image,'放大作品 · '+s.label);
  }
  function move(step) {
    let i=current;
    do {i=(i+step+buttons.length)%buttons.length;} while(buttons[i].hidden);
    buttons[i].click();
    return buttons[i];
  }
  pager.firstChild.onclick=()=>move(-1);
  pager.lastChild.onclick=()=>move(1);
  buttons.forEach((btn,i)=>{
    const s=styles[i];
    btn.dataset.id=s.id;
    btn.insertAdjacentHTML('afterbegin',`<img loading="lazy" src="${asset('thumb-'+s.id)}" alt="">`);
    btn.addEventListener('click',e=>{
      show(i);
      if(e.isTrusted && tools.getBoundingClientRect().bottom>innerHeight*.65)
        pager.scrollIntoView({block:'start',behavior:'instant'});
    });
    btn.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.stopImmediatePropagation();
      e.preventDefault();
      move(e.key==='ArrowRight'?1:-1).focus();
    },true);
    if(i<4) {
      const shortcut=document.createElement('button');
      shortcut.textContent=s.label+' · '+(i<2?'看脸部':'看发丝');
      shortcut.setAttribute('aria-label','查看'+s.label+'细节');
      shortcut.onclick=()=>{
        filters.firstElementChild.click();
        show(i);
        inspect({style:s.id,region:i<2?'face':'hair'});
        tools.scrollIntoView({block:'start',behavior:'instant'});
        tools.focus({preventScroll:true});
      };
      observations.append(shortcut);
    }
  });
  choices(filters,group=>{
    buttons.forEach((btn,i)=>btn.hidden=group!==0 && styles[i].group!==group);
    buttons.find(btn=>!btn.hidden).click();
  });
}

const models = [
  ['AdaIN','adain','长边 1024','调整特征通道的均值和标准差。'],
  ['StyleID','styleid','512 × 512','在扩散去噪时注入参考画的注意力特征。'],
  ['StyleGallery','stylegallery','512 × 512','先匹配图像区域，再对局部风格进行优化。']
];
function lab(root,rows) {
  const refs=['watercolor','paper-cut','starry-night','sketch'].map(id=>styles.find(s=>s.id===id));
  const folder='./assets/studio/lab/';
  root.innerHTML=`<p>5 张原图 × 4 幅参考画 × 3 个模型，共 60 张结果。试着先盲选，再对照分数和局部细节。</p>
    <div class="study-selector"><strong>原图</strong><div class="p-actions p-scenes">${tabs(scenes.map(s=>s[1]))}</div></div>
    <div class="study-selector"><strong>画风</strong><div class="p-actions p-ref-tabs">${tabs(refs.map(s=>s.label))}</div></div>
    <div class="p-panel">
      <div class="p-inputs"></div>
      <div class="p-actions p-modes">${tabs(['三图并排','拖动对比','盲选挑战'])}</div>
      <div class="p-outputs"></div>
    </div>
    <p class="p-caption">本机预生成 · RTX 4060 Laptop GPU（8 GB）。单次批处理计时，缓存和加载策略不同。耗时口径与评价方法见下方实验报告。</p>
    <details><summary>查看三种方法的实验设置</summary>
      <p>AdaIN 用 VGG 编码，原图长边 1024，参考画长边 512。StyleID 使用 SD 1.5、20 步 DDIM。StyleGallery 使用 Hyper 版、DINOv2 区域匹配，优化 28 步，每步迭代 3 次，本机关闭了深度和 SAM 预处理。后两者对原图等比补边，对参考画居中裁方。</p>
      <p>这里对照各自在应用中的默认配置。不同输入分辨率与预处理也会影响结果，不能据此给算法做普遍排名。</p>
    </details>`;
  const out=root.querySelector('.p-outputs');
  let ref=0,mode=0,scene=0;
  function draw() {
    const s=refs[ref], [id,label,tip]=scenes[scene];
    root.querySelector('.p-inputs').innerHTML=picture(folder+id+'.webp',label+'原图')+'<span>'+label+'</span> ＋ '+
      picture(asset('ref-'+s.id),s.source)+'<span>'+s.label+'</span><small>'+tip+'</small>';
    const src=i=>folder+id+'-'+s.id+'-'+models[i][1]+'.webp';
    const caption=i=>{
      const r=rows.find(r=>r.scene===id && r.style===s.id && r.model===models[i][1]);
      return `<strong>${models[i][0]} · ${r.elapsed.toFixed(2)} 秒</strong>
        <small>峰值 ${r.peak} MiB　/　${i===0?'长边最多 1024':'512 × 512'}</small>
        <p>LPIPS ${r.lpips.toFixed(3)}　 SSIM ${r.ssim.toFixed(3)}<br>风格距离 ${r.gram.toFixed(3)}</p>`;
    };
    if(mode===1) {
      const select = label=>`<label>${label} <select>${models.map(([name])=>'<option>'+name+'</option>').join('')}</select></label>`;
      out.innerHTML=`<div class="p-actions">${select('左图')}${select('右图')}</div>
        <div class="p-sheet"><img alt=""><img alt=""><i></i></div><label class="p-slide">左图占比 <input type="range" min="0" max="100" value="50"><output></output></label>
        <div class="p-two"></div>`;
      const pair=[...out.querySelectorAll('select')];
      const slider=out.querySelector('input');
      const [a,b]=out.querySelectorAll('img');
      pair[1].selectedIndex=1;
      function update(change) {
        if(pair[0].value===pair[1].value) pair[1-change].selectedIndex=(pair[change].selectedIndex+1)%3;
        const indices=pair.map(el=>el.selectedIndex);
        [a,b].forEach((img,j)=>{img.src=src(indices[j]);img.alt=pair[j].value;});
        out.querySelector('.p-two').innerHTML=indices.map(i=>'<div>'+caption(i)+'</div>').join('');
      }
      pair.forEach((el,i)=>el.onchange=()=>update(i));
      slider.oninput=()=>{
        b.style.clipPath='inset(0 0 0 '+slider.value+'%)';
        out.querySelector('i').style.left=slider.value+'%';
        out.querySelector('i').hidden=['0','100'].includes(slider.value);
        slider.nextElementSibling.value=slider.value+'%';
      };
      update(0);
      slider.oninput();
      return;
    }
    const order=[0,1,2], blind=mode===2;
    if(blind) for(let j=2;j>0;j--){
      const k=Math.floor(Math.random()*(j+1));
      [order[j],order[k]]=[order[k],order[j]];
    }
    out.innerHTML=(blind?'<p role="status">你更喜欢哪一种？点击图片放大，选一幅揭晓模型。</p>':'')+
      '<div class="p-three">'+order.map((i,j)=>`<figure>${picture(src(i),blind?'作品 '+'ABC'[j]:models[i][0]+' · '+s.label)}
        <figcaption>${blind?'<button>我选 '+'ABC'[j]+'</button>':caption(i)}</figcaption></figure>`).join('')+'</div>';
    if(blind) {
      const captions=out.querySelectorAll('figcaption');
      captions.forEach((el,j)=>el.firstChild.onclick=()=>{
        captions.forEach((item,k)=>{
          item.innerHTML=caption(order[k])+'<p>'+models[order[k]][3]+'</p>';
          item.parentElement.classList.toggle('picked',j===k);
        });
        out.querySelector('[role=status]').textContent='你选了 '+ 'ABC'[j]+' · '+models[order[j]][0]+'。仅本页揭晓，不记录投票。';
        const again=document.createElement('button');
        again.textContent='再试一次';
        again.onclick=draw;
        out.append(again);
        again.focus({preventScroll:true});
      });
    }
  }
  choices(root.querySelector('.p-modes'),i=>{mode=i;draw();});
  choices(root.querySelector('.p-ref-tabs'),i=>{ref=i;draw();});
  choices(root.querySelector('.p-scenes'),i=>{scene=i;draw();});
}

function principle(root) {
  const steps=[
    ['原始图片',original,'同一张角色截图','内容决定人物在哪里。先记住鼻梁的转折和下唇的高度，最后再回来检查这些位置。'],
    ['内容特征',original,'512 个通道 · 69 × 128','编码器把原图变成一组有空间位置的特征图。本次取索引 506 的通道，均值为 5.582，标准差为 3.877。'],
    ['风格特征',asset('ref-watercolor'),'512 个通道 · 43 × 64','同一个编码器读取霍默的水彩画。这个通道的均值为 0.017，标准差为 0.188。两张图不需要逐个像素对应。'],
    ['特征融合',asset('ref-watercolor'),'均值 5.582 → 0.017　 /　标准差 3.877 → 0.188','先把内容特征按通道标准化，再乘风格标准差、加风格均值。原来哪些位置响应较强仍有迹可循，但整组响应的分布变了。'],
    ['解码生成',asset('watercolor-adain'),'AdaIN · 水彩实测','解码器将调整后的特征还原成像素。嘴唇位置依旧可辨，脸颊却多出了参考画的横向纹理。']
  ];
  root.innerHTML=`<p>跟着一次水彩实验走完 AdaIN 的五步。图像是实际输入与输出，中间的条形图是一个通道的统计示意。</p>
    <div class="p-actions p-steps">${tabs(steps.map(([label],i)=>(i+1)+'　'+label))}</div>
    <div class="p-panel p-two p-step" aria-live="polite"></div>
    <details><summary>看懂 AdaIN 公式</summary><p class="p-math">AdaIN(c, s) = σ(s) × (c − μ(c)) / σ(c) + μ(s)</p>
    <p>c 和 s 分别是内容和风格特征。μ 是均值，σ 是方差加上 0.00001 后的平方根。这里取均值差绝对值最大的通道讲解，模型同时处理 512 个通道。单个通道无法代表整幅画的审美。</p></details>`;
  choices(root.querySelector('.p-steps'),i=>{
    const [label,src,headline,text]=steps[i];
    const chart = i>0 && i<4;
    root.querySelector('.p-step').innerHTML=(chart ?
      '<div class="p-bars">'+['原图','水彩','融合后'].slice(0,i).map((name,k)=>
        `<div>${name} · 通道均值 ${k?'0.017':'5.582'}<div><i style="width:${k?'0.305':'100'}%"></i></div></div>`).join('')+'</div>' :
      picture(src,label))+`<div><small>第 ${i+1} 步 / ${label}</small><h3>${headline}</h3><p>${text}</p></div>`;
  });
}

function systemDesign() {
  const flow = steps=>'<div class="p-flow">'+steps.map(s=>'<span>'+s+'</span>').join('<b>→</b>')+'</div>';
  return `<p>最初想解决的是一次完整的创作流程。选照片、换参考图、看结果、保存，这些动作都应该在同一个窗口里完成。</p>
    <div class="p-actions p-screens">${tabs(['上传与选画风','自选参考画','出图与保存'])}</div>
    <figure class="p-app"></figure>
    <h3>两条生成路径</h3>
    <p>本机完整版支持 11 种参考画、2 种固定画风，也可以自选参考图。</p>
    ${flow(['本机浏览器','Flask 接收图片','按画风调度','PyTorch / OpenCV','原尺寸 PNG'])}
    <p>网页版按需加载模型。5 种固定画风各用一套专用权重，另外 11 种由 AdaIN 读取预先提取的参考画特征。上传自己的参考图时，浏览器会现场计算 512 个通道的均值和标准差。</p>
    ${flow(['浏览器选图','Canvas 缩放','Web Worker','ONNX / WASM','混合与保存'])}
    <details><summary>核心代码 01　特征标准化与解码</summary>
      <pre><code>normalized = (content_features - content_mean) / content_std
result = self.decoder(normalized * style_std + style_mean)</code></pre>
      <p>把内容的局部强弱关系带进参考画的统计分布，再交给解码器。</p></details>
    <details><summary>核心代码 02　模型选择</summary>
      <pre><code>if fixed_style:
    result = run_fixed_style(style, photo)
elif model == "adain":
    result = get_model().stylize(photo, reference)
else:
    name = MODELS[model]
    try:
        result = run_diffusion(model, photo, reference)</code></pre>
      <p>本机路由节选，省略后续异常处理。专用画风只需要原图，其余模型要读取参考画。</p></details>
    <details><summary>核心代码 03　等比缩放与补边</summary>
      <pre><code>scale = size / max(width, height)
width = max(1, round(width * scale))
height = max(1, round(height * scale))
left = (size - width) // 2
top = (size - height) // 2</code></pre>
      <p>把宽高乘以相同比例，记录左边和顶部补了多少像素，推理后按相同边界裁回。</p></details>`;
}
function experiments() {
  return `<p>把同一个马赛克模型放到四种画布上，最后都导出为 1535 × 821。看发丝附近的拼块，画布变大，能容下的细线也变多。</p>
    <div class="p-two p-bench">
      <div><div class="p-actions p-resolutions">${tabs(['224','384','512','768'])}</div><figure class="p-zoom"></figure></div>
      <div><table><caption>马赛克 · 仅模型推理时间</caption><thead><tr><th>画布边长</th><th>本机</th><th>浏览器</th></tr></thead>
        <tbody>${[[224,'0.20','0.81'],[384,'0.57','2.21'],[512,'1.05','4.24'],[768,'2.32','未开放']].map(([n,a,b])=>
        `<tr><th><button aria-label="查看 ${n} 像素推理结果">${n} px</button></th><td>${a} 秒</td><td>${n===768?b:b+' 秒'}</td></tr>`).join('')}</tbody></table>
        <p class="p-caption">i7-13650HX。本机 OpenCV 4 线程，预热后取 3 次中位数。Edge 159 的 WASM 单线程各测一次。预览图取自本机，两端输入分别为原始 PNG 与网页 WebP。数值不含下载与导出。</p></div>
    </div>
    <h3>把问题留在画面里</h3>
    <div class="p-two p-lessons">
      <div><strong>01　细节丢失</strong><p>224 的黑色拼缝横跨大半个鼻尖。提升到 768 后，更多小块能够沿着鼻侧排列。网页默认采用 512 或 384，资源不足时重试 224。</p></div>
      <div><strong>02　画风接近</strong><p>浪花与山水都有浅底深线。并排看右侧发丝，前者偏蓝、纹理密，后者偏褐、留白多。我还加入了颗粒与拼块两种专用模型。</p>
      <button data-pair="great-wave,ink-landscape">对照浪花与山水 ↑</button></div>
      <div><strong>03　方形画布挤压横图</strong><div class="p-ratio"><figure><img loading="lazy" src="${original}" alt="强制拉成正方形"><figcaption>直接拉伸</figcaption></figure><figure><img loading="lazy" src="${original}" alt="等比缩放"><figcaption>保留比例</figcaption></figure></div>
      <p>输入示意。横图先缩到 512 × 274，上下各延展 119 像素。生成后去掉延展区，再恢复原宽高。</p></div>
      <div><strong>04　显存与内容保留</strong><p>本机 AdaIN 在显存不足时会降低推理尺寸。扩散模型失败会提示改用 AdaIN。即便推理完成，也可能出现下图这样的内容丢失。</p>
      ${picture(asset('paper-cut-stylegallery'),'剪纸 · StyleGallery 失效案例')}</div>
    </div>`;
}
function reflection() {
  return `<div class="p-defense">
    <strong>课程答辩　/　10 页</strong>
    <p>用方向键翻页，可展开讲解提示。第 7 页能跳转到在线绘画。离线版内含讲解与示例，现场生成需要打开网站。</p>
    <div class="p-actions"><button class="p-main" data-present disabled>全屏演示</button><button data-backup disabled>下载离线演示</button></div>
  </div><p>我从“让一张照片换画风”开始，逐步把关注点移到三个问题上。能否保留构图？不同风格能否一眼分辨？没有我的电脑，别人能否完成一次创作？</p>
  <div class="p-two p-lessons"><div><h3>从原型到作品</h3>
    <p>先用 AdaIN 跑通上传和导出，再接入 StyleID、StyleGallery。对照同图结果后，补上点彩和马赛克，随后把 AdaIN 和五个固定画风模型移到网页里，让访客直接处理自己的照片。</p>
    <p>我提出了保留原图比例、区分相似画风、接受自选参考画的需求，并与 Codex 协作完成浏览器部署、双画风插值、局部画笔和多场景实验。模型与预训练权重来自下方开源项目。</p></div>
    <div><h3>这组实验还不能回答什么？</h3>
    <p>5 类场景各只有 1 张图，数据无法说明模型在陌生场景中是否稳定。剪纸人像的失效提醒我，平均分之外还要检查眼睛、嘴唇等局部结构。</p>
    <p>下一步希望在手动画笔之外增加人物分割，扩充盲评样本，并研究怎样让视频相邻帧保持稳定笔触。</p></div></div>`;
}
function sources() {
  const papers=[
    ['AdaIN','https://arxiv.org/abs/1703.06868','naoto0804/pytorch-AdaIN'],
    ['StyleID','https://arxiv.org/abs/2312.09008','jiwoogit/StyleID'],
    ['StyleGallery','https://arxiv.org/abs/2603.10354','iiiiiiiword/StyleGallery'],
    ['Fast Neural Style','https://arxiv.org/abs/1603.08155','onnx/models/tree/main/validated/vision/style_transfer/fast_neural_style']
  ];
  return `<div class="p-two"><div><h3>论文与实现</h3>${papers.map(([name,url,repo])=>`<p>${name}　${link('论文',url)}　${link('GitHub','https://github.com/'+repo)}</p>`).join('')}</div>
    <div><h3>模型与运行环境</h3>
    <p>${link('VGG 与解码器','https://github.com/naoto0804/pytorch-AdaIN/releases/tag/v0.0.0')}　${link('SD 1.5','https://huggingface.co/stable-diffusion-v1-5/stable-diffusion-v1-5')}　${link('DINOv2','https://huggingface.co/facebook/dinov2-base')}　${link('Hyper-SD','https://huggingface.co/ByteDance/Hyper-SD')}</p>
    <p>${link('ONNX Runtime Web 1.22','https://onnxruntime.ai/docs/tutorials/web/deploy.html')}　${link('授权与修改说明','./assets/studio/runtime/NOTICE.txt')}</p>
    <p class="p-caption">AdaIN 的编码器和解码器从本机 PyTorch 权重转换而来。五个固定画风沿用 ONNX 权重，调整尺寸声明并移除冗余的常量输入。浏览器后台执行单线程 WASM 推理。</p></div></div>
    <details><summary>实验样本、评价工具与使用说明</summary>
      <p>角色原图由站主提供。肖像来自 NASA 的 ${link('Eileen Collins','https://flic.kr/p/r9qvLn')}，咖啡照由 Rachel Michetti 拍摄于 Pikolo Espresso Bar，CC0。两张均来自 scikit-image 样本集。</p>
      <p>建筑 ${link('china.jpg','https://www.flickr.com/photos/danielbuechele/6061409035/')} 与花卉 ${link('flower.jpg','https://www.flickr.com/photos/vultilion/6056698931/')} 来自 scikit-learn 样本集，依其说明署名 danielbuechele，花卉原链接为 vultilion，采用 ${link('CC BY 2.0','https://creativecommons.org/licenses/by/2.0/')}。实验图经缩放及神经风格迁移。</p>
      <p>${link('LPIPS','https://github.com/richzhang/PerceptualSimilarity')}　${link('SSIM','https://scikit-image.org/docs/stable/api/skimage.metrics.html#skimage.metrics.structural_similarity')}　${link('Gram 矩阵与风格表征','https://arxiv.org/abs/1508.06576')}</p>
    </details>
    <details><summary>查看 16 种画风的来源与署名</summary>
      <p>原图为站主提供的角色截图。参考画缩放后展示，作品由本机应用做风格迁移，供课程实验对照。</p>
      <div class="p-sources">${styles.map(s=>'<p>'+s.label+'　'+link(s.source,s.url)+'</p>').join('')}</div>
      <p>《呐喊》NG.M.00939，Børre Høstland / 挪威国家博物馆摄影，${link('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/')}。睡莲、素描和砖纹为 CC0，其他馆藏参考画采用公共领域版本。</p>
    </details>`;
}
