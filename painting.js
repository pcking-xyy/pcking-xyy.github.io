import { cover, challenge } from './paint-explore.js?v=2';
import { scenes, dataset, evidence, featureViewer } from './paint-research.js?v=2';
import { guide, route } from './paint-guide.js?v=3';
import { mountStudio } from './paint-studio.js?v=20';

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
function choices(parent,update,initial=0) {
  [...parent.children].forEach((btn,i)=>btn.onclick=()=>{activate(parent,i);update(i);});
  activate(parent,initial);
  update(initial);
}
function jump(node) {
  node.focus({preventScroll:true});
  node.scrollIntoView({block:'start',behavior:'instant'});
}
const names = ['回到封面','在线画室','画风画廊','模型对比','风格迁移','画室幕后','失败案例','创作后记','作品出处'];
const titles = ['','画一张自己的作品','同一张脸，十六种画法','这三幅画，你会留下哪一幅？','一张脸怎么变成水彩画？','从本机到浏览器','有些画，哪里不对？','画到最后，我想留下什么？','画风从哪里来？'];
function picker(label,items) {
  return `<div class="p-switch" role="group" aria-label="${label}">${tabs(items)}</div>`;
}
function switchViews(menu,panes) {
  choices(menu,index=>panes.forEach((pane,i)=>pane.hidden=i!==index));
}
function section(i, body) {
  return `<section class="p-part" tabindex="-1" aria-labelledby="p-title-${i}">
    <h2 id="p-title-${i}">${titles[i]}</h2>${body}</section>`;
}
export function paintingChapter(root, galleryFeature) {
  const $ = sel => root.querySelector(sel);
  root.innerHTML = `
    <section class="p-intro p-part" tabindex="-1">
      <div class="p-copy">
        <div class="p-kicker">CH. 06　 /　夏杨阳的画室</div>
        <h1 class="project-title" tabindex="-1">AI 绘画大师</h1>
        <svg class="p-stroke" viewBox="0 0 290 18" aria-hidden="true"><path d="M1 13Q89 -2 261 5L241 6L290 9Q115 7 15 17L29 14Z"/><path d="M78 15Q178 6 278 12" fill="none" stroke="currentColor"/></svg>
        <p class="p-lead">换一种笔触，还能认出同一张脸吗？</p>
        <div class="p-swatches" role="group" aria-label="切换封面画风"></div>
        <div class="p-actions p-links"><button class="p-main p-start" data-jump="2">跟我看画　→</button><button data-jump="1">直接画一张</button></div>
        <small>神经风格迁移　 /　16 种画风</small>
      </div>
      <figure class="p-cover"></figure>
    </section>
    <div class="p-trail"><button data-night aria-haspopup="dialog"><svg viewBox="0 0 24 24" width="23" height="23" stroke="currentColor" fill="none" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 16.1A9 9 0 0 1 8 3.2 9 9 0 1 0 19 16.1ZM16 1v10M11 6h10M21 11v4m-2-2h4"/></svg>画廊夜游</button><button data-jump="3"><b>60</b> 组实测</button><button data-jump="4"><b>05</b> 步读懂迁移</button><button data-play>看局部，猜画风　→</button></div>
    <div class="p-route">
      <button data-index-open aria-haspopup="dialog"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 4h14M2 9h14M2 14h14"/></svg>目录</button>
      <span class="p-location"></span>
      <div class="p-route-keys"><button data-light></button><button data-before aria-label="上一幕">←</button><button data-after>下一幕 →</button></div>
      <dialog class="p-index p-popup" aria-label="导览目录">
        <header><h2>AI 绘画大师</h2><button data-dismiss>关闭 ×</button></header>
        <nav class="p-nav" aria-label="本章导航">${route.map((i,k)=>`<button data-jump="${i}"><small>${k?'0'+k:'↩'}</small>${names[i]}</button>`).join('')}</nav>
      </dialog>
    </div>
    ${section(1,'<p>用示例图试画，或选自己的照片。图片只在浏览器内处理。</p><div id="p-live"></div>')}
    ${section(2,`${picker('看画方式',['两幅对照','看局部猜画风'])}
      <div class="p-pair"><div class="p-gallery"></div>
        <dialog class="p-style-book p-popup" aria-label="选择画风">
          <header><h2>选择画风</h2><button data-dismiss>关闭 ×</button></header>
          <div class="p-actions p-filters" aria-label="筛选画风" role="group">${tabs(groups)}</div>
          <div class="p-tiles"></div><div class="p-actions p-observations"></div>
        </dialog>
      </div>
      <div class="p-quiz" tabindex="-1" role="region" aria-label="看局部猜画风"></div>`)}
    ${section(3,`${picker('模型实验',['看三幅画','查 60 组数据'])}
      <div class="p-lab"><p role="status">正在读取实验记录…</p></div><div hidden class="study-evidence"></div>`)}
    ${section(4,`${picker('探索风格迁移',['跟着画五步','模型看哪里','两种 50%'])}
      <div class="p-theory"></div><div class="study-view"></div>`)}
    ${section(5,systemDesign())}
    ${section(6,experiments())}
    ${section(7,reflection())}
    ${section(8,sources())}
    <div class="p-continue"><button data-next-part></button></div>
    <dialog class="p-lightbox" aria-label="查看大图"><button autofocus>关闭 ×</button><img alt=""><p></p></dialog>
    <dialog class="p-notes" aria-labelledby="p-notes-title"><div><button autofocus>关闭 ×</button><h2 id="p-notes-title"></h2><article></article></div></dialog>`;
  const parts = root.querySelectorAll('.p-part');
  const open=guide(root,parts,names);
  const galleryMenu=parts[2].querySelector('.p-switch');
  switchViews(galleryMenu,[$('.p-pair'),$('.p-quiz')]);
  $('.p-start').addEventListener('click',()=>galleryMenu.firstElementChild.click());
  $('[data-night]').onclick=e=>startNight(e.currentTarget);
  async function startNight(night,startId){
    night.disabled=true;
    const dialog=document.createElement('dialog');
    dialog.setAttribute('aria-label','画廊夜游');
    dialog.className='p-night';
    const host=document.createElement('div');
    dialog.append(host);
    try {
      const {nightGallery}=await import('./paint-night.js?v=2');
      if(root.hidden || !night.getClientRects().length)return;
      root.append(dialog);
      dialog.showModal();
      const dispose=nightGallery(host,styles,original,()=>dialog.close(),startId);
      dialog.onclose=()=>{
        dispose();
        dialog.remove();
        if(!root.hidden)night.focus({preventScroll:true});
      };
    } catch(error) {
      dialog.remove();
      console.error(error);
      const label=night.lastChild, previous=label.textContent;
      label.textContent='加载失败，点击重试';
      setTimeout(()=>label.textContent=previous,3000);
    } finally {night.disabled=false;}
  };
  $('.p-trail [data-jump="3"]').addEventListener('click',()=>parts[3].querySelector('.p-switch').lastElementChild.click());
  $('.p-trail [data-jump="4"]').addEventListener('click',()=>parts[4].querySelector('.p-switch button').click());
  const dialog = $('.p-lightbox');
  root.addEventListener('click',e=>{
    const popup=e.target.closest('.p-popup');
    if(popup && (e.target===popup || e.target.closest('[data-dismiss]')))popup.close();
  });
  root.addEventListener('click', e=>{
    const button = e.target.closest('.p-photo');
    if (!button) return;
    const image = button.querySelector('img');
    dialog.querySelector('img').src = image.src;
    dialog.querySelector('img').alt = dialog.querySelector('p').textContent = image.alt;
    dialog.showModal();
  });
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onclick = e=>{if(e.target===dialog)dialog.close();};
  root.addEventListener('error',e=>{
    if (e.target.matches('img') && !e.target.closest('.comparison-image')) {
      e.target.alt = '图片暂时无法加载，请刷新后重试';
    }
  },true);
  mountStudio($('#p-live'), original, styles);
  gallery($('.p-gallery'),galleryFeature,$('.p-filters'),$('.p-observations'));
  $('.p-info').addEventListener('click',e=>{
    const btn=e.target.closest('[data-night-art]');
    if(btn)startNight(btn,btn.dataset.nightArt);
  });
  cover($('.p-intro'),styles,original);
  $('[data-play]').onclick=()=>{open(2);galleryMenu.lastElementChild.click();};
  const back=document.createElement('button');
  back.dataset.returnQuiz='';
  back.textContent='返回挑战';
  back.onclick=()=>{galleryMenu.lastElementChild.click();jump($('.p-quiz'));};
  challenge($('.p-quiz'),styles,id=>{
    galleryMenu.firstElementChild.click();
    $('.p-pair').append(back);
    $('.p-filters button').click();
    $('.p-style-book [data-id="'+id+'"]').click();
    const left=$('.comparison-source select');
    left.selectedIndex=0;
    left.dispatchEvent(new Event('change'));
    $('.comparison-tools [aria-label="放大区域"]').firstElementChild.click();
    jump(parts[2]);
  });
  featureViewer($('.study-view'),picture);
  switchViews(parts[4].querySelector('.p-switch'),[$('.p-theory'),...root.querySelectorAll('.study-view > section')]);
  switchViews(parts[6].querySelector('.p-switch'),parts[6].querySelectorAll('[data-issue]'));
  const menu=parts[3].querySelector('.p-switch');
  switchViews(menu,[$('.p-lab'),$('.study-evidence')]);
  $('.study-evidence').textContent='正在读取实验记录…';
  dataset().then(rows=>{
    lab($('.p-lab'),rows);
    evidence($('.study-evidence'),rows,models);
    $('[data-discover]').onclick=()=>{
      menu.lastElementChild.click();
      const metric=$('.study-tools select');
      metric.value='ssim';
      $('.study-evidence label:last-of-type select').value='';
      metric.dispatchEvent(new Event('change'));
      jump(parts[3]);
    };
    $('[data-portrait]').onclick=()=>{
      menu.firstElementChild.click();
      for(const el of [$('.p-scenes'),$('.p-ref-tabs')]){
        el.selectedIndex=1;
        el.dispatchEvent(new Event('change'));
      }
      $('.p-modes button').click();
      jump(parts[3]);
    };
  }).catch(error=>{
    console.error(error);
    $('.study-evidence').textContent='读取数据失败，请刷新后重试。';
    $('.p-lab').innerHTML='<p>读取实测记录失败，请刷新页面。在线绘画仍可使用。</p>';
  });
  principle($('.p-theory'),$('.study-view canvas'));
  choices($('.p-screens'),i=>{
    const captions=['选好照片，先让 StyleID 试画一幅水彩。','换上自己的参考画，AdaIN 就能借用它的颜色和纹理。','这次试试马赛克。保留原图的长宽比，保存成 PNG。'];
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
    open(2);
    galleryMenu.firstElementChild.click();
    const [a,b]=btn.dataset.pair.split(',');
    $('.p-style-book button[data-id="'+b+'"]').click();
    const left=$('.comparison-source select');
    left.value=a;
    left.dispatchEvent(new Event('change'));
    const mode=$('.comparison-tools [aria-label="对比方式"]');
    mode.firstElementChild.click();
    $('.comparison-tools [aria-label="放大区域"]').lastElementChild.click();
    jump(parts[2]);
  });
}

