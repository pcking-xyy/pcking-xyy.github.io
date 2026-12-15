const frames=[
 ['AI 绘画大师','把一张照片画成另一种风格，原来的主体还能保留多少？','夏杨阳 · 人工智能课程期末作品','同一张角色截图，依次展示原图、水彩与马赛克。先请大家观察下颌和发丝。',['lab/character','watercolor-styleid','mosaic-768']],
 ['什么应该变，什么应该留下？','内容决定画面中的结构，风格改变配色、笔触和纹理。','输入照片　＋　参考画　→　生成作品','以建筑为例，屋檐层数是内容，蓝色笔触来自参考画。请看天空与瓦片分别发生了什么变化。',['lab/building','ref-starry-night','lab/building-starry-night-adain']],
 ['从一张照片到一幅画','选择照片、切换画风、比较细节、保存结果。','16 种在线画风　/　自选参考画　/　PNG 导出','最初的问题是横图被拉伸、细节变糊。应用先按比例处理输入，再把结果还原到画布。导出尺寸与实际推理精度是两个概念。',['lab/coffee','lab/coffee-sketch-adain','lab/coffee-watercolor-styleid']],
 ['AdaIN 如何迁移风格？','编码器提取特征，按通道调整均值和标准差，解码器重建图像。','标准化内容特征 × 风格标准差 ＋ 风格均值','原图特征的位置关系得以保留。调节特征强度，能看到 0%、50% 与 100% 解码结果的区别。即使为零也会有重建误差。',['lab/feature-0','lab/feature-50','lab/feature-100']],
 ['三种模型，同一个任务','以水彩肖像为例，依次比较 AdaIN、StyleID 和 StyleGallery。','统计量对齐　/　注意力注入　/　区域匹配','三种方法使用各自默认配置。重点看脸部明暗、宇航服和背景，不能只凭一张图评定模型优劣。',['lab/portrait-watercolor-adain','lab/portrait-watercolor-styleid','lab/portrait-watercolor-stylegallery']],
 ['为什么能在浏览器里运行？','把编码器和解码器转换为 ONNX，后台线程执行推理。','照片留在浏览器　/　大模型结果由本机预生成','11 幅内置参考画预先提取了风格统计量，自选参考图在浏览器现场编码。另外五种固定画风各使用一个模型。StyleID 与 StyleGallery 留在本机运行。',['app-result']],
 ['现场创作','试试星月夜与山水图的融合，再用画笔擦回想保留的部分。','先选原图，再开启双画风融合','现场建议把第二种画风调到 30%，特征强度设为 80%，生成后擦回脸部。若网络不稳定，用下一页的同图对照说明区别。',['starry-night-adain','ink-landscape-adain']],
 ['两个 50%，两种结果','左边在解码前融合特征，右边在出图后混合像素。','特征强度决定模型输入　/　后期强度决定输出混合比例','双画风利用同一内容特征实现风格统计量插值。画笔是一张带柔和边缘的透明度蒙版，不自动识别人物。',['lab/feature-50','lab/post-50']],
 ['60 张结果给了什么线索？','5 个场景 × 4 幅参考画 × 3 个模型。每组生成一次。','平均 SSIM 最高的是 StyleGallery，平均风格距离最小的是 AdaIN。','前者与原图更接近，后者更贴近这套纹理统计。两种指标分别回答不同问题。风格评测共用 AdaIN 的编码器，可能有偏向。',[]],
 ['保留失败案例，说明边界','剪纸肖像中，右侧的 StyleGallery 甚至丢失了五官。','预训练模型来自开源项目，工作重点是应用设计、模型集成、实验与交互。','五个样本无法代表全部图像。下一步想扩充人物与建筑样本，并研究怎样在风格化时保护人脸。谢谢大家。',['lab/portrait','lab/portrait-paper-cut-styleid','lab/portrait-paper-cut-stylegallery']]
];
const theme=`
#talk{--accent:#245753;background:#f8f7f3;color:#193936;display:flex;flex-direction:column;justify-content:center;box-sizing:border-box;min-height:100dvh;padding:clamp(16px,4vw,70px) 6vw;gap:2vh;font:clamp(15px,1.4vw,23px)/1.65 "Segoe UI","Microsoft YaHei",sans-serif}
#talk h2{color:#193936;line-height:1.2;font-size:clamp(28px,4vw,68px);letter-spacing:-.03em;margin:0}
#talk header,#talk footer{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
#talk header{border-bottom:1px solid #c6d3d0;padding-bottom:10px;font-size:14px;letter-spacing:.08em}
#talk p{color:#344a49;margin:0;max-width:none;line-height:1.65;font-size:inherit}
#talk .talk-images{display:flex;gap:10px;justify-content:center}
#talk .talk-images img{width:0;min-width:0;flex:1;object-fit:contain;max-height:40vh;aspect-ratio:1.5;border-radius:8px;background:#e6ebe7;margin:0}
#talk strong{color:#984629;font-weight:600}
#talk button{background:#fff;border:1px solid #bfd0ca;color:#245753;cursor:pointer;font-weight:600;line-height:1.5;font-family:inherit;font-size:15px;padding:8px 14px;min-height:42px;border-radius:8px}
#talk button:disabled{opacity:.42}
#talk [data-next],#talk [data-demo]{color:#fff;background:#245753}
#talk [hidden]{display:none}
#talk table{width:100%;font-size:inherit;border-collapse:collapse}
#talk th,#talk td{padding:9px 5px;text-align:left;border-bottom:1px solid #bdceca}
#talk aside{font-size:.85em;border-left:3px solid #c18557;padding-left:14px}
#talk small{font-size:12px}
@media(max-width:650px){#talk .talk-images{flex-wrap:wrap}#talk .talk-images img{min-width:42%;max-height:22vh}#talk table{font-size:12px}#talk button{padding:7px}}
@media print{#talk footer,#talk button{display:none}}`;
const shell=`<div id="talk"><header><span>AI 绘画大师　/　夏杨阳</span><span data-index></span><button data-close>退出演示</button></header>
<h2></h2><p></p><div class="talk-images"></div><strong></strong><aside hidden></aside>
<footer><button data-prev>← 上一页</button><button data-notes aria-pressed="false">讲解提示</button><button data-demo hidden>进入现场创作</button><button data-next>下一页 →</button></footer>
<small>← → 翻页　·　示例图经风格迁移与缩放　·　建筑 © danielbuechele / CC BY 2.0 (creativecommons.org/licenses/by/2.0/)　·　肖像 NASA　·　咖啡 Rachel Michetti　·　资料与方法详见个人网站第六章</small></div>`;

