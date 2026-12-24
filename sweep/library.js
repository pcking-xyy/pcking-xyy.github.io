const archivePrefix="sweep.layout.1.", draftKey="sweep.draft.1";
let layoutName="",draftActive=false;
function planData(plan){
  const {W,H,n,unit,diameter=35,range=1.45,height=9.5,margin=.5,climb=2,a,labels}=plan;
  const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  if(!Number.isFinite(climb)||climb<0||climb>10||!integer(W,10,112)||!integer(H,10,112)||!integer(n,-1,5)||
     !Number.isFinite(unit)||unit<.07||unit>.17||!Number.isFinite(diameter)||diameter<25||diameter>50||!Number.isFinite(height)||height<4||height>25||!Number.isFinite(margin)||margin<0||margin>5||
     ![.8,1.45,2.5].includes(range)||!Array.isArray(a)||a.length>6500||
     !Array.isArray(labels)||labels.length>200)throw Error();
  const objects=a.map(o=>{
    if(typeof o.k!=="string"||!Object.hasOwn(sizes,o.k)||!integer(o.x,0,W-1)||
       !integer(o.y,0,H-1)||!integer(o.w,1,W-o.x)||!integer(o.h,1,H-o.y)||
       ![0,90,180,270].includes(o.angle)||
       (o.k==="充电座"&&(o.w!==3||o.h!==3)))throw Error();
    const obj={...item(o.k,o.x,o.y,o.w,o.h),angle:o.angle};
    if(o.k==="门槛"){
      obj.rise=o.rise??2;
      if(!Number.isFinite(obj.rise)||obj.rise<0||obj.rise>30)throw Error();
    }
    if(Object.hasOwn(gaps,o.k)){
      obj.gap=o.gap??gaps[o.k];
      obj.inset=o.inset??0;
      obj.under=o.under===true;
      if(o.measured===true)obj.measured=true;
      if(!Number.isFinite(obj.gap)||obj.gap<0||obj.gap>200||!integer(obj.inset,0,55))throw Error();
    }
    return obj;
  });
  if(objects.filter(o=>o.k==="充电座").length!==1)throw Error();
  const rooms=labels.map(([label,x,y])=>{
    if(typeof label!=="string"||label.length>32||!Number.isFinite(x)||!Number.isFinite(y)||
       x<0||x>W||y<0||y>H)throw Error();
    return [label,x,y];
  });
  if(plan.dust!==undefined && (!Array.isArray(plan.dust)||plan.dust.length!==W*H||!plan.dust.every(x=>integer(x,0,3))))throw Error();
  return {...(plan.dust?{dust:plan.dust}:{}),W,H,n,unit,diameter,height,margin,range,climb,a:objects,labels:rooms,calibrated:!!plan.calibrated};
}
function record(name){
  return JSON.stringify({format:"sweep-1",name,plan:planData(m)});
}
function decodeRecord(text){
  const obj=JSON.parse(text);
  if(obj.format!=="sweep-1"||typeof obj.name!=="string"||obj.name.length>32)throw Error();
  return {name:obj.name,plan:planData(obj.plan)};
}
function saveFeedback(message){
  $("saveHint").textContent=message;
  if($("library").open)$("libNote").textContent=message;
  else if(page!==1)msg(message);
}
function saveDraft(){
  draftActive=true;
  try{
    sessionStorage.setItem(draftKey,record(layoutName));
    $("saveHint").textContent="草稿已暂存 · Ctrl + S 长期保存";
    $("homeLibrary").textContent="我的户型 · 恢复草稿 →";
  }catch{
    $("saveHint").textContent="草稿未保存，请导出文件";
  }
}
function saveLayout(){
  const name=prompt("保存到此浏览器，输入户型名称（最多 32 字）",layoutName||houses[m.n]||"我的家")?.trim();
  if(!name)return;
  if(name.length>32)return saveFeedback("名称不能超过 32 字");
  try{
    if(localStorage.getItem(archivePrefix+name)&&!confirm("覆盖同名户型吗？"))return;
    localStorage.setItem(archivePrefix+name,record(name));
    layoutName=name;
    saveDraft();
    if($("library").open)showLibrary();
    if(page===1)paint();
    saveFeedback("已保存到本机 · "+name);
  }catch{saveFeedback("保存失败，请检查浏览器存储权限或导出 JSON。");}
}
function openLayout(text){
  let saved;
  try{saved=decodeRecord(text);}catch{return saveFeedback("文件格式或户型数据无效，当前布局未更改。");}
  if((draftActive||undoStack.length||src)&&!confirm("打开后将替换当前布局和临时草稿，继续吗？"))return;
  stopScan();
  src?.close();
  src=null;
  undoStack=[];
  m=saved.plan;
  layoutName=saved.name;
  reset();
  $("library").close();
  tab(1);
  saveDraft();
  msg("已打开"+(layoutName||"临时草稿")+"，可继续编辑或开始仿真。");
}
function showLibrary(){
  playing=false;
  if(!page)controls();
  if(!$("library").open)$("library").showModal();
  $("libNote").textContent="";
  const list=$("libraryList");
  list.replaceChildren();
  function row(name,store,key){
    const line=document.createElement("div"),title=document.createElement("strong");
    line.className="row";
    title.textContent=name;
    line.append(title);
    const action=(label,fn)=>{
      const button=document.createElement("button");
      button.textContent=label;
      button.onclick=()=>{try{fn();}catch{saveFeedback("无法更新本机存档，请检查浏览器存储权限。");}};
      line.append(button);
    };
    action("打开",()=>openLayout(store.getItem(key)));
    if(key!==draftKey)action("改名",()=>{
      const next=prompt("新名称",name)?.trim();
      if(!next||next===name)return;
      if(next.length>32||store.getItem(archivePrefix+next))return saveFeedback("名称过长或已存在");
      const data=decodeRecord(store.getItem(key));
      store.setItem(archivePrefix+next,JSON.stringify({...data,name:next,format:"sweep-1"}));
      store.removeItem(key);
      if(layoutName===name){layoutName=next;saveDraft();}
      showLibrary();
    });
    action("删除",()=>{
      if(!confirm("确定删除「"+name+"」？"))return;
      store.removeItem(key);
      if(key===draftKey){
        $("homeLibrary").textContent="我的户型 →";
        $("saveHint").textContent="草稿已删除";
      }else if(layoutName===name)layoutName="";
      showLibrary();
    });
    list.append(line);
  }
  try{
    if(sessionStorage.getItem(draftKey))row("临时草稿 · 当前标签页",sessionStorage,draftKey);
    for(const key of Object.keys(localStorage).sort())
      if(key.startsWith(archivePrefix))row(key.slice(archivePrefix.length),localStorage,key);
    if(!list.children.length)list.textContent="暂无保存的户型";
  }catch{saveFeedback("本机存储不可用，可通过 JSON 文件保存和打开。");}
}
function downloadLayout(blob,ext){
  if(!blob)return saveFeedback("生成文件失败");
  const link=document.createElement("a");
  link.href=URL.createObjectURL(blob);
  link.download=(layoutName||"扫扫我家")+"."+ext;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function exportPlan(){
  try{downloadLayout(new Blob([record(layoutName)],{type:"application/json"}),"json");}
  catch{saveFeedback("请检查户型尺寸和家具是否越界。");}
}
function exportMap(){
  const canvas=document.createElement("canvas");
  draw(canvas,m,g,null,0,0,false,null);
  canvas.toBlob(blob=>downloadLayout(blob,"png"));
}
$("loadJson").onchange=async e=>{
  const file=e.target.files[0];
  e.target.value="";
  if(!file)return;
  if(file.size>2000000)return saveFeedback("户型文件过大，请选择本站导出的 JSON 文件。");
  try{openLayout(await file.text());}catch{saveFeedback("无法读取文件");}
};
try{
  if(sessionStorage.getItem(draftKey))$("homeLibrary").textContent="我的户型 · 恢复草稿 →";
}catch{}