function gallery(root,create,filters,observations) {
  const {block,inspect} = create({ label:'本机实测',title:'同图对照',originalImage:original,originalAlt:'角色侧脸原图',states:styles });
  root.append(block);
  const controls = block.querySelector('.feature-controls');
  const buttons = [...controls.children];
  const book=filters.closest('dialog');
  book.querySelector('.p-tiles').append(controls);
  const tools=block.querySelector('.comparison-tools');
  tools.tabIndex=-1;
  tools.setAttribute('role','group');
  tools.setAttribute('aria-label','画作对照与局部放大');
  const stage=tools.parentElement;
  const info=document.createElement('div');
  info.className='p-info';
  const pager=document.createElement('div');
  pager.className='p-pager';
  pager.innerHTML='<button aria-label="上一幅">‹</button><button aria-haspopup="dialog" data-choose></button><button aria-label="下一幅">›</button>';
  const choose=pager.querySelector('[data-choose]');
  choose.onclick=()=>book.showModal();
  const row=document.createElement('div');
  row.className='p-artbar';
  row.append(tools.querySelector('.comparison-source'),pager);
  const visual=block.querySelector('.painting-comparison');
  visual.after(row);
  row.insertBefore(tools,pager);
  stage.append(info);
  stage.querySelector('.feature-note').classList.add('p-accessible');
  let current=0;
  function show(i) {
    current=i;
    const s=styles[i];
    root.closest('.paint').style.setProperty('--selected-art',`url("./assets/studio/thumb-${s.id}.webp")`);
    choose.innerHTML=`<span>${s.label}</span> 换画风　⌄`;
    info.innerHTML=(s.group===5 ? '' : picture(asset('ref-'+s.id),'参考画 · '+s.source))+
      `<div><strong>${s.label}　/　${s.model}</strong><button data-night-art="${s.id}" aria-haspopup="dialog">夜游看画 ↗</button>
      <p class="p-look">${s.observation}</p><p>${s.group===5?'单图输入，画风由专用模型决定。':'参考画　'}${link(s.source,s.url)}</p>${s.model==="StyleID"?"<small>这里是本机 StyleID 作品。在线绘画用 AdaIN，笔触会不同。</small>":""}</div>`+
      picture(s.image,'放大作品 · '+s.label);
  }
  function move(step) {
    let i=current;
    if(buttons[i].hidden && !book.open)filters.firstElementChild.click();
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
      if(e.isTrusted && book.open)book.close();
    });
    btn.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.stopImmediatePropagation();
      e.preventDefault();
      const shown=buttons.filter(b=>!b.hidden);
      const index=shown.indexOf(btn);
      shown[(index+(e.key==='ArrowRight'?1:-1)+shown.length)%shown.length].focus();
    },true);
    if(i<4) {
      const shortcut=document.createElement('button');
      shortcut.textContent=s.label+' · '+(i<2?'看脸部':'看发丝');
      shortcut.setAttribute('aria-label','查看'+s.label+'细节');
      shortcut.onclick=()=>{
        book.close();
        filters.firstElementChild.click();
        show(i);
        inspect({style:s.id,region:i<2?'face':'hair'});
        visual.scrollIntoView({block:'center',behavior:'instant'});
        tools.focus({preventScroll:true});
      };
      observations.append(shortcut);
    }
  });
  choices(filters,group=>{
    buttons.forEach((btn,i)=>btn.hidden=group!==0 && styles[i].group!==group);
    if(!book.open)buttons.find(btn=>!btn.hidden).click();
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
  root.innerHTML=`<p class="p-clue"></p>
    <div class="p-panel">
      <div class="p-labbar">
        <div class="p-inputs">
          <label><span>原图</span><select class="p-scenes">${scenes.map(([,label])=>`<option>${label}</option>`).join('')}</select></label>
          <span>＋</span>
          <label><span>画风</span><select class="p-ref-tabs">${refs.map(s=>`<option>${s.label}</option>`).join('')}</select></label>
        </div>
        <div class="p-actions p-modes">${tabs(['并排','拖动','盲选'])}</div>
      </div>
      <div class="p-outputs"></div>
    </div>
    <button class="p-discover" data-discover>哪种模型平均最能保留原图结构？看实测 →</button>
    <details><summary>这 60 幅画是怎样生成的？</summary>
      <p>本机预生成，RTX 4060 Laptop GPU（8 GB）。5 张原图 × 4 幅参考画 × 3 个模型，各运行一次。缓存和加载策略不同，详细计时口径见「查 60 组数据」。</p>
      <p>AdaIN 用 VGG 编码，原图长边 1024，参考画长边 512。StyleID 使用 SD 1.5、20 步 DDIM。StyleGallery 使用 Hyper 版、DINOv2 区域匹配，优化 28 步，每步迭代 3 次，本机关闭了深度和 SAM 预处理。后两者对原图等比补边，对参考画居中裁方。</p>
      <p>这里对照各自在应用中的默认配置。不同输入分辨率与预处理也会影响结果，不能据此给算法做普遍排名。</p>
    </details>`;
  const out=root.querySelector('.p-outputs');
  const scenePicker=root.querySelector('.p-scenes'), refPicker=root.querySelector('.p-ref-tabs');
  let ref=1,mode=0,scene=1;
  scenePicker.selectedIndex=refPicker.selectedIndex=1;
  scenePicker.onchange=()=>{scene=scenePicker.selectedIndex;draw();};
  refPicker.onchange=()=>{ref=refPicker.selectedIndex;draw();};
  function draw() {
    const s=refs[ref], [id,label,tip]=scenes[scene];
    const clue=root.querySelector('.p-clue');
    clue.textContent=mode===2?'先选你最喜欢的那一幅，再揭晓模型。':
      id==='portrait' && s.id==='paper-cut'?'同一张宇航员肖像，换成剪纸。哪幅留住了头盔，却几乎抹去了五官？':label+'遇上'+s.label+'。'+tip;
    root.querySelectorAll('.p-inputs .p-photo').forEach(btn=>btn.remove());
    scenePicker.parentElement.insertAdjacentHTML('beforebegin',picture(folder+id+'.webp',label+'原图'));
    refPicker.parentElement.insertAdjacentHTML('beforebegin',picture(asset('ref-'+s.id),s.source));
    const src=i=>folder+id+'-'+s.id+'-'+models[i][1]+'.webp';
    const caption=i=>{
      const r=rows.find(r=>r.scene===id && r.style===s.id && r.model===models[i][1]);
      return `<strong>${models[i][0]} · ${r.elapsed.toFixed(2)} 秒</strong>
        <details><summary>实测详情</summary><small>峰值 ${r.peak} MiB　/　${i===0?'长边最多 1024':'512 × 512'}</small>
        <p>LPIPS ${r.lpips.toFixed(3)}　 SSIM ${r.ssim.toFixed(3)}<br>风格距离 ${r.gram.toFixed(3)}</p></details>`;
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
    out.innerHTML=(blind?'<p role="status">点图放大，选一幅揭晓模型。</p>':'')+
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

}

function principle(root,heatmap) {
  const steps=[
    ['原图',original,'记住嘴角的位置','先看鼻梁的转折和下唇的高度。画完以后，回来看看它们还在不在原处。'],
    ['轮廓',original,'你还能找到鼻梁吗？','图上越亮，这个通道对那里的反应就越强。切到「模型看哪里」，还可以换一层找找发丝。'],
    ['笔触',asset('ref-watercolor'),'借来一幅水彩','同一个编码器也读一遍霍默的画。我们只借每个通道的均值和标准差，花园里的房子不用搬到脸上。'],
    ['融合',asset('ref-watercolor'),'让笔触换个地方生长','先把照片的特征标准化，再按水彩的标准差和均值调整。原来响应强的位置依然较强，整组数值的分布变了。'],
    ['成画',asset('watercolor-adain'),'嘴角还在，脸颊多了横向笔触','解码器把调整后的特征还原成像素。翻回第一步，对比一下鼻尖到嘴唇之间的距离。']
  ];
  root.innerHTML=`<div class="p-film">
    <div class="p-step">
      <div class="p-frame" aria-live="polite"></div>
      <div class="p-script"><div aria-live="polite"></div>
        <button data-advance></button></div>
    </div>
    <div class="p-steps" role="group" aria-label="水彩迁移步骤">${tabs(steps.map(([label])=>label))}</div>
    </div>
    <details><summary>看一眼 AdaIN 的公式和真实数值</summary>
    <p>这是一次真实的水彩迁移。原图特征为 512 × 69 × 128，水彩为 512 × 43 × 64。选取均值差绝对值最大的通道 506 来看，均值从 5.582 变为 0.017，标准差从 3.877 变为 0.188。图中的条形表示通道均值。</p>
    <p class="p-math">AdaIN(c, s) = σ(s) × (c − μ(c)) / σ(c) + μ(s)</p>
    <p>c 和 s 分别是内容和风格特征。μ 是均值，σ 是方差加上 0.00001 后的平方根。模型同时处理 512 个通道，单个通道无法代表整幅画的审美。</p></details>`;
  const menu=root.querySelector('.p-steps'), next=root.querySelector('[data-advance]');
  const frame=root.querySelector('.p-frame');
  function showFeatures(){
    if(!heatmap.dataset.map || menu.children[1].getAttribute('aria-pressed')!=='true')return;
    const preview=heatmap.cloneNode();
    preview.getContext('2d').drawImage(heatmap,0,0);
    const label=document.createElement('small');
    label.textContent='VGG 实测 · '+heatmap.dataset.map;
    frame.replaceChildren(preview,label);
    root.querySelector('.p-script p').textContent=steps[1][3];
  }
  heatmap.addEventListener('mapready',showFeatures);
  choices(menu,i=>{
    const [label,src,title,text]=steps[i];
    frame.innerHTML=i===3?
      `<div class="p-bars">${['原图','水彩','融合后'].map((name,k)=>
        `<div>${name} · 通道均值 ${k?'0.017':'5.582'}<div><i style="width:${k?'0.305':'100'}%"></i></div></div>`).join('')}</div>` :
      picture(src,['角色原图','内容输入 · 角色原图','风格输入 · 霍默的水彩','','AdaIN 生成的水彩'][i]);
    const explanation=i===1 && !heatmap.dataset.map?'现在显示的是原图。编码器会记录不同位置的响应强弱，热力图读取后就能看到它们。':text;
    root.querySelector('.p-script div').innerHTML=`<small>0${i+1} / 05　·　${label}</small><h3>${title}</h3><p>${explanation}</p>`;
    if(i===1)showFeatures();
    next.textContent=i===4?'回到原图 ↺':'下一步 · '+steps[i+1][0]+' →';
    next.onclick=()=>menu.children[(i+1)%5].click();
  });
}

function systemDesign() {
  const flow = steps=>'<div class="p-flow">'+steps.map(s=>'<span>'+s+'</span>').join('<b>→</b>')+'</div>';
  return `<div class="p-backstage">
    <div><p>我想让每个人打开链接就能画画。先看看本机版里，一张照片怎么走到保存这一步。</p>
      <div class="p-screens" role="group" aria-label="本机应用实录">
        <button><b>01</b> 选一张照片</button>
        <button><b>02</b> 换成自己的参考画</button>
        <button><b>03</b> 把画带走</button>
      </div>
      <p>现在，浏览器也能独立完成这三步。我的电脑关机后，你照样能画。</p>
    </div>
    <figure class="p-app" aria-live="polite"></figure>
    </div>
    <details><summary>从本机搬到浏览器，照片走了哪条路？</summary>

    <p>本机完整版支持 11 种参考画、2 种固定画风，也可以自选参考图。</p>
    ${flow(['本机浏览器','Flask 接收图片','按画风调度','PyTorch / OpenCV','原尺寸 PNG'])}
    <p>网页版按需加载模型。5 种固定画风各用一套专用权重，另外 11 种由 AdaIN 读取预先提取的参考画特征。上传自己的参考图时，浏览器会现场计算 512 个通道的均值和标准差。</p>
    ${flow(['浏览器选图','Canvas 缩放','Web Worker','ONNX / WASM','混合与保存'])}
    </details><details><summary>翻看三段核心代码</summary>
    <h3>核心代码 01　特征标准化与解码</h3>
      <pre><code>normalized = (content_features - content_mean) / content_std
result = self.decoder(normalized * style_std + style_mean)</code></pre>
      <p>把内容的局部强弱关系带进参考画的统计分布，再交给解码器。</p>
    <h3>核心代码 02　模型选择</h3>
      <pre><code>if fixed_style:
    result = run_fixed_style(style, photo)
elif model == "adain":
    result = get_model().stylize(photo, reference)
else:
    name = MODELS[model]
    try:
        result = run_diffusion(model, photo, reference)</code></pre>
      <p>本机路由节选，省略后续异常处理。专用画风只需要原图，其余模型要读取参考画。</p>
    <h3>核心代码 03　等比缩放与补边</h3>
      <pre><code>scale = size / max(width, height)
width = max(1, round(width * scale))
height = max(1, round(height * scale))
left = (size - width) // 2
top = (size - height) // 2</code></pre>
      <p>把宽高乘以相同比例，记录左边和顶部补了多少像素，推理后按相同边界裁回。</p></details>`;
}
function experiments() {
  return `${picker('查看创作中遇到的问题',['发丝糊了','画风太像','脸被挤窄','五官消失'])}
    <div data-issue><p>这几张马赛克都保存成了 1535 × 821。点一下 224，再换到 768，看看发丝间多出了几道细线。</p>
    <div class="p-two p-bench">
      <div><div class="p-actions p-resolutions">${tabs(['224','384','512','768'])}</div><figure class="p-zoom"></figure></div>
      <div><table><caption>马赛克 · 仅模型推理时间</caption><thead><tr><th>画布边长</th><th>本机</th><th>浏览器</th></tr></thead>
        <tbody>${[[224,'0.20','0.81'],[384,'0.57','2.21'],[512,'1.05','4.24'],[768,'2.32','未开放']].map(([n,a,b])=>
        `<tr><th><button aria-label="查看 ${n} 像素推理结果">${n} px</button></th><td>${a} 秒</td><td>${n===768?b:b+' 秒'}</td></tr>`).join('')}</tbody></table>
        <details><summary>这些时间是怎么测的？</summary><p>i7-13650HX。本机 OpenCV 4 线程，预热后取 3 次中位数。Edge 159 的 WASM 单线程各测一次。预览图取自本机，两端输入分别为原始 PNG 与网页 WebP。数值不含下载与导出。</p></details></div>
    </div>
    <p>224 时，一条黑缝就横跨了大半个鼻尖。768 能排下更多小色块，也更费时。网页版默认用 512 或 384，资源不足才退到 224。</p></div>
    <div data-issue hidden>
      <p>《神奈川冲浪里》和《山水图》乍看都是浅底深线。看右边的发丝，哪幅偏蓝，哪幅更像褐色墨迹？</p>
      <div class="p-two">${['great-wave','ink-landscape'].map(id=>{
        const s=styles.find(v=>v.id===id);
        return `<figure>${picture(s.image,s.label)}<figcaption>${s.label} · ${s.observation}</figcaption></figure>`;
      }).join('')}</div>
      <div class="p-actions"><button data-pair="great-wave,ink-landscape">去画廊对照发丝 →</button><small>后来我又加了点彩和马赛克，让颗粒和拼块形成更明显的区别。</small></div>
    </div>
    <div data-issue hidden class="p-two p-fix"><div class="p-ratio">
      <figure><img loading="lazy" src="${original}" alt="强制拉成正方形"><figcaption>直接拉伸</figcaption></figure>
      <figure><img loading="lazy" src="${original}" alt="等比缩放"><figcaption>保留比例</figcaption></figure></div>
      <div><h3>给画面留边，脸就不用变形了</h3><p>模型要一张正方形，照片却是横的。我先把它等比缩到 512 × 274，上下各补 119 像素。画好再裁掉补边，恢复原来的宽高。</p><small>左图展示拉伸后的变形，右图示意保留比例时的补边空间。</small></div>
    </div>
    <div data-issue hidden class="p-two p-fix">${picture(asset('paper-cut-stylegallery'),'剪纸 · StyleGallery 失效案例')}
      <div><h3>模型画完了，人却认不出来了</h3><p>这是 StyleGallery 的剪纸结果。即使能顺利出图，我也得回头检查鼻梁和嘴角。</p>
      <details><summary>如果显存连出图都不够呢？</summary><p>本机 AdaIN 会降低推理尺寸重试。扩散模型失败时，应用会提示改用 AdaIN。</p></details></div>
    </div>`;
}
function reflection() {
  return `<div class="p-ending">
    <div><p class="p-quote">背景可以变成星空，眼睛里那一点光，我想让画画的人自己决定留不留。</p>
    <details><summary>从第一张图到网页，我做了哪些事？</summary>
      <p>开始只想给照片换个画风。后来我给自己出了三道题。构图能保住吗？画风能一眼认出来吗？我的电脑关机后，别人还能用吗？</p>
      <p>我先用 AdaIN 跑通上传和导出，再接入 StyleID、StyleGallery，补上点彩和马赛克，最后把 AdaIN 和五个固定画风模型移到浏览器。</p>
      <p>我提出了保留原图比例、区分相似画风、接受自选参考画的需求，并与 Codex 协作完成浏览器部署、双画风插值、局部画笔和多场景实验。模型与预训练权重来自下方开源项目。</p>
    </details>
    <details><summary>再做一次，我会多拍几张照片</summary>
      <p>五类场景各只有一张图，还无法判断模型面对陌生场景是否稳定。剪纸肖像让我意识到，平均分之外，还得检查眼睛和嘴唇。</p>
      <p>下一步我想扩大盲评样本，试试自动分出人物，让画笔只改变背景。再往后，还想让视频前后两帧的笔触都稳下来。</p>
    </details></div>
    <figure>${picture(asset('starry-night-adain'),'星月夜 · AdaIN')}<figcaption>星月夜　/　同一张脸，换了一片夜色。</figcaption></figure>
  </div>`;
}
function sources() {
  const papers=[
    ['AdaIN','https://arxiv.org/abs/1703.06868','naoto0804/pytorch-AdaIN'],
    ['StyleID','https://arxiv.org/abs/2312.09008','jiwoogit/StyleID'],
    ['StyleGallery','https://arxiv.org/abs/2603.10354','iiiiiiiword/StyleGallery'],
    ['Fast Neural Style','https://arxiv.org/abs/1603.08155','onnx/models/tree/main/validated/vision/style_transfer/fast_neural_style']
  ];
  return `<div class="p-credits">${[0,4,8].map(i=>`<figure>${picture(asset('ref-'+styles[i].id),styles[i].source)}<figcaption>${link(styles[i].source,styles[i].url)}</figcaption></figure>`).join('')}</div><details><summary>模型论文、GitHub 项目与权重</summary><div class="p-two"><div><h3>论文与实现</h3>${papers.map(([name,url,repo])=>`<p>${name}　${link('论文',url)}　${link('GitHub','https://github.com/'+repo)}</p>`).join('')}</div>
    <div><h3>模型与运行环境</h3>
    <p>${link('VGG 与解码器','https://github.com/naoto0804/pytorch-AdaIN/releases/tag/v0.0.0')}　${link('SD 1.5','https://huggingface.co/stable-diffusion-v1-5/stable-diffusion-v1-5')}　${link('DINOv2','https://huggingface.co/facebook/dinov2-base')}　${link('Hyper-SD','https://huggingface.co/ByteDance/Hyper-SD')}</p>
    <p>${link('ONNX Runtime Web 1.22','https://onnxruntime.ai/docs/tutorials/web/deploy.html')}　${link('授权与修改说明','./assets/studio/runtime/NOTICE.txt')}</p>
    <p class="p-caption">AdaIN 的编码器和解码器从本机 PyTorch 权重转换而来。五个固定画风沿用 ONNX 权重，调整尺寸声明并移除冗余的常量输入。浏览器后台执行单线程 WASM 推理。</p></div></div></details>
    <details><summary>实验样本、评价工具与使用说明</summary>
      <p>角色原图由站主提供。肖像来自 NASA 的 ${link('Eileen Collins','https://flic.kr/p/r9qvLn')}，咖啡照由 Rachel Michetti 拍摄于 Pikolo Espresso Bar，CC0。两张均来自 scikit-image 样本集。</p>
      <p>建筑 ${link('china.jpg','https://www.flickr.com/photos/danielbuechele/6061409035/')} 与花卉 ${link('flower.jpg','https://www.flickr.com/photos/vultilion/6056698931/')} 来自 scikit-learn 样本集，依其说明署名 danielbuechele，花卉原链接为 vultilion，采用 ${link('CC BY 2.0','https://creativecommons.org/licenses/by/2.0/')}。实验图经缩放及神经风格迁移。</p>
      <p>${link('LPIPS','https://github.com/richzhang/PerceptualSimilarity')}　${link('SSIM','https://scikit-image.org/docs/stable/api/skimage.metrics.html#skimage.metrics.structural_similarity')}　${link('Gram 矩阵与风格表征','https://arxiv.org/abs/1508.06576')}</p>
    </details>
    <details><summary>16 种画风的来源与署名</summary>
      <p>原图为站主提供的角色截图。参考画缩放后展示，作品由本机应用做风格迁移。</p>
      <div class="p-sources">${styles.map(s=>'<p>'+s.label+'　'+link(s.source,s.url)+'</p>').join('')}</div>
      <p>《呐喊》NG.M.00939，Børre Høstland / 挪威国家博物馆摄影，${link('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/')}。睡莲、素描和砖纹为 CC0，其他馆藏参考画采用公共领域版本。</p>
    </details>`;
}
