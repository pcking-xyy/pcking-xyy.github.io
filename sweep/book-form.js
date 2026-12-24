// Keep all report choices local to this dialog. Never change the editor's plan.
let bookForm,bookHomes,bookInitialWeek,bookMapKey;
function openBook(){
  if(busy)return msg("请等当前仿真结束后再生成报告。");
  playing=false;
  if(!page)controls();

  bookHomes=[{plan:structuredClone(m),name:layoutName||(m.n<0?"我的户型":houses[m.n]),group:"当前"}];
  function appendSaved(store,key){
    try{
      if(store.getItem(key)){
        const row=decodeRecord(store.getItem(key));
        bookHomes.push({...row,name:row.name||"未命名户型",group:key===draftKey?"临时草稿":"已保存"});
      }
    }catch{/* Invalid local files must not prevent use of the current plan. */}
  }
  try{
    appendSaved(sessionStorage,draftKey);
    for(const key of Object.keys(localStorage).sort())if(key.startsWith(archivePrefix))appendSaved(localStorage,key);
  }catch{}
  houses.forEach((name,i)=>bookHomes.push({plan:sample(i),name,group:"样板房"}));
  bookForm=document.createElement("form");
  bookForm.id="bookForm";
  bookForm.noValidate=true;
  const field=(id,label,min,max,step)=>'<label>'+label+'<input required type="number" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>';
  bookForm.innerHTML=`
    <div class="basisGrid">
      <article><h3>01　选择户型</h3>
        <select id="bHome" aria-label="报告户型"></select>
        <canvas id="basisMap" aria-label="所选户型预览"></canvas>
        <div id="bOrigin"></div>
        <div class="row"><button type="button" onclick="closeBook();$('file').click()">上传自己的户型</button>
        <button type="button" class="link" onclick="closeBook();tab(1)">编辑当前户型 →</button></div>
      </article>
      <article><h3>02　选择试扫机身</h3>
        <select id="bRobot" aria-label="试扫机身"><option value="plan">沿用户型机身 · 对比全部机型</option><option value="custom">自定义机身参数</option>${catalog.map(o=>opt(o.name,o.model)).join("")}</select>
        <div class="weekFields">
          ${field("bDiameter","直径 (cm)",25,50,.1)+field("bHeight","高度 (cm)",4,25,.01)}
          <label>探测距离<select id="bRange">${[.8,1.45,2.5].map(x=>opt(x+" m",x)).join("")}</select></label>
          ${field("bMargin","安全余量 (cm)",0,5,.1)}
          ${field("bClimb","统一越障上限 (cm)",0,10,.1)}
        </div>
        <small>这台机身用于空间诊断、路线试扫和周计划。选购页另用 ${catalog.length} 款官网尺寸与 6 种模拟算法对比。厂商未提供的性能采用统一仿真假设。</small>
      </article>
      <article><h3>03　设置家庭需求</h3>
        <div class="weekFields">
          <label>评分偏好<select id="bPref">${priorities.map(([name],i)=>opt(name,i)).join("")}<option value="-1">沿用当前权重</option></select></label>
          ${field("bMin","最低覆盖率 (%)",0,100,1)}
          <label>单次用时上限<select id="bMax">${[0,10,15,20,25,30,35,40,45,50,55,60].map(v=>opt(v?v+" 分钟":"不限",v)).join("")}</select></label>
          <label>试扫场景<select id="bScene">${sceneNames.map(opt).join("")}</select></label>
        </div>
        <label><input type="checkbox" id="bDock"> 必须成功返航</label>
        <div id="bWeights"></div>
      </article>
      <article><h3>04　确认家庭作息</h3><div id="bWhen"></div>
        <small>周计划另用完整地图。可修改时间、清扫日期、宠物及家庭活动。</small>
        <button type="button" onclick="$('bSchedule').open=true;$('bSchedule').scrollIntoView({block:'start'})">调整作息与清扫频率 ↓</button>
      </article>
    </div>
    <details id="bSchedule"><summary>设置每周作息与清扫计划</summary>
      <div class="guideGrid"><article><h3>家庭作息</h3><div class="weekFields">${weekFields(weeklyDefaults())}</div></article></div>
    </details>
    <section id="basisFoot"><h3>05　核对报告依据</h3><p id="basisSummary"></p>
      <div class="row spread"><span id="basisWarning" role="alert"></span><button id="bGenerate" class="green" type="submit">开始生成</button></div>
    </section>`;
  if(!$("book").open)$("book").showModal();
  $("bookBody").replaceChildren(bookForm);
  bookHomes.forEach((o,i)=>$("bHome").add(new Option(o.group+" · "+o.name,i)));
  $("bScene").value=lifeType;
  $("bPref").value=priorities.findIndex(([,a])=>a.every((x,i)=>x===[...weights,underWeight][i]));
  $("bMin").value=gate;$("bMax").value=maxMinutes;$("bDock").checked=mustDock;
  bookInitialWeek=JSON.stringify(weekValues(bookForm));
  bookForm.oninput=e=>{
    if(["bHome","bRobot"].includes(e.target.id))fillBodySize(e.target.id==="bRobot");
    if(e.target.id==="bScene"){
      const type=+$("bScene").value;
      bookForm.elements.pet.checked=type===1;
      bookForm.elements.activity.value=type>1?type:0;
    }
    reviewBook();
  };
  bookForm.onsubmit=e=>{
    e.preventDefault();
    if(!bookForm.checkValidity()){
      $("bSchedule").open=true;bookForm.reportValidity();return;
    }
    const config=reviewBook();
    if(config)generateBook(config);
    else $("basisWarning").scrollIntoView({block:"center"});
  };
  fillBodySize();editBook();
}
function editBook(){
  $("bookBody").replaceChildren(bookForm);
  $("book").scrollTop=0;bookMapKey=null;
  reviewBook();
}
function fillBodySize(keepSize=false){
  const plan=bookHomes[+$("bHome").value].plan,type=$("bRobot").value;
  const o=catalog[type]||plan;
  if(!keepSize)$("bClimb").value=plan.climb??2;
  if(type!=="custom"||!keepSize){
    $("bDiameter").value=o.diameter??35;$("bHeight").value=o.height??9.5;
    $("bRange").value=catalog[type]?1.45:plan.range??1.45;
    $("bMargin").value=plan.margin??.5;
  }
  for(const id of ["bDiameter","bHeight","bRange","bMargin"])$(id).disabled=type!=="custom";
}
function reviewBook(){
  const home=bookHomes[+$("bHome").value],plan={...home.plan},type=$("bRobot").value;
  if(+$("bClimb").value!==(plan.climb??2))plan.climb=+$("bClimb").value;
  if(type!=="plan")Object.assign(plan,{diameter:+$("bDiameter").value,height:+$("bHeight").value,range:+$("bRange").value,margin:+$("bMargin").value});
  const sampleHome=plan.n>=0,kind=sampleHome?"样板房体验报告":"我的家庭报告";
  const robot=catalog[type]?.name||(type==="custom"?"自定义机身":plan.height==null&&plan.diameter==null?"默认模拟机身":"户型机身");
  const c=weekValues(bookForm),scheduleLabel=bookInitialWeek!==JSON.stringify(c)?"本次作息":weekSettings?"已设作息":"默认作息";
  const settings={type:+$("bScene").value,level:lifeLevel,seed:lifeSeed};
  const pref=priorities[$("bPref").value],importance=pref?.[1]||[...weights,underWeight];
  const rules={weights:importance.slice(0,5),underWeight:importance[5],preference:pref?.[0]||"自定权重",gate:+$("bMin").value,maxMinutes:+$("bMax").value,mustDock:$("bDock").checked};
  $("bookTitle").textContent="确认报告依据";
  $("bGenerate").textContent=sampleHome?"生成样板房体验报告":"生成我的家庭报告";
  $("bOrigin").className=sampleHome?"warning":"modelNote";
  $("bOrigin").textContent=sampleHome?"来自样板房「"+houses[plan.n]+"」。即使修改或另存，仍按示例标注。":"自有户型 · "+(plan.calibrated?"已标定比例":"尚未标定，面积与距离仅供估计");
  $("bWeights").textContent=fitLabels.map((x,i)=>x+" "+importance[i]).join(" · ");
  $("bWhen").textContent=scheduleLabel+" · "+c.days.length+" 天 / 周 · "+weekClock(c.time)+" 启动，"+weekClock(c.wake)+" 起床，"+weekClock(c.bed)+" 入睡。"+(c.atHome?"全天在家。":"工作日 "+weekClock(c.leave)+" – "+weekClock(c.home)+" 离家。")+(c.rest?weekClock(c.nap)+" – "+weekClock(c.endNap)+" 午休。":"无午休限制。")+(c.rescue?"未返航次晨人工放回。":"")+(c.pet?"养宠 · ":"")+sceneNames[c.activity]+" · "+names[c.id];
  const warn=$("basisWarning");
  warn.textContent="";
  if(!bookForm.checkValidity()){
    $("basisSummary").textContent="请核对数值与时间。";return;
  }
  const key=JSON.stringify(plan),grid=raster(plan);
  if(key!==bookMapKey){
    draw($("basisMap"),plan,grid,null,0,0,false,null,0,7);
    bookMapKey=key;
  }
  const sameFit=fitData&&fitData.key===JSON.stringify([fitData.guide,fitData.real,settings.type?plan:{...plan,diameter:0,height:0,range:0},settings]);
  const guide=sameFit?fitData.guide:null;
  const ownRuns=type==="plan"&&home.group==="当前"&&trialPlanKey===key&&settings.type===lifeType&&runs.length===3;
  const runMode=mode===2&&!plan.dust?.some((v,i)=>v&&!grid.wall[i])?1:mode;
  const items=plan.a.filter(o=>o.under);
  $("basisSummary").textContent=home.name+" · "+robot+"（直径 "+(plan.diameter??35)+" cm，高 "+(plan.height??9.5)+" cm） · "+rules.preference+" · 覆盖率 ≥ "+rules.gate+"%。已实测 "+items.filter(o=>o.measured).length+" / "+items.length+" 件支脚家具。"+
    (ownRuns?"复用本轮三条路线":"将自动试扫三条路线")+"（"+["首次探索","熟悉后清扫","灰尘策略"][runMode]+"），"+scheduleLabel+"。"+(guide?"沿用智能选购的 "+guide.required.length+" 项必进要求和 ±"+guide.error+" cm 净空复测。":"按当前净空比较机身，不含额外必进要求。");
  if(!grid.total||auditLayout(plan,grid).open)warn.textContent="请先核对外墙和充电座，或更换户型与机身。";
  else if(!c.days.length||c.wake>=c.bed||(!c.atHome&&c.leave>=c.home)||(c.rest&&c.nap>=c.endNap))warn.textContent="请展开作息设置，核对日期和时段。";
  else if(!importance.some(Boolean))warn.textContent="请选择非零权重的评分偏好。";
  if(warn.textContent)return;
  return {plan,grid,c,settings,label:home.name,robot,kind,rules,runMode,ownRuns,guide,sameFit,useFit:sameFit&&fitData.real,scheduleLabel};
}
