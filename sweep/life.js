let lifeType=0, lifeLevel=2, lifeSeed=42;
const intensity=["无","轻度","中度","重度"];
function sceneControls(){
  const select=(id,label,items,value,handler)=>'<label>'+label+'<select id="'+id+'" onchange="'+handler+';changeScene()">'+
    items.map((name,i)=>name?'<option value="'+i+'" '+(value===i?"selected":"")+'>'+name+'</option>':"").join("")+'</select></label>';
  const hint=["","宠物在空地上走动，靠近机器人时会避让。","积木或玩具车临时占据地面。","拖鞋、电线和纸箱轮流出现。","餐椅拉出约半米，移动范围暂时不可通行。","从直墙缺口推断门洞，定时关门再打开。"];
  return '<div class="lifeSetup"><div class="hardware">'+select("sceneType","生活场景",sceneNames,lifeType,"lifeType=+this.value")+
    (lifeType?select("sceneLevel","干扰强度",["",...intensity.slice(1)],lifeLevel,"lifeLevel=+this.value"):
    '<small>无固定干扰<br>可手动放纸箱</small>')+'</div>'+
    (lifeType?'<small>'+hint[lifeType]+'</small><div class="row spread"><small>方案 #'+lifeSeed+' · 计划 '+[0,3,6,10][lifeLevel]+' 次</small>'+
    (runs.length?btn("原方案重跑","start()","link"):"")+btn("换一组","lifeSeed++;changeScene()","link")+'</div>':"")+'</div>';
}
function changeScene(){
  cancel();controls();paint();msg();
}
function sceneAt(r,time){
  return r?.timeline?.find(o=>o.start<=time && time<o.end);
}
function jumpEvent(i,j){
  chosen=i;group=false;at=runs[i].log[j]?.t??0;
  tab(0);
  $("maps").scrollIntoView({block:"center"});
}
function sceneTitle(s){
  return sceneNames[s.type]+" · "+intensity[s.level]+" · 方案 #"+s.seed;
}
function paintScene(r){
  const panel=$("scenePanel");
  $("box").hidden=!!lifeType;
  if(lifeType){
    const event=sceneAt(r,at);
    $("sensorInfo").textContent=busy?"正在计算动态场景与静态对照…":sceneTitle({type:lifeType,level:lifeLevel,seed:lifeSeed})+
      "　"+(event?event.label+"占道":r?"当前无干扰":"三种算法共用一组事件");
  }
  if(panel.rendered===r)return;
  panel.rendered=r;
  panel.innerHTML=r?.settings?'<details open><summary>'+names[r.id]+' · 事件回放（点击定位）</summary><div class="lifeLog">'+
    (r.log.map((e,j)=>btn('<time>'+stamp(e.t)+'</time>'+e.text,"jumpEvent("+chosen+","+j+")")).join("")||"本轮结束前未触发事件")+'</div></details>':"";
}
function sceneReport(){
  if(!runs[0].settings)return "";
  const delta=v=>(v>=.05?"+":"")+num(Math.abs(v)<.05?0:v);
  return '<section class="card lifeReport"><div class="row spread"><h2>生活干扰对比</h2><b>'+sceneTitle(runs[0].settings)+'</b></div>'+
    '<p>与同一户型、机身和初始地图的无干扰清扫相比，正数表示增加，负数表示减少。</p>'+
    '<div style="overflow:auto"><table><thead><tr>'+["清扫算法","覆盖率变化","路程变化","用时变化","发现次数","重规划","等待","结果","事件"].map(h=>"<th>"+h+"</th>").join("")+'</tr></thead><tbody>'+
    runs.map((r,i)=>{
      const f=r.frames.at(-1),b=r.baseline,j=r.log.findIndex(e=>/发现|等待|规划/.test(e.text));
      return "<tr>"+[names[r.id],delta(100*(f[2]-b.area)/r.total)+" 个百分点",delta(f[6]*m.unit-b.distance)+" m",delta(f[1]-b.duration)+" 秒",r.discoveries,r.replans,num(r.waiting)+" 秒",r.reason,
        btn("回看","jumpEvent("+i+","+Math.max(0,j)+")","link")].map(x=>"<td>"+x+"</td>").join("")+"</tr>";
    }).join("")+'</tbody></table></div><small>三条路线共用同一事件计划。遇到机身占位时，障碍会避让。提前结束的路线只记录运行期间的事件。</small></section>';
}
