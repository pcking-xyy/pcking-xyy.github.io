const fitLabels=["覆盖率","节省时间","减少重复","节省电量","成功返航","家具底部"];
const priorities=[
  ["均衡",[40,20,15,15,10,0]],
  ["少漏扫",[75,5,5,5,10,0]],
  ["快速完成",[25,55,5,5,10,0]],
  ["节省电量",[25,5,5,55,10,0]],
  ["家具底部优先",[30,5,5,5,10,45]]
];
let underWeight=0,maxMinutes=0,mustDock=false;
function homeIndex(r,scores,importance,minimum,minutes,dock){
  const fail=[];
  if(scores[0]<minimum)fail.push("覆盖不足");
  if(minutes && r.seconds>minutes*60)fail.push("超时");
  if(dock && !r.home)fail.push("未返航");
  const sum=importance.reduce((a,b)=>a+b,0);
  const pts=scores.reduce((n,s,i)=>n+s*importance[i],0)/(sum||1);
  return {scores,pts,coverage:scores[0],fail,ok:sum>0&&!fail.length};
}
function householdPanel(){
  const s=fitData.settings;
  return '<section class="homeNeeds"><div class="row spread"><h3>我家更看重什么？</h3><small>'+(s.type?sceneTitle(s):"普通家庭 · 无干扰")+'</small></div>'+
    '<div class="homePriorities">'+priorities.map(([title],i)=>btn(title,"applyPriority("+i+")")).join("")+'</div>'+
    '<div class="homeRules"><label>最低覆盖率 <input id="prefGate" type="number" min="0" max="100" value="'+gate+'" onchange="if(this.value && this.checkValidity())fitAdjust(0,+this.value);else this.value=gate"> %</label>'+
    '<label>用时上限 <select id="prefLimit" onchange="maxMinutes=+this.value;rankFit()">'+[0,10,15,20,25,30,35,40,45,50,55,60].map(n=>'<option value="'+n+'" '+(maxMinutes===n?"selected":"")+'>'+(n?n+" 分钟":"不限")+'</option>').join("")+'</select></label>'+
    '<label><input type="checkbox" id="prefDock" '+(mustDock?"checked":"")+' onchange="mustDock=this.checked;rankFit()"> 必须返航</label></div>'+
    '<small>偏好和覆盖门槛会同步到成绩页。家具底部、限时和必须返航仅用于测配。'+(!fitData.under?"本户型没有可扫的家具底部，该项不计分。":"")+'</small></section>';
}
function applyPriority(i){
  const w=priorities[i][1];
  weights=w.slice(0,5);
  underWeight=w[5];
  rankFit();
  if(page===2&&runs.length)report();
}
function explainIndex(best,w,sum,rows){
  const first=w.indexOf(Math.max(...w));
  const facts=["实扫 "+areaText(best.area),"用时 "+stamp(best.seconds),"重复率 "+num(100-best.scores[2])+"%","耗电 "+num(best.energy)+"%",best.home?"成功返航":"未返航","家具底部覆盖 "+num(best.scores[5])+"%"];
  const eligible=rows.filter(r=>r.ok);
  const slower=best.seconds-Math.min(...eligible.map(r=>r.seconds));
  const less=Math.max(...eligible.map(r=>r.coverage))-best.coverage;
  const widest=eligible.reduce((a,b)=>a.area>=b.area?a:b);
  const saved=Math.round(widest.seconds-best.seconds);
  const trade=less>=.05?"比覆盖最高的合格方案"+(saved>0?"节省 "+saved+" 秒，":"")+"少扫 "+num(less)+" 个百分点":
    slower>=1?"比最快的合格方案多用 "+Math.round(slower)+" 秒":"在合格方案中兼顾覆盖和速度";
  return '<p class="indexWhy">'+facts[first]+'。'+trade+'。</p><details class="indexScores"><summary>查看适配指数怎么算</summary>'+
    fitLabels.map((name,i)=>'<div><span>'+name+'</span><span>'+(i===5&&!fitData.under?"不适用":num(best.scores[i])+" × "+num(100*w[i]/sum)+"%")+'</span><b>＋'+(best.scores[i]*w[i]/sum).toFixed(2)+'</b></div>').join("")+
    '<small>按权重加权平均，满分 100。覆盖率和底部覆盖率按实扫比例计，减少重复得分为 100 减去重复率。时间分按 60 分钟预算的剩余比例计算，电量分取剩余电量，返航成功得 100 分。家具底部基准为本轮机身可扫底部的并集（'+areaText(fitData.under)+'）。分项显示有四舍五入。</small></details>';
}
if(typeof module!=="undefined")module.exports={homeIndex,priorities};
