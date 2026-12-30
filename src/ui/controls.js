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
  displays=message.slice(9).split(';').filter(Boolean).map(line=>{
    const [id,n,w,h,primary,internal]=line.split(',');
    return {id,number:+n,w:+w,h:+h,primary:primary==='1',internal:internal==='1'};
  });
  if($('screens').open&&before!==displays.map(d=>d.id).join(',')){
    $('screens').close();toast('显示器连接已改变，请重新选择屏幕');
  }
  chooseDisplay(chosen()?.id||displays[0]?.id||'');
  if($('screens').open)showTargets();
}
// Selection is scoped to this dialog. The focused screen controls the preview
// crop, but is never an implicit target in a multi-screen action.
const checkedScreens=new Set(),stopping=new Map();
function targets(){
  return displays.filter(d=>$('screens').open?checkedScreens.has(d.id):d.id===selectedId);
}
function toggleScreen(id){
  if(checkedScreens.has(id))checkedScreens.delete(id);
  else checkedScreens.add(id);
  chooseDisplay(checkedScreens.has(id)?id:[...checkedScreens].at(-1)||id);
}
function syncTargets(){
  if(!$('screens').open)return;
  const selected=targets(),count=selected.length;
  const busy=selected.some(d=>requests.has(d.id)||stopping.has(d.id));
  const changes=selected.filter(d=>!isApplied(playing.get(d.id)?.scene));
  const stopCount=selected.filter(d=>playing.has(d.id)).length;
  $('allScreens').textContent=count===displays.length?'取消全选':'全选';
  $('stopHere').hidden=!stopCount;
  $('stopHere').disabled=busy;
  $('stopHere').textContent=count>1?'停止 '+stopCount+' 屏':'停止此屏';
  $('applyHere').disabled=busy||!item||working||!changes.length;
  $('applyHere').textContent=busy?'处理中…':!count?'应用':!changes.length?'已应用':
    count===1?'应用到'+displayName(selected[0]):'应用到 '+count+' 个屏幕';
  for(const b of $('targets').children){
    const id=b.dataset.id,used=playing.get(id)?.scene;
    b.setAttribute('aria-checked',String(checkedScreens.has(id)));
    const status=requests.has(id)?'正在应用…':stopping.has(id)?'正在停止…':
      used?modeName(used.stillWallpaper)+' · '+used.name:'当前为系统壁纸';
    b.querySelector('.state').textContent=status;
    b.title=status;
  }
}
// Each thumbnail previews the actual crop on that screen.
function showTargets(){
  const list=$('targets'),focus=document.activeElement?.dataset.id;
  $('screenHint').textContent=modeName(stillMode)+'壁纸 · 可多选，未选屏幕保持原样';
  list.replaceChildren();
  for(const d of displays){
    const b=document.createElement('button');b.dataset.id=d.id;
    b.setAttribute('role','checkbox');
    b.innerHTML='<span class="mini"><canvas></canvas></span><span class="info"><b></b><small class="spec"></small><small class="state"></small></span><span class="tick">'+icon('check')+'</span>';
    b.querySelector('b').textContent=displayName(d)+(d.primary?' · 主屏':'');
    b.querySelector('.spec').textContent=d.w+' × '+d.h;
    const c=b.querySelector('canvas'),k=300/Math.max(d.w,d.h);
    c.width=Math.max(1,Math.round(d.w*k));c.height=Math.max(1,Math.round(d.h*k));
    renderer.draw(c.width,c.height,settings(previewMode(),d.w/d.h),time);
    c.getContext('2d').drawImage(view,0,0);
    b.onclick=()=>toggleScreen(d.id);
    list.append(b);
    if(d.id===focus)b.focus({preventScroll:true});
  }
  syncTargets();paint();
}
function openTargets(){
  checkedScreens.clear();
  if(!$('screens').open)$('screens').showModal();
  showTargets();
  $('targets').firstElementChild?.focus({preventScroll:true});
  host('displays');
}
function forgetRequest(id){
  const r=requests.get(id);
  if(r)record('paper:'+r.ticket,null).catch(()=>{});
  requests.delete(id);
}
function complete(batch,id,state){
  if(!batch||!batch.left.delete(id))return;
  if(state==='oldVersion')batch.oldVersion=true;
  if(state==='active'||state==='stopped')batch.done++;
  if(batch.left.size)return;
  if(batch.oldVersion)return toast('旧版留影仍在运行，请先退出旧版再设置壁纸。',6500);
  if(batch.done<batch.total){
    const success=batch.done?'已完成 '+batch.done+' 屏，':'';
    return toast(success+(batch.total-batch.done)+' 屏未完成，请检查连接或存储空间后重试',6000);
  }
  const scope=batch.total>1?batch.total+' 个屏幕':batch.name;
  toast(batch.stop?scope+'已恢复原壁纸':'已将'+modeName(batch.still)+'壁纸应用到'+scope);
}
function makeBatch(list,stop){
  return {left:new Set(list.map(d=>d.id)),done:0,total:list.length,stop,still:stillMode,
    name:displays.length===1?'桌面':displayName(list[0])};
}
function playerEvent(message){
  const [state,id,ticket]=message.split(':');
  if(!['active','oldVersion','failed','stopped','detached'].includes(state))return false;
  const next=requests.get(id);
  if(state==='stopped'||state==='detached'){
    playing.delete(id);forgetRequest(id);
    complete(next?.batch,id,'cancelled');
    complete(stopping.get(id),id,state);
    stopping.delete(id);
  }else if(next?.ticket===ticket){
    if(state==='active')playing.set(id,{ticket,scene:next.scene});
    forgetRequest(id);complete(next.batch,id,state);
  }else if(state==='failed'&&playing.get(id)?.ticket===ticket){
    playing.delete(id);toast('壁纸已停止，请检查显示器连接后重试');
  }else return true;
  if(id===selectedId)chooseDisplay(id);else syncTargets();
  return true;
}
async function applySelected(){
  const selection=targets();
  if(!item||working||screenError||selection.some(d=>requests.has(d.id)||stopping.has(d.id)))return;
  const list=selection.filter(d=>!isApplied(playing.get(d.id)?.scene));
  if(!list.length)return;
  const batch=makeBatch(list,false),scene={...item,stillWallpaper:stillMode};
  const jobs=list.map(({id})=>{
    const req={ticket:crypto.randomUUID().replaceAll('-',''),scene,batch};
    requests.set(id,req);
    return {id,req};
  });
  $('screens').close();chooseDisplay(selectedId);
  // One ticket per screen keeps completion, failure and unplug independent.
  const parts=await Promise.all(jobs.map(async({id,req})=>{
    const key='paper:'+req.ticket;
    try{
      await record(key,scene);
      if(requests.get(id)===req)return id+':'+req.ticket;
      await record(key,null);
    }catch(e){
      if(requests.get(id)===req)playerEvent('failed:'+id+':'+req.ticket);
    }
  }));
  const valid=parts.filter((part,i)=>part&&requests.get(jobs[i].id)===jobs[i].req);
  if(valid.length)host('apply:'+valid.join(';'));
}
function stopSelected(){
  const list=targets().filter(d=>playing.has(d.id));
  if(!list.length||list.some(d=>requests.has(d.id)||stopping.has(d.id)))return;
  const batch=makeBatch(list,true);
  for(const d of list)stopping.set(d.id,batch);
  $('screens').close();syncStatus();
  host('stop:'+list.map(d=>d.id).join(','));
}
function wireControls(){
  $('allScreens').onclick=()=>{
    if(checkedScreens.size===displays.length)checkedScreens.clear();
    else for(const d of displays)checkedScreens.add(d.id);
    syncTargets();
  };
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