// This player also runs in the downloaded self-contained copy.
function play(box,slides,startDemo) {
  let index=0;
  const get=sel=>box.querySelector(sel);
  function show(n){
    index=Math.max(0,Math.min(slides.length-1,n));
    const [title,desc,summary,note,media]=slides[index];
    get('[data-index]').textContent=String(index+1).padStart(2,'0')+' / '+slides.length;
    get('h2').textContent=title;
    get('p').textContent=desc;
    get('strong').textContent=summary;
    get('aside').textContent=note;
    const gallery=get('.talk-images');
    gallery.innerHTML=media;
    get('[data-prev]').disabled=index===0;
    get('[data-next]').disabled=index===slides.length-1;
    get('[data-demo]').hidden=!startDemo || index!==6;
    if(box.closest('dialog'))box.closest('dialog').scrollTop=0;
  }
  get('[data-close]').hidden=!startDemo;
  get('[data-prev]').onclick=()=>show(index-1);
  get('[data-next]').onclick=()=>show(index+1);
  get('[data-notes]').onclick=e=>{
    get('aside').hidden=!get('aside').hidden;
    e.target.setAttribute('aria-pressed',String(!get('aside').hidden));
  };
  get('[data-demo]').onclick=startDemo;
  const keys=startDemo ? box.closest('dialog') : document;
  keys.onkeydown=e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();
      show(index+(e.key==='ArrowRight'?1:-1));
    }
  };
  show(0);
  return show;
}

export function defense(root,averages) {
  const panel=root.querySelector('.p-defense');
  const dialog=document.createElement('dialog');
  dialog.className='p-slides';
  dialog.setAttribute('aria-label','课程答辩演示');
  dialog.innerHTML='<style>'+theme+'</style>'+shell;
  root.append(dialog);
  const items=frames.map(([a,b,c,d,keys])=>[a,b,c,d,keys.length?keys.map(k=>'<img alt="'+a+'" src="./assets/studio/'+k+'.webp">').join(''):averages]);
  const resume=root.querySelector('[data-resume]');
  const show=play(dialog.querySelector('#talk'),items,()=>{
    dialog.close();
    resume.hidden=false;
    root.querySelector('[data-jump="1"]').click();
  });
  const open=index=>{
    show(index);
    dialog.showModal();
    dialog.querySelector('[data-close]').focus();
  };
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  root.querySelectorAll('[data-present]').forEach(b=>b.onclick=()=>open(0));
  resume.onclick=()=>{resume.hidden=true;open(7);};
  panel.querySelector('[data-backup]').onclick=async e=>{
    const button=e.currentTarget;
    button.disabled=true;
    button.textContent='整理演示素材…';
    try {
      const copy=JSON.parse(JSON.stringify(items));
      for(const row of copy){
        const el=document.createElement('div');
        el.innerHTML=row[4];
        await Promise.all([...el.querySelectorAll('img')].map(async image=>{
          const response=await fetch(image.src);
          if(!response.ok)throw Error();
          const blob=await response.blob();
          image.src=await new Promise((ok,fail)=>{
            const reader=new FileReader();
            reader.onload=()=>ok(reader.result);
            reader.onerror=fail;
            reader.readAsDataURL(blob);
          });
        }));
        row[4]=el.innerHTML;
      }
      copy[6][0]='双画风的两幅参考效果';
      copy[6][1]='离线版展示星月夜与山水图的独立结果。实时融合在个人网站中体验。';
      const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>AI 绘画大师 · 课程答辩</title><style>body{margin:0}'+theme+'</style><body>'+shell+'<script>('+play.toString()+')(document.querySelector("#talk"),'+JSON.stringify(copy)+');<\/script></body></html>';
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
      a.download='AI绘画大师-离线答辩.html';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      button.textContent='重新下载离线演示';
    } catch {button.textContent='加载失败，点击重试';}
    finally {button.disabled=false;}
  };
}
