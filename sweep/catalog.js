const catalog=[
  ["小米 E5",300,300,70,"全球","https://www.mi.com/global/support/faq/details/KA-108432/"],
  ["eufy RoboVac 11S MAX",325,325,72.5,"美国","https://www.eufy.com/products/t2126113?variant=37765852496058"],
  ["小米 E10",325,325,80,"阿联酋","https://www.mi.com/ae-en/product/xiaomi-robot-vacuum-e10/specs/"],
  ["小米 S40C",340,340,97,"全球","https://www.mi.com/global/product/xiaomi-robot-vacuum-s40c/specs/"],
  ["小米 X20+",350,350,97,"全球","https://www.mi.com/global/product/xiaomi-robot-vacuum-x20-plus/specs/"],
  ["小米 S20+",350,350,97,"全球","https://www.mi.com/global/product/xiaomi-robot-vacuum-s20-plus/specs/",[130,126,94]],
  ["小米 X20 Pro",350,350,97,"全球","https://www.mi.com/global/product/xiaomi-robot-vacuum-x20-pro/specs/",[340,420,563]],
  ["小米 S40",340,340,98,"全球","https://www.mi.com/global/product/xiaomi-robot-vacuum-s40/specs/",[130,121,95]],
  ["小米 S20",325,325,98,"英国","https://www.mi.com/uk/product/xiaomi-robot-vacuum-s20/specs/"],
  ["科沃斯 DEEBOT T30S",353,351,104,"美国","https://www.ecovacs.com/us/shop/deebot-robotic-vacuum-cleaner/deebot-t30s"]
].map(([name,w,d,h,region,url,baseSize],model)=>({baseSize,model,name,w,d,h,region,url,diameter:Math.max(w,d)/10,height:h/10}));
function sourceLink(o){
  return '<a href="'+o.url+'" target="_blank" rel="noopener noreferrer">'+o.region+'官网 ↗</a>';
}
function modelNote(){
  return '<p class="modelNote">按官网机身长宽的较大值模拟圆形机身，净空包含 '+(m.margin??.5)+' cm 安全余量。所有机型共用越障上限 '+(m.climb??2)+' cm，统一模拟探测距离 1.45 m，算法、速度、能耗均用本站模型。分数只反映本次户型仿真，不能代表真机清洁性能。不同地区版本请核对规格。</p>';
}
function openCatalog(){
  if(document.body.classList.contains("cover"))tab(0);
  playing=false;
  if(!page)controls();
  $("fit").showModal();
  $("fit").scrollTop=0;
  $("fitHeading").textContent="真实机型库";
  $("fitExit").textContent="关闭";
  $("fitHouse").textContent="3 个品牌 · "+catalog.length+" 款机身 · 按高度排列";
  draw($("fitPlan"),m,g,null,0,0,false,null,0,5);
  $("fitBody").innerHTML=modelNote()+'<div class="row spread"><h3>哪款能钻进我家家具底下？</h3>'+
    btn("对比全部机型 →","closeFit();matchHome(true)","green")+'</div><div class="modelGrid">'+catalog.map(o=>{
      const grid=raster({...m,diameter:o.diameter,height:o.height});
      const below=grid.target.reduce((n,v,i)=>n+v*grid.beneath[i],0);
      return '<article><div class="row spread"><b>'+o.name+'</b>'+sourceLink(o)+'</div><small>'+[o.w,o.d,o.h].join(" × ")+' mm</small>'+(o.baseSize?'<small>基站 '+o.baseSize.join(" × ")+' mm</small>':"")+'<p>所需净空 <b>'+Number((o.height+(m.margin??.5)).toFixed(2))+' cm</b></p><div class="row spread"><span>'+(grid.total?'家具下可扫 '+areaText(below):'起点空间不足')+'</span>'+
        btn("套用尺寸","loadSize("+o.model+")","link")+'</div></article>';
    }).join("")+'</div><small>家具下可扫面积为几何估算。请先校准户型比例、支脚和净空。</small>';
}
function loadSize(i){
  closeFit();
  const o=catalog[i];
  Object.assign(m,{height:o.height,diameter:o.diameter,range:1.45});
  reset();saveDraft();tab(0);layer(3);
  msg("已套用 "+o.name+" 的机身尺寸，探测距离统一模拟为 1.45 m。");
}
function modelRanking(rows){
  const results=catalog.map(o=>({o,r:rows.find(r=>r.model===o.model)}))
    .sort((a,b)=>(b.r?.ok?b.r.pts:-1)-(a.r?.ok?a.r.pts:-1));
  return '<div class="modelList">'+results.map(({o,r})=>
    '<div><div class="row spread"><b>'+o.name+'</b>'+sourceLink(o)+'</div>'+
    (r?'<small>'+names[r.id]+' · 覆盖 '+num(r.coverage)+'% · 家具下 '+areaText(r.below)+'</small><div class="row spread"><strong>'+(r.ok?num(r.pts)+" 分":r.fail.join("、")||"权重无效")+'</strong>'+btn("回放","replayFit("+fitRank.indexOf(r)+")","link")+'</div>':'<small>起点空间不足</small>')+'</div>').join("")+'</div>';
}
