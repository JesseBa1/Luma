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
  return d.primary?'主屏幕':'副屏幕'+(displays.filter(s=>!s.primary).findIndex(s=>s.id===d.id)+1);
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
    screenError=true;closeTargets();syncStatus();
    toast('暂时无法读取显示器，请检查连接后重试');return;
  }
  screenError=false;
  const before=displays.map(d=>d.id).join(',');
  displays=message.slice(9).split(';').filter(Boolean).map(line=>{
    const [id,n,w,h,primary,internal]=line.split(',');
    return {id,number:+n,w:+w,h:+h,primary:primary==='1',internal:internal==='1'};
  });
  if($('screens').open&&before!==displays.map(d=>d.id).join(',')){
    closeTargets();toast('显示器连接已改变，请重新选择屏幕');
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
  const all=count===displays.length;
  label($('allScreens'),all?'取消全选':'全选');
  $('allScreens').setAttribute('aria-pressed',String(all));
  $('stopHere').disabled=!stopCount||busy;
  label($('stopHere'),stopCount?'停止 '+stopCount+' 个屏幕的壁纸':'停止所选屏幕的壁纸');
  $('applyHere').disabled=busy||!item||working||!changes.length;
  label($('applyHere'),busy?'处理中…':!count?'选择屏幕':!changes.length?'已应用':'应用到 '+count+' 个屏幕');
  for(const b of $('targets').querySelectorAll('button')){
    const id=b.dataset.id,used=playing.get(id)?.scene;
    b.setAttribute('aria-checked',String(checkedScreens.has(id)));
    const status=requests.has(id)?'正在应用…':stopping.has(id)?'正在停止…':
      used?modeName(used.stillWallpaper)+' · '+used.name:'系统壁纸';
    b.title=b.caption+'　'+status;
    b.setAttribute('aria-label',b.title);
  }
}
// Render the artwork once per frame. Each selected or candidate display gets
// its own crop of that same instant, including portrait and ultra-wide panels.
function paintTargets(){
  const ratio=renderer.aspect,k=Math.min(1,1500/Math.max(item.w,item.h));
  const w=Math.max(1,Math.round(item.w*k)),h=Math.max(1,Math.round(item.h*k));
  renderer.draw(w,h,settings(previewMode(),ratio),time);
  for(const c of $('targets').querySelectorAll('canvas')){
    const r=c.ratio,[x,y]=cropOrigin(item,r);
    const sw=w*Math.min(1,r/ratio),sh=h*Math.min(1,ratio/r);
    c.getContext('2d',{alpha:false}).drawImage(view,x*w-sw/2,y*h-sh/2,sw,sh,0,0,c.width,c.height);
  }
}
function showTargets(){
  const list=$('targets'),focus=document.activeElement?.dataset.id;
  list.replaceChildren();
  const columns=displays.length<=3?displays.length:displays.length===4?2:3;
  for(let i=0;i<displays.length;i+=columns){
    const group=displays.slice(i,i+columns),line=document.createElement('div');
    line.className='screenLine';
    line.style.setProperty('--sum',group.reduce((total,d)=>total+d.w/d.h,0));
    line.style.setProperty('--gaps',group.length-1);
    list.append(line);
    for(const d of group){
      const b=document.createElement('button');b.dataset.id=d.id;
      b.setAttribute('role','checkbox');
      b.style.setProperty('--aspect',d.w/d.h);
      b.innerHTML='<span class="mini"><canvas></canvas><span class="tick">'+icon('check')+'</span></span>'+
        '<span class="info">'+icon(d.internal?'laptop':'monitor')+displayName(d)+'</span>';
      b.caption=displayName(d)+(d.internal?' · 内置屏':'');
      const c=b.querySelector('canvas'),scale=Math.min(1,1024/Math.max(d.w,d.h));
      c.ratio=d.w/d.h;
      c.width=Math.max(1,Math.round(d.w*scale));c.height=Math.max(1,Math.round(d.h*scale));
      b.onclick=()=>toggleScreen(d.id);
      line.append(b);
      if(d.id===focus)b.focus({preventScroll:true});
    }
  }
  syncTargets();paint();
}
function closeTargets(){
  if(!$('screens').open)return;
  $('screens').close();
  $('targets').replaceChildren();
  checkedScreens.clear();
  $('apply').focus({preventScroll:true});
  dirty=true;
}
function openTargets(){
  clearTimeout(toastTimer);$('toast').hidden=true;
  checkedScreens.clear();
  for(const key of ['--hue','--sat'])$('applyHere').style.setProperty(key,$('apply').style.getPropertyValue(key));
  if(!$('screens').open)$('screens').show();
  showTargets();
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
  closeTargets();chooseDisplay(selectedId);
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
  closeTargets();syncStatus();
  host('stop:'+list.map(d=>d.id).join(','));
}
function wireControls(){
  $('allScreens').onclick=()=>{
    if(checkedScreens.size===displays.length)checkedScreens.clear();
    else for(const d of displays)checkedScreens.add(d.id);
    syncTargets();
  };
  $('screenClose').onclick=closeTargets;
  $('motionOff').onclick=()=>{if(!stillMode)toggleMotion()};
  $('motionOn').onclick=()=>{if(stillMode)toggleMotion()};
  $('applyHere').onclick=applySelected;
  $('stopHere').onclick=stopSelected;
  $('stop').onclick=stopSelected;
  $('apply').onclick=()=>{
    if(!chosen()||screenError){host('displays');return;}
    if(displays.length>1)openTargets();else applySelected();
  };
  $('updates').onpointerdown=e=>{
    const r=$('updates').getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('updates').close();
  };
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
