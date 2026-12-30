'use strict';
// Screen ids and render tickets are separate. An in-flight load can finish
// after focus has moved to another display, or after the cable was removed.
let displays=[],selectedId='',screenError=false;
const playing=new Map(),requests=new Map();
const chosen=()=>displays.find(d=>d.id===selectedId);
function targetRatio(){
  if(wall)return innerWidth/Math.max(innerHeight,1);
  const d=chosen();
  return d?d.w/d.h:screen.width/screen.height;
}
function displayName(d){
  if(d.internal)return '内置屏';
  if(displays.length===2&&displays.some(s=>s.internal))return '外接屏';
  return '显示器 '+d.number;
}
function chooseDisplay(id){
  selectedId=id;
  active=playing.get(id)?.scene||null;
  pending=requests.get(id)?.scene||null;
  syncStatus();
  layout();
}
function receiveDisplays(message){
  if(message==='screensError'){
    screenError=true;$('screens').close();syncStatus();
    toast('暂时无法读取显示器，请检查连接后重试');return;
  }
  screenError=false;
  const before=displays.map(d=>d.id).join(',');
  displays=message.slice(9).split(';').map(line=>{
    const [id,n,w,h,primary,internal]=line.split(',');
    return {id,number:+n,w:+w,h:+h,primary:primary==='1',internal:internal==='1'};
  });
  if($('screens').open&&before!==displays.map(d=>d.id).join(',')){
    $('screens').close();toast('显示器连接已改变，请重新选择屏幕');
  }
  chooseDisplay(chosen()?.id||displays[0]?.id||'');
  if($('screens').open)showTargets();
}
function syncTargets(){
  const d=chosen();
  if(!d)return;
  const busy=requests.has(d.id);
  $('stopHere').hidden=!active;
  $('stopHere').disabled=busy;
  $('applyHere').disabled=busy||!item||working||same(item,active);
  $('applyHere').textContent=busy?'应用中…':same(item,active)?'此屏使用中':'应用到'+displayName(d);
  for(const b of $('targets').children){
    const slot=b.dataset.id,used=playing.get(slot)?.scene;
    b.setAttribute('aria-pressed',String(slot===selectedId));
    const status=requests.has(slot)?'正在应用…':used?'正在播放 · '+used.name:'保留原壁纸';
    b.querySelector('.state').textContent=status;
    b.title=status;
  }
}
// Each thumbnail previews the actual crop on that screen, not the editor screen.
function showTargets(){
  const targets=$('targets'),focus=document.activeElement?.dataset.id;
  $('screenHint').textContent='仅更改选中的屏幕　·　预览「'+item.name+'」';
  targets.replaceChildren();
  for(const d of displays){
    const b=document.createElement('button');b.dataset.id=d.id;
    b.innerHTML='<span class="mini"><canvas></canvas></span><span class="info"><b></b><small class="spec"></small><small class="state"></small></span><span class="tick"></span>';
    b.querySelector('b').textContent=displayName(d)+(d.primary?' · 主屏':'');
    b.querySelector('.spec').textContent=d.w+' × '+d.h;
    const c=b.querySelector('canvas'),k=300/Math.max(d.w,d.h);
    c.width=Math.max(1,Math.round(d.w*k));c.height=Math.max(1,Math.round(d.h*k));
    renderer.draw(c.width,c.height,settings(item.mode,d.w/d.h),time);
    c.getContext('2d').drawImage(view,0,0);
    b.onclick=()=>chooseDisplay(d.id);
    targets.append(b);
    if(d.id===focus)b.focus({preventScroll:true});
  }
  syncTargets();paint();
}
function openTargets(){
  if(!$('screens').open)$('screens').showModal();
  showTargets();
  $('targets').querySelector('[aria-pressed=true]')?.focus();
  host('displays');
}
function forgetRequest(id){
  const r=requests.get(id);
  if(r)record('paper:'+r.ticket,null).catch(()=>{});
  requests.delete(id);
}
function playerEvent(message){
  const [state,id,ticket]=message.split(':');
  if(!['active','oldVersion','failed','stopped','detached'].includes(state))return false;
  const d=displays.find(x=>x.id===id);
  const label=d&&displays.length>1?displayName(d):'桌面';
  const next=requests.get(id);
  if(state==='stopped'||state==='detached'){
    playing.delete(id);forgetRequest(id);
  }else if(next?.ticket===ticket){
    if(state==='active')playing.set(id,next);
    forgetRequest(id);
  }else if(state==='failed'&&playing.get(id)?.ticket===ticket)playing.delete(id);
  else return true;
  if(id===selectedId)chooseDisplay(id);else syncTargets();
  if(state==='oldVersion')toast('旧版留影仍在运行，请先退出旧版再设置壁纸。预览和导出可继续使用。',6500);
  if(state==='failed')toast(label+'未能应用，请检查显示器连接后重试');
  if(state==='active')toast('已应用到'+label+'，关闭窗口后可在托盘管理');
  if(state==='stopped')toast(label+'已恢复原壁纸');
  return true;
}
async function applySelected(){
  const id=selectedId;
  if(!id||!item||working||pending||same(item,active)||screenError)return;
  const ticket=crypto.randomUUID().replaceAll('-','');
  const scene={...item};
  const request={ticket,scene};
  requests.set(id,request);chooseDisplay(id);
  $('screens').close();
  try{
    await record('paper:'+ticket,scene);
    if(requests.get(id)===request)host('apply:'+id+':'+ticket);
    else await record('paper:'+ticket,null);
  }catch(e){
    if(requests.get(id)===request)forgetRequest(id);
    chooseDisplay(selectedId);toast('无法保存壁纸，请检查可用磁盘空间');
  }
}
function stopSelected(){
  if(active&&!pending){$('screens').close();host('stop:'+selectedId)}
}
function wireControls(){
  $('screenClose').onclick=()=>$('screens').close();
  $('applyHere').onclick=applySelected;
  $('stopHere').onclick=stopSelected;
  $('stop').onclick=stopSelected;
  $('apply').onclick=()=>{
    if(!chosen()||screenError){host('displays');return;}
    if(displays.length>1)openTargets();else applySelected();
  };
  for(const id of ['screens','updates']){
    $(id).onpointerdown=e=>{
      const r=$(id).getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$(id).close();
    };
  }
  $('about').onclick=()=>$('updates').showModal();
  $('aboutClose').onclick=()=>$('updates').close();
  $('updates').addEventListener('close',()=>{
    $('resetHot').textContent='恢复内置版';delete $('resetHot').dataset.confirm;
  });
  for(const id of ['author','repo','releases'])$(id).onclick=()=>host('update:'+id);
  $('resetHot').onclick=()=>{
    if($('resetHot').dataset.confirm==='yes'){
      $('resetHot').textContent='恢复内置版';delete $('resetHot').dataset.confirm;
      host('update:reset');
    }
    else{
      $('resetHot').textContent='确认恢复？';
      $('resetHot').dataset.confirm='yes';
      setTimeout(()=>{$('resetHot').textContent='恢复内置版';delete $('resetHot').dataset.confirm},3500);
    }
  };
  $('check').onclick=()=>host('update:'+($('check').dataset.action||'check'));
  // Let Windows do the dragging while WebView2 paints all the way to the edge.
  for(const [edge,css,dir] of [
    [10,'left:0;top:0;bottom:0;width:6px','ew'],[11,'right:0;top:0;bottom:0;width:6px','ew'],
    [12,'left:0;top:0;right:0;height:6px','ns'],[15,'left:0;bottom:0;right:0;height:6px','ns'],
    [13,'left:0;top:0','nwse'],[14,'right:0;top:0','nesw'],[16,'left:0;bottom:0','nesw'],[17,'right:0;bottom:0','nwse']]){
    const grip=document.createElement('div');grip.className='grip';
    grip.style.cssText=css+';cursor:'+dir+'-resize'+(css.includes('6px')?'':';width:13px;height:13px');
    grip.onpointerdown=e=>{if(e.button===0){e.preventDefault();host('edge:'+edge)}};
    document.body.append(grip);
  }
}
function updateEvent(raw){
  const m=JSON.parse(raw),b=$('check');
  b.dataset.action=m.action||'check';b.disabled=m.action==='busy';
  $('resetHot').disabled=m.action==='busy'||m.action==='cancel';
  b.textContent=({busy:'请稍候…',hot:'立即热更新',download:'下载安装包',cancel:'取消下载',folder:'打开文件夹'})[m.action]||'检查更新';
  $('updateStatus').textContent=m.status;
  if(m.notes!=null){
    $('releaseNotes').textContent=m.notes;$('releaseNotes').hidden=!m.notes;
  }
  $('downloadBar').hidden=m.progress<0;
  if(m.progress>=0)$('downloadBar').value=m.progress;
}
